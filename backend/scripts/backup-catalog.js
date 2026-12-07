require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');

const args = process.argv.slice(2);
const valueAfter = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

async function main() {
  const outputDirectory = valueAfter('--output-dir');
  const confirmedDatabase = valueAfter('--confirm-db');
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not configured.');
  if (!outputDirectory || !path.isAbsolute(outputDirectory)) throw new Error('Provide an absolute --output-dir outside the repository.');
  if (!confirmedDatabase) throw new Error('Provide --confirm-db with the exact target database name.');

  const repositoryRoot = path.resolve(__dirname, '../..');
  const resolvedOutput = path.resolve(outputDirectory);
  if (isInside(repositoryRoot, resolvedOutput)) throw new Error('Catalog backups must be stored outside the repository.');

  fs.mkdirSync(resolvedOutput, { recursive: true });
  const realRepositoryRoot = fs.realpathSync(repositoryRoot);
  const realOutputDirectory = fs.realpathSync(resolvedOutput);
  if (isInside(realRepositoryRoot, realOutputDirectory)) throw new Error('Catalog backups must be stored outside the repository.');

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    const databaseName = mongoose.connection.name;
    if (databaseName !== confirmedDatabase) throw new Error(`Target database “${databaseName}” does not match --confirm-db. No backup was created.`);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const archivePath = path.join(resolvedOutput, `dawa-${databaseName}-${stamp}.archive.gz`);
    const manifestPath = `${archivePath}.manifest.json`;
    fs.closeSync(fs.openSync(archivePath, 'wx', 0o600));
    const dump = spawnSync('mongodump', ['--uri', uri, `--archive=${archivePath}`, '--gzip'], { stdio: 'inherit' });
    if (dump.error) throw new Error(`mongodump could not run: ${dump.error.message}`);
    if (dump.status !== 0) throw new Error(`mongodump exited with status ${dump.status}.`);
    const archiveStat = fs.statSync(archivePath);
    if (!archiveStat.size) throw new Error('mongodump created an empty archive.');
    fs.chmodSync(archivePath, 0o600);

    const [productCount, categoryCount, gridFsCount, products] = await Promise.all([
      Product.countDocuments({}),
      Category.countDocuments({}),
      mongoose.connection.db.collection('uploads.files').countDocuments({}),
      Product.find({}).select('_id image images category categoryId price priceAmount').lean(),
    ]);
    const imageReferences = [...new Set(products.flatMap((product) => [product.image, ...(product.images || [])]).filter(Boolean))].sort();
    const manifest = {
      databaseName,
      createdAt: new Date().toISOString(),
      archivePath,
      archiveBytes: archiveStat.size,
      productCount,
      categoryCount,
      gridFsFileCount: gridFsCount,
      uniqueImageReferences: imageReferences.length,
      imageReferences,
      note: 'mongodump archive contains the full database, including GridFS uploads.files and uploads.chunks.',
    };
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
    console.log(`Catalog backup completed for database ${databaseName}.`);
    console.log(`Archive: ${archivePath}`);
    console.log(`Manifest: ${manifestPath}`);
    console.log(`Products: ${productCount}; categories: ${categoryCount}; GridFS files: ${gridFsCount}; image references: ${imageReferences.length}.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
  mongoose.disconnect().catch(() => {});
});
