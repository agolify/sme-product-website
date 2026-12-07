const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { auth, requireRole } = require('../middleware/auth');
const triggerSeoRebuild = require('../utils/seoRebuild');
const { parseLegacyPrice, normalizePriceAmount } = require('../utils/pricing');

const router = express.Router();
const MANAGER_ROLES = ['admin', 'merchant'];
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isObjectId = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));
const slugify = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const SEARCH_SYNONYMS = {
  espresso: ['espresso', 'coffee machine', 'coffee machines'],
  fridge: ['fridge', 'fridges', 'refrigerator', 'refrigerators', 'refrigeration'],
  refrigerator: ['refrigerator', 'refrigerators', 'fridge', 'fridges'],
  cooler: ['cooler', 'coolers', 'bottle cooler', 'bottle coolers'],
  grinder: ['grinder', 'grinders', 'coffee grinder', 'coffee grinders'],
  blade: ['blade', 'blades'],
  pump: ['pump', 'pumps'],
  part: ['part', 'parts', 'spare part', 'spare parts'],
  maker: ['maker', 'makers', 'ice maker', 'ice makers'],
  relay: ['relay', 'relays', 'rely'],
  rely: ['rely', 'relay', 'relays'],
};

const validatePromotion = ({ price, priceAmount, salePrice, promotionStartsAt, promotionEndsAt }) => {
  if (!salePrice) return !promotionStartsAt && !promotionEndsAt;
  const regular = normalizePriceAmount(priceAmount) ?? parseLegacyPrice(price);
  const sale = parseLegacyPrice(salePrice);
  const start = new Date(promotionStartsAt).getTime();
  const end = new Date(promotionEndsAt).getTime();
  return regular !== null && regular > 0 && sale !== null && sale < regular && Number.isFinite(start) && Number.isFinite(end) && start < end;
};

const numericPriceExpression = {
  $let: {
    vars: {
      amount: { $ifNull: ['$priceAmount', null] },
      display: { $trim: { input: { $ifNull: ['$price', ''] } } },
    },
    in: { $cond: [
      { $and: [{ $ne: ['$$amount', null] }, { $gt: ['$$amount', 0] }] },
      '$$amount',
      { $cond: [
        { $regexMatch: { input: '$$display', regex: '^(?:(?:KES|KSh)\\s*)?(?:\\d+|\\d{1,3}(?:,\\d{3})+)(?:\\.\\d{1,2})?$' } },
        { $let: {
          vars: { match: { $regexFind: { input: '$$display', regex: '[0-9][0-9,.]*' } } },
          in: { $convert: {
            input: { $replaceAll: { input: '$$match.match', find: ',', replacement: '' } },
            to: 'double', onError: null, onNull: null,
          } },
        } },
        null,
      ] },
    ] },
  },
};

const parsePrice = (value) => normalizePriceAmount(value) ?? parseLegacyPrice(value);
const isAllowedImageRef = (value) => typeof value === 'string' && (value.startsWith('/') && !value.startsWith('//') || /^https:\/\//i.test(value));
const cleanSpecifications = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).slice(0, 40).map(([key, item]) => {
    const cleanKey = String(key).trim().slice(0, 80);
    const cleanValue = typeof item === 'string' ? item.trim().slice(0, 300) : typeof item === 'number' || typeof item === 'boolean' ? item : '';
    return [cleanKey, cleanValue];
  }).filter(([key, item]) => key && item !== ''));
};
const cleanCompatibility = (value) => Array.isArray(value)
  ? value.slice(0, 40).map((item) => String(item).trim().slice(0, 120)).filter(Boolean)
  : [];

async function categoryTreeIds(categoryId) {
  const ids = [categoryId];
  let parents = [categoryId];
  // The catalogue UI exposes roots and one child level; keep this bounded if
  // older or manually edited records contain a deeper tree.
  for (let depth = 0; depth < 4 && parents.length; depth += 1) {
    const children = await Category.find({ parent: { $in: parents }, isActive: true }).select('_id').lean();
    parents = children.map((child) => child._id);
    ids.push(...parents);
  }
  return ids;
}

