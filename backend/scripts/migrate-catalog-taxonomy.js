require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { parseLegacyPrice } = require('../utils/pricing');

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const valueAfter = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const mappingFile = valueAfter('--mapping');
const mapping = mappingFile ? JSON.parse(fs.readFileSync(path.resolve(mappingFile), 'utf8')) : null;
const restoreFile = valueAfter('--restore');
const backupManifestFile = valueAfter('--backup-manifest');
const writesRequested = flag('--apply');
const confirmedDatabase = valueAfter('--confirm-db');
const slugify = (value) => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

function usage() {
  console.log('Read-only preview: node backend/scripts/migrate-catalog-taxonomy.js [--mapping path/to/map.json]');
  console.log('First create a full database/GridFS backup outside the repository with backend/scripts/backup-catalog.js.');
  console.log('Apply only after review: ALLOW_CATALOG_MIGRATION_WRITES=true node backend/scripts/migrate-catalog-taxonomy.js --mapping path/to/map.json --apply --confirm-db <database-name> --backup-manifest /absolute/path/to/manifest.json');
  console.log('Restore taxonomy fields: ALLOW_CATALOG_MIGRATION_WRITES=true node backend/scripts/migrate-catalog-taxonomy.js --restore /absolute/path/to/taxonomy-backup.json --apply --confirm-db <database-name> --backup-manifest /absolute/path/to/manifest.json');
  console.log('Mapping format: { categories: [{ key, name, slug, parentKey?, description?, bannerImage? }], products: [{ id | sku | title, categoryKey }] }.');
}

function resolveProductSelector(item, products) {
  const selectors = ['id', 'sku', 'title'].filter((key) => item[key]);
  if (selectors.length !== 1) throw new Error('Each product mapping must provide exactly one of id, sku or title.');
  const key = selectors[0];
  const matches = products.filter((product) => {
    if (key === 'id') return String(product._id) === String(item.id);
    if (key === 'sku') return String(product.sku || '').toUpperCase() === String(item.sku).toUpperCase();
    return String(product.title || '').trim().toLowerCase() === String(item.title).trim().toLowerCase();
  });
  if (matches.length !== 1) throw new Error(`Product mapping by ${key} matched ${matches.length} records; use a unique database id or SKU.`);
  return matches[0];
}

