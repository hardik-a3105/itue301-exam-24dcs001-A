// Charge rule: ₹50 + ₹20 × kg, ×1.5 for express, rounded to the nearest rupee.
export const BASE_FEE = 50;
export const PER_KG = 20;
export const EXPRESS_MULTIPLIER = 1.5;

export function calcCharge(weightKg, serviceType) {
  const subtotal = BASE_FEE + PER_KG * weightKg;
  return Math.round(serviceType === 'express' ? subtotal * EXPRESS_MULTIPLIER : subtotal);
}
