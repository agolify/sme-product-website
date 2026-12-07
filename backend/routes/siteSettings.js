const express = require('express');
const SiteSettings = require('../models/SiteSettings');
const Category = require('../models/Category');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();
const MANAGER_ROLES = ['admin', 'merchant'];
const isAllowedImageRef = (value) => typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') || /^https:\/\//i.test(String(value || ''));
const isCategoryStripImage = (value) => /(?:^|\/)hero-strip[123]\.jfif(?:$|[?#])/i.test(String(value || ''));
const defaultSlides = [
  { image: '/hero/hero1.jfif', eyebrow: 'Coffee equipment', title: 'Commercial Coffee Machines', description: 'Brew more. Serve better.', action: 'Browse coffee equipment', href: '/products', enabled: true, sortOrder: 0 },
  { image: '/hero/hero2.jfif', eyebrow: 'Commercial equipment', title: 'Commercial Kitchen & Refrigeration Equipment', description: 'Keep your business running smoothly.', action: 'Browse kitchen equipment', href: '/products', enabled: true, sortOrder: 1 },
  { image: '/hero/hero3.jfif', eyebrow: 'Refurbished equipment', title: 'Refurbished Equipment', description: 'Smarter investment for your business.', action: 'Browse refurbished products', href: '/products?condition=Refurbished', enabled: true, sortOrder: 2 },
];

router.get('/homepage', async (_req, res) => {
  try {
    const settings = await SiteSettings.findOne({ key: 'homepage' }).lean();
    res.json(settings || { key: 'homepage', heroSlides: defaultSlides, featuredCategorySlugs: [] });
  } catch (error) {
    console.error('Get homepage settings error:', error);
    res.status(500).json({ message: 'Error fetching homepage settings' });
  }
});

router.put('/homepage', auth, requireRole(MANAGER_ROLES), async (req, res) => {
  try {
    const slides = Array.isArray(req.body.heroSlides) ? req.body.heroSlides.slice(0, 5) : null;
    if (!slides || !slides.length || !slides.some((slide) => slide.enabled !== false) || slides.some((slide) => !slide.image || !slide.title || !isAllowedImageRef(String(slide.image)) || isCategoryStripImage(slide.image))) {
      return res.status(400).json({ message: 'Keep at least one enabled slide and add a valid homepage hero image and title to every slide. Category strip artwork is reserved for category pages.' });
    }
    const cleanSlides = slides.map((slide, index) => {
      const href = String(slide.href || '/products').trim();
      if (!href.startsWith('/') || href.startsWith('//')) throw new Error('Homepage slide links must stay on the Dawa website.');
      return {
        image: String(slide.image).trim().slice(0, 500),
        eyebrow: String(slide.eyebrow || '').trim().slice(0, 80),
        title: String(slide.title).trim().slice(0, 140),
        description: String(slide.description || '').trim().slice(0, 260),
        action: String(slide.action || 'Browse products').trim().slice(0, 60),
        href: href.slice(0, 300),
        enabled: slide.enabled !== false,
        sortOrder: Number.isFinite(Number(slide.sortOrder)) ? Number(slide.sortOrder) : index,
      };
    });
    const requestedSlugs = Array.isArray(req.body.featuredCategorySlugs) ? [...new Set(req.body.featuredCategorySlugs.map((value) => String(value).trim()).filter(Boolean))].slice(0, 12) : [];
    const featuredCategories = await Category.find({ slug: { $in: requestedSlugs }, parent: null, isActive: true }).select('slug').lean();
    const featuredCategorySlugs = featuredCategories.map((category) => category.slug);
    const settings = await SiteSettings.findOneAndUpdate(
      { key: 'homepage' },
      { $set: { heroSlides: cleanSlides, featuredCategorySlugs } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    return res.json({ message: 'Homepage settings saved.', settings });
  } catch (error) {
    if (error.message.includes('links must stay')) return res.status(400).json({ message: error.message });
    console.error('Save homepage settings error:', error);
    return res.status(500).json({ message: 'Error saving homepage settings' });
  }
});

module.exports = router;
