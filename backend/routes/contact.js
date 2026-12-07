const express = require('express');
const rateLimit = require('express-rate-limit');
const { validatePublicEnquiry, createPublicEnquiry, notifyEnquiry } = require('../services/enquiryService');

const router = express.Router();
const contactLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false });

router.post('/', contactLimit, async (req, res) => {
  const parsed = validatePublicEnquiry({
    ...req.body,
    source: 'contact',
    idempotencyKey: req.get('Idempotency-Key') || req.body.idempotencyKey,
  });
  if (parsed.error) return res.status(400).json({ message: parsed.error });
  try {
    const result = await createPublicEnquiry(parsed.value);
    if (!result.duplicate) await notifyEnquiry(result.enquiry);
    return res.status(result.duplicate ? 200 : 201).json({
      message: 'Message saved successfully. Dawa will follow up shortly.',
      enquiry: {
        id: String(result.enquiry._id),
        status: result.enquiry.status,
        submittedAt: result.enquiry.createdAt,
      },
    });
  } catch (error) {
    console.error('Save contact enquiry error:', error.message);
    return res.status(500).json({ message: 'Unable to save your message. Please try again or contact Dawa directly.' });
  }
});

module.exports = router;