async function main() {
  if (flag('--help')) { usage(); return; }
  if (writesRequested && ((!mapping && !restoreFile) || (mapping && restoreFile) || process.env.ALLOW_CATALOG_MIGRATION_WRITES !== 'true' || !confirmedDatabase || !backupManifestFile)) {
    throw new Error('Writes require a mapping or restore file, ALLOW_CATALOG_MIGRATION_WRITES=true, --confirm-db and a verified --backup-manifest. No changes were made.');
  }
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const databaseName = mongoose.connection.name;
  if (writesRequested && confirmedDatabase !== databaseName) throw new Error(`Database confirmation did not match connected database “${databaseName}”. No changes were made.`);
  let backupManifest = null;
  if (writesRequested) {
    const resolvedManifestFile = path.resolve(backupManifestFile);
    const repositoryRoot = fs.realpathSync(path.resolve(__dirname, '../..'));
    const manifestDirectory = fs.realpathSync(path.dirname(resolvedManifestFile));
    if (manifestDirectory === repositoryRoot || manifestDirectory.startsWith(repositoryRoot + path.sep)) {
      throw new Error('The full backup manifest and migration backups must be stored outside the repository. No changes were made.');
    }
    backupManifest = JSON.parse(fs.readFileSync(resolvedManifestFile, 'utf8'));
    const archivePath = backupManifest.archivePath;
    if (!path.isAbsolute(archivePath || '') || backupManifest.databaseName !== databaseName || !fs.existsSync(archivePath) || fs.statSync(archivePath).size === 0
      || !Number.isFinite(backupManifest.productCount) || !Number.isFinite(backupManifest.categoryCount)
      || !Number.isFinite(backupManifest.gridFsFileCount)) {
      throw new Error('The full backup manifest must match the connected database and reference a non-empty archive. No changes were made.');
    }
    if (!restoreFile) {
      const [productCount, categoryCount, gridFsFileCount] = await Promise.all([
        Product.countDocuments({}),
        Category.countDocuments({}),
        mongoose.connection.db.collection('uploads.files').countDocuments({}),
      ]);
      if (productCount !== backupManifest.productCount || categoryCount !== backupManifest.categoryCount || gridFsFileCount !== backupManifest.gridFsFileCount) {
        throw new Error('Catalog or GridFS record counts changed since the full backup. Create a new backup and preview again. No changes were made.');
      }
    }
  }

  if (restoreFile) {
    if (!writesRequested) throw new Error('Restoring a backup requires the protected write flags. No changes were made.');
    const backup = JSON.parse(fs.readFileSync(path.resolve(restoreFile), 'utf8'));
    if (backup.databaseName !== databaseName) throw new Error(`Backup database “${backup.databaseName}” does not match “${databaseName}”. No changes were made.`);
    for (const item of backup.productBackup || []) {
      await Product.updateOne({ _id: item._id }, { $set: { category: item.category, categoryId: item.categoryId || null, legacyCategory: item.legacyCategory || '', slug: item.slug || '', priceAmount: item.priceAmount ?? null } });
    }
    for (const category of backup.existingCategories || []) {
      await Category.replaceOne({ _id: category._id }, category, { upsert: true });
    }
    const originalSlugs = new Set((backup.existingCategories || []).map((category) => category.slug));
    for (const slug of [...(backup.mappedSlugs || [])].reverse()) {
      if (originalSlugs.has(slug)) continue;
      const category = await Category.findOne({ slug });
      if (!category) continue;
      const [productsUsingCategory, childCategories] = await Promise.all([
        Product.exists({ categoryId: category._id }),
        Category.exists({ parent: category._id }),
      ]);
      if (productsUsingCategory || childCategories) throw new Error(`Cannot remove new category “${slug}”: it has current product or child references. Restore those references first.`);
      await Category.deleteOne({ _id: category._id });
    }
    console.log(`Restored catalog assignments from ${restoreFile}. GridFS images were not changed.`);
    await mongoose.disconnect();
    return;
  }

  const products = await Product.find({ status: { $ne: 'archived' } }).select('_id title sku category categoryId legacyCategory slug image images condition price priceAmount').lean();
  const categoryCounts = new Map();
  for (const product of products) categoryCounts.set(product.category || '(missing category)', (categoryCounts.get(product.category || '(missing category)') || 0) + 1);
  const productMappings = mapping?.products || [];
  const categories = mapping?.categories || [];
  const selectedProducts = [];
  const mappingIssues = [];
  if (mapping) {
    const categoryKeys = new Set(categories.map((category) => category.key));
    if (categoryKeys.size !== categories.length) throw new Error('Category mapping keys must be unique.');
    const categorySlugs = categories.map((category) => slugify(category.slug || category.name));
    if (categorySlugs.some((slug) => !slug) || new Set(categorySlugs).size !== categorySlugs.length) throw new Error('Category slugs must be valid and unique.');
    for (const category of categories) {
      if (!category.key || !category.name) throw new Error('Each mapped category needs a unique key and name.');
      if (category.parentKey && !categoryKeys.has(category.parentKey)) throw new Error(`Unknown parentKey “${category.parentKey}” for “${category.name}”.`);
      if (category.parentKey && categories.find((item) => item.key === category.parentKey)?.parentKey) throw new Error(`Category “${category.name}” exceeds the supported root and subcategory levels.`);
    }
    const usedProducts = new Set();
    for (const item of productMappings) {
      if (!categoryKeys.has(item.categoryKey)) throw new Error(`Unknown categoryKey “${item.categoryKey}”.`);
      try {
        const product = resolveProductSelector(item, products);
        if (usedProducts.has(String(product._id))) throw new Error('Product appears more than once in the mapping.');
        usedProducts.add(String(product._id));
        selectedProducts.push({ product, category: categories.find((category) => category.key === item.categoryKey) });
      } catch (error) {
        mappingIssues.push(error.message);
      }
    }
  }

  console.log(`Catalog migration preview for database ${databaseName}`);
  console.log(`Active product records: ${products.length}`);
  const numericPriceCount = products.filter((product) => Number.isFinite(product.priceAmount) && product.priceAmount > 0 || product.priceAmount == null && parseLegacyPrice(product.price) !== null).length;
  console.log('Products with a safe numeric KES amount: ' + numericPriceCount);
  console.log('Products requiring price review or quoting: ' + (products.length - numericPriceCount));
  console.log('Current category values:');
  for (const [name, count] of [...categoryCounts].sort(([a], [b]) => a.localeCompare(b))) console.log(`  ${name}: ${count}`);
  console.log(`Mapped category definitions: ${categories.length}`);
  console.log(`Explicit product assignments: ${selectedProducts.length}`);
  console.log(`Mapping issues: ${mappingIssues.length}`);
  console.log(`Unassigned product records: ${Math.max(0, products.length - selectedProducts.length)}`);
  if (!writesRequested) {
    if (mappingIssues.length) console.log('Some source product identifiers do not match this database. Review the source dump and current inventory before preparing a revised mapping.');
    console.log('Dry run only. No categories or products were written. Review the product-to-category mapping, then rerun with all write guards to apply.');
    await mongoose.disconnect();
    return;
  }
  if (mappingIssues.length) throw new Error('The mapping has unresolved product identifiers or duplicates. No changes were made.');
  if (!categories.length || !selectedProducts.length) throw new Error('Refusing to apply an empty category or product mapping.');
  if (selectedProducts.length !== products.length) throw new Error('The map must cover every non-archived product before apply. Review the dry-run counts and update the mapping. No changes were made.');

  const backupDirectory = path.dirname(path.resolve(backupManifestFile));
  fs.mkdirSync(backupDirectory, { recursive: true });
  const repositoryRoot = fs.realpathSync(path.resolve(__dirname, '../..'));
  const realBackupDirectory = fs.realpathSync(backupDirectory);
  if (realBackupDirectory === repositoryRoot || realBackupDirectory.startsWith(repositoryRoot + path.sep)) {
    throw new Error('Migration backups must be stored outside the repository. No changes were made.');
  }
  const backupFile = path.join(backupDirectory, `catalog-migration-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  const existingCategories = await Category.find({ slug: { $in: categories.map((item) => slugify(item.slug || item.name)) } }).lean();
  const existingBySlug = new Map(existingCategories.map((category) => [category.slug, category]));
  const productBackup = selectedProducts.map(({ product }) => ({ _id: product._id, category: product.category, categoryId: product.categoryId || null, legacyCategory: product.legacyCategory || '', slug: product.slug || '', priceAmount: product.priceAmount ?? null }));
  const createdAt = new Date();
  const mappedSlugs = categories.map((category) => slugify(category.slug || category.name));
  fs.writeFileSync(backupFile, JSON.stringify({ databaseName, createdAt, productBackup, existingCategories, mappedSlugs }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });

  try {
    const categoryIds = new Map();
    for (const category of categories) {
      const parent = category.parentKey ? categoryIds.get(category.parentKey) : null;
      if (category.parentKey && !parent) throw new Error(`Parent category ${category.parentKey} must appear before ${category.key}.`);
      const slug = slugify(category.slug || category.name);
      const legacyNames = [...new Set([...(existingBySlug.get(slug)?.legacyNames || []), ...(category.legacyNames || [])])];
      const saved = await Category.findOneAndUpdate(
        { slug },
        { $set: {
          name: category.name,
          slug,
          parent,
          description: category.description || '',
          bannerImage: category.bannerImage || '',
          legacyNames,
          sortOrder: Number.isFinite(Number(category.sortOrder)) ? Number(category.sortOrder) : categories.indexOf(category) * 10,
          isActive: true,
        } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
      categoryIds.set(category.key, saved._id);
    }
    for (const { product, category } of selectedProducts) {
      const categoryId = categoryIds.get(category.key);
      const productSlug = product.slug || `${slugify(product.title)}-${String(product._id).slice(-8)}`;
      await Product.updateOne({ _id: product._id }, { $set: { category: category.name, categoryId, legacyCategory: product.category || '', slug: productSlug, priceAmount: product.priceAmount ?? parseLegacyPrice(product.price) } });
    }
    console.log(`Applied ${selectedProducts.length} product assignments. Backup: ${backupFile}`);
    console.log('No product records or GridFS image files were deleted. Preserve this backup until category URLs and product counts are reviewed.');
  } catch (error) {
    console.error(`Migration stopped. Backup retained at ${backupFile}. Restore prior category assignments from that backup before retrying.`);
    throw error;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
  mongoose.disconnect().catch(() => {});
});
