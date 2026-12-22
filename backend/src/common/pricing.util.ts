export interface PricedInputLine {
  unitMrpPaise: number;
  offerPercent: number;
  quantity: number;
}

export interface PricedLine {
  unitMrpPaise: number;
  offerPercent: number;
  unitPricePaise: number;
  quantity: number;
  lineMrpPaise: number;
  lineTotalPaise: number;
  lineDiscountPaise: number;
}

export interface PricingSummary {
  lines: PricedLine[];
  subtotalPaise: number;
  discountPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
}

export function calculateDiscountedUnitPricePaise(
  unitMrpPaise: number,
  offerPercent: number,
): number {
  if (!Number.isInteger(unitMrpPaise) || unitMrpPaise < 0) {
    throw new Error("unitMrpPaise must be a non-negative integer");
  }
  const pct = Math.max(0, Math.min(100, Number(offerPercent) || 0));
  const discountPaise = Math.round((unitMrpPaise * pct) / 100);
  return Math.max(0, unitMrpPaise - discountPaise);
}

export function calculateOrderPricing(
  items: PricedInputLine[],
  options: { freeDeliveryThresholdPaise: number; deliveryFeePaise: number },
): PricingSummary {
  let subtotalPaise = 0;
  let afterDiscountPaise = 0;

  const lines: PricedLine[] = items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error("quantity must be a positive integer");
    }
    const unitPricePaise = calculateDiscountedUnitPricePaise(
      item.unitMrpPaise,
      item.offerPercent,
    );
    const lineMrpPaise = item.unitMrpPaise * item.quantity;
    const lineTotalPaise = unitPricePaise * item.quantity;
    const lineDiscountPaise = lineMrpPaise - lineTotalPaise;

    subtotalPaise += lineMrpPaise;
    afterDiscountPaise += lineTotalPaise;

    return {
      unitMrpPaise: item.unitMrpPaise,
      offerPercent: Number(item.offerPercent) || 0,
      unitPricePaise,
      quantity: item.quantity,
      lineMrpPaise,
      lineTotalPaise,
      lineDiscountPaise,
    };
  });

  const discountPaise = subtotalPaise - afterDiscountPaise;
  const deliveryFeePaise =
    afterDiscountPaise === 0 || afterDiscountPaise >= options.freeDeliveryThresholdPaise
      ? 0
      : options.deliveryFeePaise;

  return {
    lines,
    subtotalPaise,
    discountPaise,
    deliveryFeePaise,
    totalPaise: afterDiscountPaise + deliveryFeePaise,
  };
}
