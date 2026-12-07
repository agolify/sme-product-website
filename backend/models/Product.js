const mongoose = require('mongoose');
const { parseLegacyPrice, normalizePriceAmount } = require('../utils/pricing');

const slugify = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '') || 'product';

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 180
  },
  description: {
    type: String,
    required: true,
    trim: true,
    maxlength: 12000
  },
  price: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  // Numeric KES value for filters and sorting. `price` stays as the display
  // string until every legacy value has been reviewed.
  priceAmount: { type: Number, min: 0, default: null },
  image: {
    type: String, // GridFS file ID or URL (primary image)
    required: true,
    maxlength: 1000
  },
  images: {
    type: [String], // Array of GridFS file IDs or URLs (additional images)
    default: []
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  // `category` remains the legacy display value until every existing record is
  // explicitly reconciled. New products also reference the category collection.
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },
  // Keeps the pre-taxonomy category label for old category URLs and migration rollback.
  legacyCategory: { type: String, trim: true, default: '' },
  brand: { type: String, trim: true, maxlength: 100, default: '' },
  modelNumber: { type: String, trim: true, maxlength: 100, default: '' },
  sku: { type: String, trim: true, uppercase: true, maxlength: 80, default: undefined },
  slug: { type: String, trim: true, lowercase: true, index: true },
  previousSlugs: { type: [String], default: [] },
  specifications: { type: mongoose.Schema.Types.Mixed, default: {} },
  compatibility: { type: [String], default: [] },
  warranty: { type: String, trim: true, default: '' },
  published: { type: Boolean, default: true },
  status: {
    type: String,
    enum: ['active', 'archived'],
    default: 'active'
  },
  condition: {
    type: String,
    required: true,
    enum: ['Excellent', 'Good', 'Fair', 'New', 'Used', 'Refurbished']
  },
  stock: {
    type: Number,
    default: 0,
    min: 0
  },
  salePrice: { type: String, trim: true, default: "" },
  promotionStartsAt: { type: Date, default: null },
  promotionEndsAt: { type: Date, default: null },
  featured: {
    type: Boolean,
    default: false
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Index for better query performance
productSchema.index({ category: 1, condition: 1 });
productSchema.index({ featured: 1 });
productSchema.index({ categoryId: 1, condition: 1, published: 1, status: 1 });
productSchema.index({ sku: 1 }, { unique: true, sparse: true });
productSchema.index({ categoryId: 1, priceAmount: 1, published: 1, status: 1 });

productSchema.pre('validate', function setSlug(next) {
  if (this.isNew && !this.slug && this._id) {
    this.slug = `${slugify(this.title)}-${String(this._id).slice(-8)}`;
  }
  if (this.sku) this.sku = this.sku.trim().toUpperCase();
  else this.sku = undefined;
  if (this.isModified('priceAmount')) this.priceAmount = normalizePriceAmount(this.priceAmount);
  else if (this.isModified('price') && this.priceAmount == null) this.priceAmount = parseLegacyPrice(this.price);
  next();
});

module.exports = mongoose.model('Product', productSchema);
