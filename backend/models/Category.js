const mongoose = require('mongoose');

const slugify = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '');

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
  previousSlugs: { type: [String], default: [] },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  description: { type: String, trim: true, maxlength: 600, default: '' },
  bannerImage: { type: String, trim: true, default: '' },
  legacyNames: { type: [String], default: [] },
  sortOrder: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  seoTitle: { type: String, trim: true, maxlength: 70, default: '' },
  seoDescription: { type: String, trim: true, maxlength: 180, default: '' },
}, { timestamps: true });

categorySchema.pre('validate', function setSlug(next) {
  if (!this.slug && this.name) this.slug = slugify(this.name);
  next();
});

categorySchema.index({ parent: 1, sortOrder: 1, name: 1 });

module.exports = mongoose.model('Category', categorySchema);