async function categoryProductFilter(value) {
  let category = isObjectId(value)
    ? await Category.findOne({ _id: value, isActive: true }).lean()
    : await Category.findOne({ $or: [{ slug: String(value).toLowerCase() }, { previousSlugs: String(value).toLowerCase() }], isActive: true }).lean();
  if (!category) {
    const candidates = await Category.find({ isActive: true }).select('name slug previousSlugs legacyNames parent').lean();
    category = candidates.find((item) => slugify(item.name) === slugify(value)
      || slugify(item.slug) === slugify(value)
      || (item.previousSlugs || []).some((slug) => slugify(slug) === slugify(value))
      || (item.legacyNames || []).some((name) => slugify(name) === slugify(value)));
  }

  if (!category) {
    const legacyValues = await Product.distinct('category', publicVisibility());
    const legacyMatch = legacyValues.find((name) => slugify(name) === slugify(value));
    return { category: legacyMatch || value };
  }

  const requestedSlug = slugify(value);
  const legacyAlias = (category.legacyNames || []).find((name) => slugify(name) === requestedSlug);
  if (legacyAlias) return { $or: [{ legacyCategory: legacyAlias }, { categoryId: null, category: legacyAlias }] };

  const ids = await categoryTreeIds(category._id);

  const legacyNames = category.legacyNames || [];
  return { $or: [
    { categoryId: { $in: ids } },
    ...(legacyNames.length ? [{ categoryId: null, category: { $in: legacyNames } }] : []),
  ] };
}

async function addCategoryPresentation(products) {
  const ids = products.map((product) => product.categoryId).filter(Boolean);
  const categories = ids.length ? await Category.find({ _id: { $in: ids } }).select('name slug parent').populate('parent', 'slug').lean() : [];
  const byId = new Map(categories.map((category) => [String(category._id), category]));
  return products.map((product) => {
    const category = byId.get(String(product.categoryId || ''));
    return {
      ...product,
      categoryId: product.categoryId ? String(product.categoryId) : null,
      categoryName: category?.name || product.category,
      categorySlug: category?.slug || '',
      categoryParentSlug: category?.parent?.slug || '',
    };
  });
}

function publicVisibility() {
  // `$ne` also includes old documents on which these new fields are absent.
  return { published: { $ne: false }, status: { $ne: 'archived' } };
}

async function makeFilters(query) {
  const filters = [publicVisibility()];
  if (query.condition && query.condition !== 'All') filters.push({ condition: query.condition });
  if (query.featured === 'true') filters.push({ featured: true });
  if (query.onSale === 'true') {
    const now = new Date();
    filters.push({ salePrice: { $exists: true, $nin: ['', null] }, promotionStartsAt: { $lte: now }, promotionEndsAt: { $gte: now } });
  }
  if (query.brand) filters.push({ brand: new RegExp(escapeRegex(String(query.brand).slice(0, 100)), 'i') });
  if (query.availability === 'in-stock') filters.push({ stock: { $gt: 0 } });
  if (query.availability === 'out-of-stock') filters.push({ stock: { $lte: 0 } });
  if (query.q) {
    const tokens = String(query.q).trim().slice(0, 120).split(/\s+/).filter(Boolean).slice(0, 8);
    for (const token of tokens) {
      const normalized = token.toLowerCase().replace(/s$/, '');
      const variants = [...new Set([token, ...(SEARCH_SYNONYMS[normalized] || [])])];
      const pattern = new RegExp(variants.map(escapeRegex).join('|'), 'i');
      const matchingCategories = await Category.find({ isActive: true, $or: [{ name: pattern }, { slug: pattern }, { legacyNames: pattern }] }).select('_id').lean();
      const matchingCategoryIds = [];
      for (const category of matchingCategories) matchingCategoryIds.push(...await categoryTreeIds(category._id));
      filters.push({ $or: [
        { title: pattern }, { description: pattern }, { category: pattern }, { legacyCategory: pattern },
        { brand: pattern }, { modelNumber: pattern }, { sku: pattern }, { compatibility: pattern },
        ...(matchingCategoryIds.length ? [{ categoryId: { $in: [...new Map(matchingCategoryIds.map((id) => [String(id), id])).values()] } }] : []),
      ] });
    }
  }
  if (query.minPrice || query.maxPrice) {
    const range = {};
    if (query.minPrice && Number.isFinite(Number(query.minPrice))) range.$gte = Number(query.minPrice);
    if (query.maxPrice && Number.isFinite(Number(query.maxPrice))) range.$lte = Number(query.maxPrice);
    if (Object.keys(range).length) filters.push({ $expr: { $and: [
      ...(range.$gte !== undefined ? [{ $gte: [numericPriceExpression, range.$gte] }] : []),
      ...(range.$lte !== undefined ? [{ $lte: [numericPriceExpression, range.$lte] }] : []),
    ] } });
  }
  return filters;
}

