const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  slug: { type: String, trim: true, default: '' },
  sku: { type: String, trim: true, default: '' },
  quantity: { type: Number, required: true, min: 1, max: 99 },
  priceDisplay: { type: String, trim: true, default: '' },
  priceAmount: { type: Number, default: null },
}, { _id: false });

const activitySchema = new mongoose.Schema({
  kind: {
    type: String,
    enum: ['created', 'status_changed', 'assigned', 'follow_up_changed', 'note_added', 'notification_sent', 'notification_failed'],
    required: true,
  },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  detail: { type: String, trim: true, maxlength: 2000, default: '' },
  createdAt: { type: Date, default: Date.now },
});

const enquirySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  subject: { type: String, trim: true, maxlength: 160, default: '' },
  message: { type: String, trim: true, maxlength: 6000, default: '' },
  source: { type: String, enum: ['contact', 'cart'], required: true },
  items: { type: [itemSchema], default: [] },
  status: { type: String, enum: ['new', 'contacted', 'quoted', 'closed'], default: 'new', index: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  followUpAt: { type: Date, default: null },
  activities: { type: [activitySchema], default: [] },
  notificationStatus: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
  notificationError: { type: String, trim: true, maxlength: 300, default: '' },
  notificationSentAt: { type: Date, default: null },
  idempotencyKey: { type: String, trim: true, maxlength: 120, default: undefined },
  closedAt: { type: Date, default: null },
  purgeAfter: { type: Date, default: null },
}, { timestamps: true });

enquirySchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
enquirySchema.index({ status: 1, followUpAt: 1, createdAt: -1 });
enquirySchema.index({ assignedTo: 1, status: 1, followUpAt: 1 });
enquirySchema.index({ followUpAt: 1, createdAt: -1 });
enquirySchema.index({ createdAt: -1 });
enquirySchema.index({ purgeAfter: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('Enquiry', enquirySchema);
