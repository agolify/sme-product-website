console.error('This legacy migration is disabled because it mapped unrelated categories to generic labels and could not roll back changes safely.');
console.error('Use migrate-catalog-taxonomy.js with an explicit product-to-category map. It previews changes by default and requires separate write guards to apply.');
process.exitCode = 1;