function requestedSort(value, hasSearch) {
  if (value === 'price-asc') return { price: 1 };
  if (value === 'price-desc') return { price: -1 };
  if (value === 'name-asc') return { title: 1 };
  if (value === 'oldest') return { createdAt: 1 };
  if (value === 'newest') return { createdAt: -1 };
  return hasSearch ? { createdAt: -1 } : { featured: -1, createdAt: -1 };
}

async function listProducts(req, res, { manager = false } = {}) {
  try {
    const params = req.query;
    const searchTerm = String(params.q || '').trim().slice(0, 120);
    const filters = manager ? [] : await makeFilters(params);
    if (manager) {
      if (params.status === 'archived') filters.push({ status: 'archived' });
      else filters.push({ status: { $ne: 'archived' } });
      if (params.published === 'true') filters.push({ published: true });
      if (params.published === 'false') filters.push({ published: false });
    }
    if (params.category && params.category !== 'All') filters.push(await categoryProductFilter(params.category));

    const match = filters.length === 1 ? filters[0] : { $and: filters };
    const paginated = params.page !== undefined || params.limit !== undefined || Boolean(searchTerm);
    const page = Math.max(1, parseInt(params.page, 10) || 1);
    const limit = Math.min(48, Math.max(1, parseInt(params.limit, 10) || 24));
    const sort = requestedSort(params.sort, Boolean(searchTerm));
    const count = await Product.countDocuments(match);
    let products;

    if (sort.price !== undefined) {
      products = await Product.aggregate([
        { $match: match },
        { $addFields: { _catalogPrice: numericPriceExpression } },
        { $addFields: { _priceMissing: { $cond: [{ $eq: ['$_catalogPrice', null] }, 1, 0] } } },
        { $sort: { _priceMissing: 1, _catalogPrice: sort.price, _id: 1 } },
        ...(paginated ? [{ $skip: (page - 1) * limit }, { $limit: limit }] : []),
        { $project: { _catalogPrice: 0, _priceMissing: 0 } },
      ]);
    } else if (searchTerm && (!params.sort || params.sort === 'relevance')) {
      const exactTitle = new RegExp(`^${escapeRegex(searchTerm)}$`, 'i');
      const titlePrefix = new RegExp(`^${escapeRegex(searchTerm)}`, 'i');
      const titleContains = new RegExp(escapeRegex(searchTerm), 'i');
      const exactBrand = new RegExp(`^${escapeRegex(searchTerm)}$`, 'i');
      const modelContains = new RegExp(escapeRegex(searchTerm), 'i');
      products = await Product.aggregate([
        { $match: match },
        { $addFields: { _relevance: { $add: [
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$title', ''] }, regex: exactTitle } }, 100, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$title', ''] }, regex: titlePrefix } }, 35, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$title', ''] }, regex: titleContains } }, 18, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$brand', ''] }, regex: exactBrand } }, 25, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$modelNumber', ''] }, regex: modelContains } }, 20, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$sku', ''] }, regex: modelContains } }, 18, 0] },
          { $cond: [{ $regexMatch: { input: { $ifNull: ['$description', ''] }, regex: modelContains } }, 2, 0] },
        ] } } },
        { $sort: { _relevance: -1, createdAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        { $project: { _relevance: 0 } },
      ]);
    } else {
      const find = Product.find(match).sort(sort);
      if (paginated) find.skip((page - 1) * limit).limit(limit);
      products = await find.lean();
    }

    products = await addCategoryPresentation(products);
    if (paginated) {
      return res.json({
        items: products,
        pagination: { page, limit, total: count, pages: Math.ceil(count / limit) },
      });
    }
    return res.json(products);
  } catch (error) {
    console.error('Get products error:', error);
    return res.status(500).json({ message: 'Error fetching products' });
  }
}

