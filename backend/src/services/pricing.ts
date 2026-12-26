export function calculateLaundryTotal(
  weightKg: number,
  minQuantity: number,
  unitPrice: number,
  shippingFee: number
): number {
  const billableQty = Math.max(weightKg, minQuantity);
  return Math.round(billableQty * unitPrice) + shippingFee;
}

export function generateOrderCode(): string {
  const rand = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString().slice(-3);
  return `LG-${rand}${ts}`;
}
