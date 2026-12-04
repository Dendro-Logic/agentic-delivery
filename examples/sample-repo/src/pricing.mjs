export function applyDiscount(amountCents, percentOff) {
  if (percentOff < 0 || percentOff > 100) {
    throw new RangeError('percentOff must be between 0 and 100');
  }
  return Math.round((amountCents * (100 - percentOff)) / 100);
}
