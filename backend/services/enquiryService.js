const mongoose = require('mongoose');
const { Resend } = require('resend');
const Enquiry = require('../models/Enquiry');
const Product = require('../models/Product');
const { parseLegacyPrice } = require('../utils/pricing');

const escapeHtml = (value) => String(value || '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function validatePublicEnquiry(body) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const subject = String(body.subject || '').trim();
  const message = String(body.message || '').trim();
  const source = body.source === 'cart' ? 'cart' : 'contact';

  if (!name) return { error: 'Name is required.' };
  if (!email && !phone) return { error: 'Enter an email address or phone number.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email address.' };
  if (source === 'contact' && !message) return { error: 'Message is required.' };
  if (name.length > 120 || email.length > 254 || phone.length > 40 || subject.length > 160 || message.length > 6000) {
    return { error: 'Please shorten the enquiry fields and try again.' };
  }
  const submittedItems = body.items === undefined ? [] : body.items;
  if (!Array.isArray(submittedItems) || submittedItems.length > 20) return { error: 'An enquiry can contain up to 20 items.' };

  const items = [];
  for (const item of submittedItems) {
    const productId = String(item?.productId || '');
    const quantity = Number(item?.quantity);
    if (!mongoose.Types.ObjectId.isValid(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      return { error: 'One or more enquiry items are invalid.' };
    }
    items.push({ productId: new mongoose.Types.ObjectId(productId), quantity });
  }
  if (source === 'cart' && items.length === 0) return { error: 'Add at least one product to your enquiry.' };

  const idempotencyKey = String(body.idempotencyKey || '').trim().slice(0, 120);
  return { value: { name, email, phone, subject, message, source, items, idempotencyKey: idempotencyKey || undefined } };
}

async function createPublicEnquiry(input) {
  if (input.idempotencyKey) {
    const existing = await Enquiry.findOne({ idempotencyKey: input.idempotencyKey });
    if (existing) return { enquiry: existing, duplicate: true };
  }

  const ids = [...new Map(input.items.map((item) => [String(item.productId), item.productId])).values()];
  const products = ids.length ? await Product.find({ _id: { $in: ids } })
    .select('_id title slug sku price priceAmount').lean() : [];
  const productsById = new Map(products.map((product) => [String(product._id), product]));
  const snapshots = input.items.map(({ productId, quantity }) => {
    const product = productsById.get(String(productId));
    return {
      productId,
      title: product?.title || 'Product no longer available',
      slug: product?.slug || '',
      sku: product?.sku || '',
      quantity,
      priceDisplay: product?.price || '',
      priceAmount: Number.isFinite(product?.priceAmount) ? product.priceAmount : parseLegacyPrice(product?.price),
    };
  });

  try {
    const enquiry = await Enquiry.create({
      ...input,
      items: snapshots,
      activities: [{ kind: 'created', detail: `Received through ${input.source} form.` }],
    });
    return { enquiry, duplicate: false };
  } catch (error) {
    if (error.code === 11000 && input.idempotencyKey) {
      const existing = await Enquiry.findOne({ idempotencyKey: input.idempotencyKey });
      if (existing) return { enquiry: existing, duplicate: true };
    }
    throw error;
  }
}

async function notifyEnquiry(enquiry) {
  try {
    if (!process.env.RESEND_API_KEY || !process.env.CONTACT_RECEIVER_EMAIL) {
      throw new Error('Email notification is not configured.');
    }
    const resend = new Resend(process.env.RESEND_API_KEY);
    const lines = enquiry.items.map((item) => `<li>${escapeHtml(item.title)} × ${item.quantity}${item.priceDisplay ? ` — ${escapeHtml(item.priceDisplay)}` : ''}</li>`).join('');
    const data = await resend.emails.send({
      from: process.env.CONTACT_FROM_EMAIL || 'Dawa Enquiries <onboarding@resend.dev>',
      to: process.env.CONTACT_RECEIVER_EMAIL,
      ...(enquiry.email ? { reply_to: enquiry.email } : {}),
      subject: `${String(enquiry.subject || 'New product enquiry').replace(/[\r\n]/g, ' ').slice(0, 160)} from ${String(enquiry.name).replace(/[\r\n]/g, ' ').slice(0, 120)}`,
      html: `<div style="font-family:Arial,sans-serif;color:#333"><h2>New ${escapeHtml(enquiry.source)} enquiry</h2><p><strong>Name:</strong> ${escapeHtml(enquiry.name)}</p><p><strong>Email:</strong> ${escapeHtml(enquiry.email || 'Not provided')}</p><p><strong>Phone:</strong> ${escapeHtml(enquiry.phone || 'Not provided')}</p><p><strong>Message:</strong><br>${escapeHtml(enquiry.message).replace(/\r?\n/g, '<br>')}</p>${lines ? `<h3>Items</h3><ul>${lines}</ul>` : ''}<p>Open the admin dashboard to follow up.</p></div>`,
    });
    if (data?.error) throw new Error('Email provider rejected the notification.');
    enquiry.notificationStatus = 'sent';
    enquiry.notificationError = '';
    enquiry.notificationSentAt = new Date();
    enquiry.activities.push({ kind: 'notification_sent', detail: 'Internal email notification sent.' });
  } catch (error) {
    enquiry.notificationStatus = 'failed';
    enquiry.notificationError = String(error?.message || 'Notification failed').slice(0, 300);
    enquiry.activities.push({ kind: 'notification_failed', detail: 'Internal email notification failed.' });
  }
  await enquiry.save();
  return enquiry;
}

module.exports = { validatePublicEnquiry, createPublicEnquiry, notifyEnquiry };