// Search and browse supports server-side filters and bounded pagination.
router.get('/', (req, res) => listProducts(req, res));
router.get('/manage/list', auth, requireRole(MANAGER_ROLES), (req, res) => listProducts(req, res, { manager: true }));

router.get('/meta/categories', async (_req, res) => {
  try {
    const categories = await Product.distinct('category', publicVisibility());
    res.json(categories.filter(Boolean).sort((a, b) => a.localeCompare(b)));
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Error fetching categories' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const key = req.params.id;
    const query = isObjectId(key) ? { _id: key } : { $or: [{ slug: key.toLowerCase() }, { previousSlugs: key.toLowerCase() }] };
    const product = await Product.findOne({ ...query, ...publicVisibility(), status: { $ne: 'archived' } }).lean();
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const [presented] = await addCategoryPresentation([product]);
    return res.json(presented);
  } catch (error) {
    console.error('Get product error:', error);
    return res.status(500).json({ message: 'Error fetching product' });
  }
});

router.post('/', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const data = { ...req.body };
    const amount = data.priceAmount === undefined ? parseLegacyPrice(data.price) : normalizePriceAmount(data.priceAmount);
    if (data.priceAmount !== undefined && data.priceAmount !== null && amount === null) return res.status(400).json({ message: 'Enter a valid numeric KES amount or leave it blank for a quoted price.' });
    if (!String(data.price || '').trim() && amount === null) return res.status(400).json({ message: 'Enter a display price or a numeric KES amount.' });
    if (!isAllowedImageRef(data.image)) return res.status(400).json({ message: 'Use a secure image URL or a site-relative image path.' });
    if (!validatePromotion({ ...data, priceAmount: amount })) {
      return res.status(400).json({ message: 'Promotion requires a sale price below the regular price and a valid start and end time.' });
    }
    if (data.categoryId) {
      const category = await Category.findById(data.categoryId);
      if (!category || !category.isActive) return res.status(400).json({ message: 'Choose an active category.' });
      data.category = category.name;
    }
    const product = new Product({
      title: data.title,
      description: data.description,
      price: data.price,
      priceAmount: amount,
      image: data.image,
      images: Array.isArray(data.images) ? data.images.filter(isAllowedImageRef).slice(0, 20) : [],
      category: data.category,
      categoryId: data.categoryId || null,
      brand: data.brand || '',
      modelNumber: data.modelNumber || '',
      sku: data.sku || undefined,
      specifications: cleanSpecifications(data.specifications),
      compatibility: cleanCompatibility(data.compatibility),
      warranty: data.warranty || '',
      condition: data.condition,
      stock: data.stock ?? 0,
      featured: data.featured ?? false,
      published: data.published ?? true,
      salePrice: data.salePrice || '',
      promotionStartsAt: data.promotionStartsAt || null,
      promotionEndsAt: data.promotionEndsAt || null,
      createdBy: req.user._id,
    });
    await product.save();
    await triggerSeoRebuild();
    return res.status(201).json({ message: 'Product created successfully', product });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That SKU is already in use.' });
    if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
    console.error('Create product error:', error);
    return res.status(500).json({ message: 'Error creating product' });
  }
});

