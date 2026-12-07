const express = require('express');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const Enquiry = require('../models/Enquiry');
const User = require('../models/User');
const { auth, requireRole } = require('../middleware/auth');
const { validatePublicEnquiry, createPublicEnquiry, notifyEnquiry } = require('../services/enquiryService');

const router = express.Router();
const MANAGER_ROLES = ['admin', 'merchant'];
const publicLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false });
const statuses = new Set(['new', 'contacted', 'quoted', 'closed']);
const idOf = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));
const responseSummary = (enquiry) => ({
  id: String(enquiry._id),
  status: enquiry.status,
  submittedAt: enquiry.createdAt,
});

router.post('/', publicLimit, async (req, res) => {
  const parsed = validatePublicEnquiry({ ...req.body, idempotencyKey: req.get('Idempotency-Key') || req.body.idempotencyKey });
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await createPublicEnquiry(parsed.value);
    if (!result.duplicate) await notifyEnquiry(result.enquiry);
    return res.status(result.duplicate ? 200 : 201).json({
      message: 'Your enquiry has been saved. Dawa will follow up shortly.',
      enquiry: responseSummary(result.enquiry),
    });
  } catch (error) {
    console.error('Create enquiry error:', error.message);
    return res.status(500).json({ message: 'Unable to save your enquiry. Please try again or contact Dawa directly.' });
  }
});

router.get('/manage', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const filter = {};
    const extraConditions = [];
    if (req.query.status && statuses.has(String(req.query.status))) filter.status = req.query.status;
    if (req.query.assignedTo === 'unassigned') filter.assignedTo = null;
    else if (req.query.assignedTo && idOf(req.query.assignedTo)) filter.assignedTo = req.query.assignedTo;
    if (req.query.due === 'overdue') {
      extraConditions.push({ status: { $ne: 'closed' } });
      filter.followUpAt = { $lt: new Date() };
    } else if (req.query.due === 'upcoming') {
      extraConditions.push({ status: { $ne: 'closed' } });
      filter.followUpAt = { $gte: new Date() };
    }
    if (extraConditions.length) filter.$and = extraConditions;
    const sort = req.query.due ? { followUpAt: 1, createdAt: -1 } : { createdAt: -1 };
    const [items, total] = await Promise.all([
      Enquiry.find(filter).populate('assignedTo', 'name email role').sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      Enquiry.countDocuments(filter),
    ]);
    return res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error('List enquiries error:', error.message);
    return res.status(500).json({ message: 'Error fetching enquiries.' });
  }
});

router.get('/manage/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  if (!idOf(req.params.id)) return res.status(400).json({ message: 'Invalid enquiry.' });
  const enquiry = await Enquiry.findById(req.params.id).populate('assignedTo', 'name email role').populate('activities.actor', 'name email').lean();
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
  return res.json(enquiry);
});

router.patch('/:id', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  if (!idOf(req.params.id)) return res.status(400).json({ message: 'Invalid enquiry.' });
  try {
    const enquiry = await Enquiry.findById(req.params.id);
    if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
    const now = new Date();
    if (req.body.status !== undefined) {
      if (!statuses.has(req.body.status)) return res.status(400).json({ message: 'Choose a valid enquiry status.' });
      if (enquiry.status !== req.body.status) {
        const oldStatus = enquiry.status;
        enquiry.status = req.body.status;
        enquiry.activities.push({ kind: 'status_changed', actor: req.user._id, detail: `Status changed from ${oldStatus} to ${req.body.status}.` });
        if (req.body.status === 'closed') {
          enquiry.closedAt = now;
          enquiry.purgeAfter = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
        } else if (oldStatus === 'closed') {
          enquiry.closedAt = null;
          enquiry.purgeAfter = null;
        }
      }
    }
    if (req.body.assignedTo !== undefined) {
      const assigneeId = req.body.assignedTo ? String(req.body.assignedTo) : '';
      if (assigneeId && !idOf(assigneeId)) return res.status(400).json({ message: 'Choose a valid team member.' });
      if (assigneeId) {
        const user = await User.findOne({ _id: assigneeId, isActive: true, role: { $in: MANAGER_ROLES } }).select('_id');
        if (!user) return res.status(400).json({ message: 'Choose an active admin or merchant.' });
      }
      const nextAssignee = assigneeId || null;
      if (String(enquiry.assignedTo || '') !== String(nextAssignee || '')) {
        enquiry.assignedTo = nextAssignee;
        enquiry.activities.push({ kind: 'assigned', actor: req.user._id, detail: nextAssignee ? 'Enquiry assigned to a team member.' : 'Enquiry unassigned.' });
      }
    }
    if (req.body.followUpAt !== undefined) {
      const followUpAt = req.body.followUpAt === null || req.body.followUpAt === '' ? null : new Date(req.body.followUpAt);
      if (followUpAt && !Number.isFinite(followUpAt.getTime())) return res.status(400).json({ message: 'Enter a valid follow-up date.' });
      if (String(enquiry.followUpAt || '') !== String(followUpAt || '')) {
        enquiry.followUpAt = followUpAt;
        enquiry.activities.push({ kind: 'follow_up_changed', actor: req.user._id, detail: followUpAt ? `Follow-up scheduled for ${followUpAt.toISOString()}.` : 'Follow-up date cleared.' });
      }
    }
    await enquiry.save();
    await enquiry.populate('assignedTo', 'name email role');
    return res.json({ message: 'Enquiry updated.', enquiry });
  } catch (error) {
    console.error('Update enquiry error:', error.message);
    return res.status(500).json({ message: 'Error updating enquiry.' });
  }
});

router.post('/:id/notes', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  if (!idOf(req.params.id)) return res.status(400).json({ message: 'Invalid enquiry.' });
  const note = String(req.body.note || '').trim();
  if (!note || note.length > 2000) return res.status(400).json({ message: 'Enter an internal note up to 2,000 characters.' });
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
  enquiry.activities.push({ kind: 'note_added', actor: req.user._id, detail: note });
  await enquiry.save();
  await enquiry.populate('activities.actor', 'name email');
  return res.status(201).json({ message: 'Note added.', activities: enquiry.activities });
});

router.post('/:id/retry-notification', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  if (!idOf(req.params.id)) return res.status(400).json({ message: 'Invalid enquiry.' });
  const enquiry = await Enquiry.findById(req.params.id);
  if (!enquiry) return res.status(404).json({ message: 'Enquiry not found.' });
  await notifyEnquiry(enquiry);
  return res.json({ message: enquiry.notificationStatus === 'sent' ? 'Notification sent.' : 'Notification could not be sent.', notificationStatus: enquiry.notificationStatus });
});

module.exports = router;
