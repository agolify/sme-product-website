const express = require('express');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { auth, requireRole } = require('../middleware/auth');
const triggerSeoRebuild = require('../utils/seoRebuild');

const router = express.Router();
const slugify = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const MANAGER_ROLES = ['admin', 'merchant'];
const isAllowedImageRef = (value) => typeof value === 'string' && (!value || (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value));
const isHomepageHeroImage = (value) => /(?:^|\/)hero[123]\.jfif(?:$|[?#])/i.test(String(value || ''));
const isValidCategoryBanner = (value) => isAllowedImageRef(value) && !isHomepageHeroImage(value);

async function categoryTreeIds(categoryId) {
  const ids = [categoryId];
  let parents = [categoryId];
  for (let depth = 0; depth < 4 && parents.length; depth += 1) {
    const children = await Category.find({ parent: { $in: parents } }).select('_id').lean();
    parents = children.map((child) => child._id);
    ids.push(...parents);
  }
  return ids;
}

async function categoryHasReferences(category) {
  const ids = await categoryTreeIds(category._id);
  if (await Category.exists({ parent: { $in: ids }, isActive: true })) return true;
  const legacyNames = [...new Set([category.name, ...(category.legacyNames || [])])];
  return Product.exists({ $or: [
    { categoryId: { $in: ids } },
    { category: { $in: legacyNames } },
    { legacyCategory: { $in: legacyNames } },
  ] });
}

async function validateParent(parentId) {
  if (!parentId) return null;
  if (!mongoose.Types.ObjectId.isValid(parentId)) return { error: 'Choose a valid parent category.' };
  const parent = await Category.findOne({ _id: parentId, isActive: true }).select('_id parent').lean();
  if (!parent) return { error: 'Choose an active parent category.' };
  if (parent.parent) return { error: 'Categories can have a top-level category and one subcategory level.' };
  return { parent: parent._id };
}

async function serializeCategories({ includeInactive = false } = {}) {
  const categoryQuery = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(categoryQuery).populate('parent', 'name slug previousSlugs').sort({ sortOrder: 1, name: 1 }).lean();
  const [linkedCounts, legacyCounts] = await Promise.all([
    Product.aggregate([
      { $match: { published: { $ne: false }, status: { $ne: 'archived' }, categoryId: { $ne: null } } },
      { $group: { _id: '$categoryId', count: { $sum: 1 } } },
    ]),
    Product.aggregate([
      { $match: { published: { $ne: false }, status: { $ne: 'archived' }, categoryId: null } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);
  const countsByCategoryId = new Map(linkedCounts.map((row) => [String(row._id), row.count]));
  const countsByLegacyName = new Map(legacyCounts.filter((row) => row._id).map((row) => [String(row._id), row.count]));
  const legacyValues = [...countsByLegacyName.keys()];
  const linkedLegacy = new Set();
  const childrenByParent = new Map();
  for (const category of categories) {
    const parentId = category.parent && typeof category.parent === 'object' ? category.parent._id : category.parent;
    if (!parentId) continue;
    const key = String(parentId);
    childrenByParent.set(key, [...(childrenByParent.get(key) || []), category._id]);
  }
  for (const category of categories) {
    const values = [category.name, ...(category.legacyNames || [])].map((name) => String(name).toLowerCase());
    for (const name of values) linkedLegacy.add(name);
    const categoryIds = new Set([String(category._id)]);
    let parents = [String(category._id)];
    for (let depth = 0; depth < 4 && parents.length; depth += 1) {
      parents = parents.flatMap((parentId) => childrenByParent.get(parentId) || []).map(String);
      parents.forEach((id) => categoryIds.add(id));
    }
    category.productCount = [...categoryIds].reduce((count, id) => count + (countsByCategoryId.get(id) || 0), 0)
      + legacyValues.filter((name) => values.includes(name.toLowerCase())).reduce((count, name) => count + (countsByLegacyName.get(name) || 0), 0);
  }

  const legacyNames = legacyValues
    .filter((name) => !linkedLegacy.has(String(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
  const legacy = legacyNames.map((name) => ({
    _id: `legacy:${slugify(name)}`,
    name,
    slug: slugify(name),
    parent: null,
    description: '',
    bannerImage: '',
    sortOrder: 999,
    isActive: true,
    isManaged: false,
    productCount: countsByLegacyName.get(name) || 0,
  }));
  return [...categories.map((category) => ({ ...category, isManaged: true })), ...legacy];
}

router.get('/manage/list', auth, requireRole(MANAGER_ROLES), async (_req, res) => {
  try {
    res.json(await serializeCategories({ includeInactive: true }));
  } catch (error) {
    console.error('Get managed categories error:', error);
    res.status(500).json({ message: 'Error fetching categories' });
  }
});

router.get('/', async (_req, res) => {
  try {
    res.json(await serializeCategories());
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Error fetching categories' });
  }
});

router.post('/', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const { name, parent, description, bannerImage, legacyNames, sortOrder, isActive, seoTitle, seoDescription } = req.body;
    if (!String(name || '').trim()) return res.status(400).json({ message: 'Category name is required.' });
    if (!isValidCategoryBanner(String(bannerImage || ''))) return res.status(400).json({ message: 'Use a category banner image. Homepage hero artwork is reserved for the homepage.' });
    const parentResult = await validateParent(parent);
    if (parentResult?.error) return res.status(400).json({ message: parentResult.error });
    const slug = slugify(req.body.slug || name);
    if (!slug) return res.status(400).json({ message: 'Category name must contain letters or numbers.' });
    const category = await Category.create({
      name, slug, parent: parentResult?.parent || null, description: String(description || '').slice(0, 600), bannerImage: bannerImage || '',
      legacyNames: Array.isArray(legacyNames) ? [...new Set(legacyNames.map((item) => String(item).trim().slice(0, 100)).filter(Boolean))].slice(0, 20) : [], sortOrder: Number(sortOrder) || 0,
      isActive: isActive !== false, seoTitle: seoTitle || '', seoDescription: seoDescription || '',
    });
    await triggerSeoRebuild();
    return res.status(201).json({ message: 'Category created.', category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That category URL is already in use.' });
    if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
    console.error('Create category error:', error);
    return res.status(500).json({ message: 'Error creating category' });
  }
});

router.put('/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: 'Invalid category.' });
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    const oldName = category.name;
    const { name, slug, parent, description, bannerImage, legacyNames, sortOrder, isActive, seoTitle, seoDescription } = req.body;
    if (name !== undefined && String(name).trim() !== category.name) {
      category.legacyNames = [...new Set([...(category.legacyNames || []), category.name])];
      category.name = String(name).trim();
    }
    if (slug !== undefined || name !== undefined) {
      const nextSlug = slugify(slug || name || category.name);
      if (nextSlug !== category.slug) category.previousSlugs = [...new Set([...(category.previousSlugs || []), category.slug])].slice(-10);
      category.slug = nextSlug;
    }
    if (parent !== undefined) {
      if (parent && String(parent) === String(category._id)) return res.status(400).json({ message: 'A category cannot be its own parent.' });
      if (parent && await Category.exists({ parent: category._id })) return res.status(400).json({ message: 'Move subcategories before changing this category parent.' });
      const parentResult = await validateParent(parent);
      if (parentResult?.error) return res.status(400).json({ message: parentResult.error });
      category.parent = parentResult?.parent || null;
    }
    if (description !== undefined) category.description = description;
    if (bannerImage !== undefined) {
      if (!isValidCategoryBanner(String(bannerImage || ''))) return res.status(400).json({ message: 'Use a category banner image. Homepage hero artwork is reserved for the homepage.' });
      category.bannerImage = bannerImage;
    }
    if (legacyNames !== undefined) category.legacyNames = Array.isArray(legacyNames) ? [...new Set(legacyNames.map((item) => String(item).trim().slice(0, 100)).filter(Boolean))].slice(0, 20) : [];
    if (name !== undefined && String(name).trim() !== oldName) category.legacyNames = [...new Set([...(category.legacyNames || []), oldName])].slice(0, 20);
    if (sortOrder !== undefined) category.sortOrder = Number(sortOrder) || 0;
    if (isActive !== undefined && !isActive && category.isActive && await categoryHasReferences(category)) {
      return res.status(409).json({ message: 'Reassign products and child categories before hiding this category.' });
    }
    if (isActive !== undefined) category.isActive = Boolean(isActive);
    if (seoTitle !== undefined) category.seoTitle = seoTitle;
    if (seoDescription !== undefined) category.seoDescription = seoDescription;
    await category.save();
    await triggerSeoRebuild();
    return res.json({ message: 'Category updated.', category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'That category URL is already in use.' });
    if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
    console.error('Update category error:', error);
    return res.status(500).json({ message: 'Error updating category' });
  }
});

router.delete('/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found.' });
    if (await categoryHasReferences(category)) return res.status(409).json({ message: 'Reassign products and child categories before archiving this category.' });
    category.isActive = false;
    await category.save();
    await triggerSeoRebuild();
    return res.json({ message: 'Category archived. Existing products and links are preserved.' });
  } catch (error) {
    console.error('Archive category error:', error);
    return res.status(500).json({ message: 'Error archiving category' });
  }
});

module.exports = router;
