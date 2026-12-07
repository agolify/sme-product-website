const mongoose = require('mongoose');

const heroSlideSchema = new mongoose.Schema({
  image: { type: String, required: true, trim: true },
  eyebrow: { type: String, trim: true, default: '' },
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  action: { type: String, trim: true, default: 'Browse products' },
  href: { type: String, trim: true, default: '/products' },
  enabled: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
}, { _id: true });

const siteSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'homepage' },
  heroSlides: { type: [heroSlideSchema], default: [] },
  featuredCategorySlugs: { type: [String], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('SiteSettings', siteSettingsSchema);
