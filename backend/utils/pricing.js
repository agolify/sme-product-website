const LEGACY_PRICE_PATTERN = /^(?:(?:KES|KSh)\s*)?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/i;

function parseLegacyPrice(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const text = String(value).trim();
  if (!text || !LEGACY_PRICE_PATTERN.test(text)) return null;
  const amount = Number(text.replace(/^(?:KES|KSh)\s*/i, '').replace(/,/g, ''));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function normalizePriceAmount(value) {
  if (value === null || value === undefined || value === '') return null;
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

module.exports = { LEGACY_PRICE_PATTERN, parseLegacyPrice, normalizePriceAmount };
