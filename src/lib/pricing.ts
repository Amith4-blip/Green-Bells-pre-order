export const DELIVERY_FEE_INR = 39;
export const FREE_DELIVERY_THRESHOLD_INR = 499;

export interface PricedLineInput {
  unitPriceInr: number;
  quantity: number;
  taxRatePct: number;
}

export interface OrderPricingBreakdown {
  subtotalInr: number;
  deliveryFeeInr: number;
  taxInr: number;
  totalInr: number;
  freeDeliveryShortfallInr: number;
}

export function calculateOrderPricing(lines: PricedLineInput[]): OrderPricingBreakdown {
  if (lines.length === 0) {
    return {
      subtotalInr: 0,
      deliveryFeeInr: 0,
      taxInr: 0,
      totalInr: 0,
      freeDeliveryShortfallInr: FREE_DELIVERY_THRESHOLD_INR,
    };
  }

  let subtotalInr = 0;
  let rawTaxInr = 0;

  for (const line of lines) {
    const qty = Math.max(0, Math.floor(line.quantity));
    const unit = Math.max(0, Math.round(line.unitPriceInr));
    const lineTotal = qty * unit;
    subtotalInr += lineTotal;
    rawTaxInr += (lineTotal * Math.max(0, line.taxRatePct)) / 100;
  }

  const deliveryFeeInr =
    subtotalInr >= FREE_DELIVERY_THRESHOLD_INR || subtotalInr === 0 ? 0 : DELIVERY_FEE_INR;
  const taxInr = Math.round(rawTaxInr);
  const totalInr = subtotalInr + deliveryFeeInr + taxInr;
  const freeDeliveryShortfallInr = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - subtotalInr);

  return {
    subtotalInr,
    deliveryFeeInr,
    taxInr,
    totalInr,
    freeDeliveryShortfallInr,
  };
}

export function generateOrderNumber(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `GB-${y}${m}${d}-${rand}`;
}
