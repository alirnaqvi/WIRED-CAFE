export type Kind = "coffee" | "food";
export type DiscountMode = "percent" | "fixed";

export type DiscountSpec = {
  mode: DiscountMode;
  percentBp: number | null;
  amountPaisa: number | null;
} | null;

export type CartInputLine = {
  menuItemId: string;
  name: string;
  categoryName: string;
  kind: Kind;
  vendorName: string;
  vendorBp: number;
  ownerBp: number;
  unitPricePaisa: number;
  purchaseUnitPaisa?: number;
  qty: number;
  lineKey?: string;
  serveLabel?: string | null;
  sizeOz?: 8 | 12 | null;
  temperature?: "hot" | "iced" | null;
};

export type PricedLine = CartInputLine & {
  lineSubtotalPaisa: number;
  discountPaisa: number;
  lineNetPaisa: number;
  vendorSharePaisa: number;
  ownerSharePaisa: number;
};

export function asInt(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  return 0;
}

export function formatPkr(paisa: number): string {
  const sign = paisa < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(paisa));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const grouped = rupees.toLocaleString("en-PK");
  if (rem === 0) return `${sign}Rs ${grouped}`;
  return `${sign}Rs ${grouped}.${rem.toString().padStart(2, "0")}`;
}

export function formatBp(bp: number): string {
  const whole = Math.trunc(bp / 100);
  const frac = Math.abs(bp % 100);
  if (frac === 0) return `${whole}%`;
  return `${whole}.${frac.toString().padStart(2, "0").replace(/0$/, "")}%`;
}

export function ticketNo(number: number): string {
  return `W-${String(number).padStart(2, "0")}`;
}

export function previewTender(input: string): number | null {
  const cleaned = input.replace(/,/g, "").replace(/^rs\s*/i, "").trim().replace(/\.$/, "");
  if (!cleaned) return null;
  try {
    return parseRupees(cleaned);
  } catch {
    return null;
  }
}

export function parseRupees(input: unknown): number {
  const raw = typeof input === "number" ? String(input) : typeof input === "string" ? input : "";
  const cleaned = raw.replace(/,/g, "").replace(/^rs\s*/i, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("Enter an amount like 650 or 650.50.");
  }
  const [whole, frac = ""] = cleaned.split(".");
  const paisa = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (!Number.isSafeInteger(paisa) || paisa > 100_000_000) {
    throw new Error("That amount is too large.");
  }
  return paisa;
}

export function parsePercentToBp(input: unknown): number {
  const raw = typeof input === "number" ? String(input) : typeof input === "string" ? input : "";
  const cleaned = raw.trim().replace(/%$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    throw new Error("Enter a percentage like 70 or 62.5.");
  }
  const [whole, frac = ""] = cleaned.split(".");
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (bp < 0 || bp > 10000) throw new Error("Percentages sit between 0 and 100.");
  return bp;
}