router.put('/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    const data = { ...req.body };
    if (data.priceAmount !== undefined && data.priceAmount !== null && normalizePriceAmount(data.priceAmount) === null) return res.status(400).json({ message: 'Enter a valid numeric KES amount or leave it blank for a quoted price.' });
    if (data.image !== undefined && !isAllowedImageRef(data.image)) return res.status(400).json({ message: 'Use a secure image URL or a site-relative image path.' });
    if (data.images !== undefined) data.images = Array.isArray(data.images) ? data.images.filter(isAllowedImageRef).slice(0, 20) : [];
    if (data.specifications !== undefined) data.specifications = cleanSpecifications(data.specifications);
    if (data.compatibility !== undefined) data.compatibility = cleanCompatibility(data.compatibility);
    const nextPromotion = {
      price: data.price ?? product.price,
      priceAmount: data.priceAmount !== undefined ? normalizePriceAmount(data.priceAmount) : (data.price !== undefined ? parseLegacyPrice(data.price) : product.priceAmount),
      salePrice: data.salePrice !== undefined ? data.salePrice : product.salePrice,
      promotionStartsAt: data.salePrice === '' ? null : (data.promotionStartsAt ?? product.promotionStartsAt),
      promotionEndsAt: data.salePrice === '' ? null : (data.promotionEndsAt ?? product.promotionEndsAt),
    };
    if (!validatePromotion(nextPromotion)) {
      return res.status(400).json({ message: 'Promotion requires a sale price below the regular price and a valid start and end time.' });
    }
    const allowed = [
      'title', 'description', 'price', 'priceAmount', 'image', 'images', 'category', 'brand', 'modelNumber', 'sku',
      'specifications', 'compatibility', 'warranty', 'condition', 'stock', 'featured', 'published', 'status',
      'salePrice', 'promotionStartsAt', 'promotionEndsAt',
    ];
    const previousTitle = product.title;
    for (const field of allowed) if (data[field] !== undefined) product[field] = data[field];
    if (data.price !== undefined && data.priceAmount === undefined) product.priceAmount = parseLegacyPrice(data.price);
    if (data.priceAmount !== undefined) product.priceAmount = normalizePriceAmount(data.priceAmount);
    if (data.title !== undefined && data.title !== previousTitle) {
      const nextSlug = `${slugify(data.title) || 'product'}-${String(product._id).slice(-8)}`;
      if (product.slug && product.slug !== nextSlug) product.previousSlugs = [...new Set([...(product.previousSlugs || []), product.slug])].slice(-10);
      product.slug = nextSlug;
    }
    if (data.categoryId !== undefined) {
      if (data.categoryId) {
        const category = await Category.findById(data.categoryId);
        if (!category || !category.isActive) return res.status(400).json({ message: 'Choose an active category.' });
        if (product.category && product.category !== category.name && !product.legacyCategory) product.legacyCategory = product.category;
        product.categoryId = category._id;
        product.category = category.name;
      } else {
        product.categoryId = null;
      }
    } else if (data.category !== undefined && String(data.category).trim() !== product.category) {
      const nextCategoryName = String(data.category).trim();
      const managedCategory = await Category.findOne({ isActive: true, $or: [{ name: nextCategoryName }, { slug: slugify(nextCategoryName) }] });
      if (managedCategory) {
        if (product.category && product.category !== managedCategory.name && !product.legacyCategory) product.legacyCategory = product.category;
        product.categoryId = managedCategory._id;
        product.category = managedCategory.name;
      } else {
        if (product.category && !product.legacyCategory) product.legacyCategory = product.category;
        product.categoryId = null;
        product.category = nextCategoryName;
      }
    }
    if (data.salePrice === '') {
      product.salePrice = '';
      product.promotionStartsAt = null;
      product.promotionEndsAt = null;
    }
    await product.save();
    await triggerSeoRebuild();
    return res.json({ message: 'Product updated successfully', product });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That SKU is already in use.' });
    if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
    console.error('Update product error:', error);
    return res.status(500).json({ message: 'Error updating product' });
  }
});

// Archive products to preserve old enquiry references and image records.
router.delete('/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { status: 'archived', published: false }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    await triggerSeoRebuild();
    return res.json({ message: 'Product archived successfully' });
  } catch (error) {
    console.error('Archive product error:', error);
    return res.status(500).json({ message: 'Error archiving product' });
  }
});

module.exports = router;
