import assert from 'node:assert/strict';
import test from 'node:test';
import { applyDiscount } from './pricing.mjs';

test('applyDiscount reduces cents accurately', () => {
  assert.equal(applyDiscount(1000, 20), 800);
  assert.equal(applyDiscount(1000, 0), 1000);
});

test('applyDiscount rejects out-of-range percentages', () => {
  assert.throws(() => applyDiscount(1000, -5), RangeError);
  assert.throws(() => applyDiscount(1000, 120), RangeError);
});