export function allocateAmount(weights: number[], amount: number): number[] {
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (amount <= 0 || sum <= 0) return weights.map(() => 0);
  const total = Math.min(Math.trunc(amount), sum);
  const exact = weights.map((weight) => (weight * total) / sum);
  const floors = exact.map((value) => Math.floor(value));
  let left = total - floors.reduce((running, value) => running + value, 0);
  const order = exact
    .map((value, index) => ({ index, frac: value - Math.floor(value) }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);
  let guard = 0;
  while (left > 0 && guard < 100000) {
    guard += 1;
    let gave = false;
    for (const entry of order) {
      if (left <= 0) break;
      if (floors[entry.index] < weights[entry.index]) {
        floors[entry.index] += 1;
        left -= 1;
        gave = true;
      }
    }
    if (!gave) break;
  }
  return floors;
}

export function discountTarget(
  subtotal: number,
  discount: DiscountSpec,
): number {
  if (!discount || subtotal <= 0) return 0;
  if (discount.mode === "percent") {
    const bp = discount.percentBp ?? 0;
    if (bp <= 0) return 0;
    if (bp > 10000) throw new Error("A discount cannot be more than 100%.");
    return Math.round((subtotal * bp) / 10000);
  }
  return Math.min(Math.max(discount.amountPaisa ?? 0, 0), subtotal);
}

export function dealBp(purchasePaisa: number, salePaisa: number, fallbackBp: number) {
  if (purchasePaisa <= 0 || salePaisa <= 0) return fallbackBp;
  const bp = Math.round((purchasePaisa * 10000) / salePaisa);
  if (bp < 0) return 0;
  if (bp > 10000) return 10000;
  return bp;
}

export function splitShares(netPaisa: number, vendorBp: number) {
  const vendor = Math.round((netPaisa * vendorBp) / 10000);
  return { vendor, owner: netPaisa - vendor };
}

export function shareLine(
  netPaisa: number,
  grossPaisa: number,
  purchasePaisa: number,
  fallbackBp: number,
) {
  if (purchasePaisa > 0 && grossPaisa > 0) {
    if (netPaisa === 0) return { vendor: purchasePaisa, owner: -purchasePaisa };
    const vendor = Math.min(netPaisa, Math.max(0, Math.round((netPaisa * purchasePaisa) / grossPaisa)));
    return { vendor, owner: netPaisa - vendor };
  }
  return splitShares(netPaisa, fallbackBp);
}

export function priceCart(
  lines: CartInputLine[],
  coffee: DiscountSpec,
  food: DiscountSpec,
): {
  lines: PricedLine[];
  subtotalPaisa: number;
  coffeeDiscountPaisa: number;
  foodDiscountPaisa: number;
  totalPaisa: number;
} {
  const coffeeIndexes = lines.flatMap((line, index) => (line.kind === "coffee" ? [index] : []));
  const foodIndexes = lines.flatMap((line, index) => (line.kind === "food" ? [index] : []));
  const subtotals = lines.map((line) => line.unitPricePaisa * line.qty);
  const coffeeParts = allocateAmount(
    coffeeIndexes.map((index) => subtotals[index]),
    discountTarget(
      coffeeIndexes.reduce((sum, index) => sum + subtotals[index], 0),
      coffee,
    ),
  );
  const foodParts = allocateAmount(
    foodIndexes.map((index) => subtotals[index]),
    discountTarget(
      foodIndexes.reduce((sum, index) => sum + subtotals[index], 0),
      food,
    ),
  );
  const discountByIndex = new Map<number, number>();
  coffeeIndexes.forEach((index, part) => discountByIndex.set(index, coffeeParts[part] ?? 0));
  foodIndexes.forEach((index, part) => discountByIndex.set(index, foodParts[part] ?? 0));

  const priced = lines.map((line, index) => {
    const lineSubtotalPaisa = subtotals[index];
    const discountPaisa = discountByIndex.get(index) ?? 0;
    const lineNetPaisa = lineSubtotalPaisa - discountPaisa;
    const purchasePaisa = (line.purchaseUnitPaisa ?? 0) * line.qty;
    const shares = shareLine(lineNetPaisa, lineSubtotalPaisa, purchasePaisa, line.vendorBp);
    const vendorBp =
      purchasePaisa > 0 && lineNetPaisa > 0
        ? Math.min(10000, Math.max(0, Math.round((shares.vendor * 10000) / lineNetPaisa)))
        : lineNetPaisa === 0 && shares.vendor > 0
          ? 10000
          : line.vendorBp;
    return {
      ...line,
      vendorBp,
      ownerBp: 10000 - vendorBp,
      lineSubtotalPaisa,
      discountPaisa,
      lineNetPaisa,
      vendorSharePaisa: shares.vendor,
      ownerSharePaisa: shares.owner,
    };
  });

  const subtotalPaisa = priced.reduce((sum, line) => sum + line.lineSubtotalPaisa, 0);
  const coffeeDiscountPaisa = priced
    .filter((line) => line.kind === "coffee")
    .reduce((sum, line) => sum + line.discountPaisa, 0);
  const foodDiscountPaisa = priced
    .filter((line) => line.kind === "food")
    .reduce((sum, line) => sum + line.discountPaisa, 0);
  return {
    lines: priced,
    subtotalPaisa,
    coffeeDiscountPaisa,
    foodDiscountPaisa,
    totalPaisa: subtotalPaisa - coffeeDiscountPaisa - foodDiscountPaisa,
  };
}
