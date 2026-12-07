const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLegacyPrice, normalizePriceAmount } = require('../utils/pricing');
const { validatePublicEnquiry } = require('../services/enquiryService');

test('legacy prices normalize only unambiguous KES amounts', () => {
  assert.equal(parseLegacyPrice('KES 12,500'), 12500);
  assert.equal(parseLegacyPrice('KSh 1,250.50'), 1250.5);
  assert.equal(parseLegacyPrice('1500'), 1500);
  assert.equal(parseLegacyPrice('From KES 12,500'), null);
  assert.equal(parseLegacyPrice('USD 1,500'), null);
  assert.equal(parseLegacyPrice('KES 1,2,500'), null);
});

test('explicit numeric KES amounts accept positive numbers only', () => {
  assert.equal(normalizePriceAmount(2400), 2400);
  assert.equal(normalizePriceAmount('1250.5'), 1250.5);
  assert.equal(normalizePriceAmount(0), null);
  assert.equal(normalizePriceAmount('not a price'), null);
});

test('contact inquiry requires one valid way to reach the customer', () => {
  const withEmail = validatePublicEnquiry({
    name: '  Sam Buyer ',
    email: ' SAM@example.com ',
    subject: 'Coffee machine',
    message: 'Please share availability.',
    source: 'contact',
  });
  assert.equal(withEmail.error, undefined);
  assert.equal(withEmail.value.name, 'Sam Buyer');
  assert.equal(withEmail.value.email, 'sam@example.com');
  assert.equal(withEmail.value.source, 'contact');
  assert.equal(withEmail.value.idempotencyKey, undefined);

  const withPhone = validatePublicEnquiry({
    name: 'Sam Buyer',
    phone: '+254700000000',
    message: 'Please call me.',
    source: 'contact',
  });
  assert.equal(withPhone.error, undefined);
  assert.equal(withPhone.value.phone, '+254700000000');

  const keyed = validatePublicEnquiry({
    name: 'Sam Buyer',
    phone: '+254700000000',
    message: 'Please call me.',
    idempotencyKey: '  retry-token  ',
  });
  assert.equal(keyed.value.idempotencyKey, 'retry-token');

  assert.match(validatePublicEnquiry({ name: 'Sam', message: 'Hello' }).error, /email address or phone number/);
  assert.match(validatePublicEnquiry({ name: 'Sam', email: 'invalid', message: 'Hello' }).error, /valid email/);
});

test('cart inquiry requires valid product identifiers and bounded quantities', () => {
  const valid = validatePublicEnquiry({
    name: 'Sam Buyer',
    phone: '+254700000000',
    source: 'cart',
    items: [{ productId: '69dfbe223c4eb5cc4222669a', quantity: 2 }],
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.value.items[0].quantity, 2);

  assert.match(validatePublicEnquiry({ name: 'Sam', phone: '0700000000', source: 'cart', items: [] }).error, /at least one product/);
  assert.match(validatePublicEnquiry({ name: 'Sam', phone: '0700000000', source: 'cart', items: [{ productId: 'invalid', quantity: 1 }] }).error, /items are invalid/);
  assert.match(validatePublicEnquiry({ name: 'Sam', phone: '0700000000', source: 'cart', items: [{ productId: '69dfbe223c4eb5cc4222669a', quantity: 100 }] }).error, /items are invalid/);
});
