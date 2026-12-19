export type PriceCurrency = "USD" | "AZN";
export const defaultImportRate = 1.7;
export const defaultFreight = 170;

export function parseAmount(raw: string) {
  const text = raw.trim().replace(",", ".");
  const value = Number(text);
  return /^(?:\d+\.?\d{0,6}|\.\d{1,6})$/.test(text) && value < 1e9 ? value : NaN;
}

export function parseQuantity(raw: string) {
  return /^\d+$/.test(raw.trim()) && Number(raw) >= 1 && Number(raw) <= 99999999 ? Number(raw) : NaN;
}

export function convertUnitPrice(price: number, from: PriceCurrency, rate: number) {
  return from === "USD" ? price * rate : price / rate;
}

// Prices and exchange rates can each have six decimal places. Round only at the
// final qəpik, including when dividing the unrounded order total by quantity.
export function calculateImportCost(price: number, currency: PriceCurrency, quantity: number, shipping: number, rate: number) {
  if (![price, shipping, rate].every(n => Number.isFinite(n) && n >= 0 && n < 1e9)
    || rate === 0 || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99999999) return null;

  const scale = BigInt(1_000_000);
  const scaled = (n: number) => BigInt(Math.round(n * Number(scale)));
  const denominator = scale * scale * BigInt(5);
  const usd = (amount: number) => scaled(amount) * scaled(rate) * BigInt(5);
  const products = (currency === "USD" ? usd(price) : scaled(price) * scale * BigInt(5)) * BigInt(quantity);
  const freight = usd(shipping);
  const customs = (products + freight) * BigInt(2) / BigInt(5);
  const declaration = usd(100);
  const exportFee = usd(100);
  const documents = usd(20);
  const clearance = BigInt(100) * denominator;
  const fixed = declaration + exportFee + documents + clearance;
  const total = products + freight + customs + fixed;
  if (total >= BigInt(1e13) * denominator) return null;
  const rounded = (amount: bigint, divisor = denominator) =>
    Number((amount * BigInt(100) + divisor / BigInt(2)) / divisor) / 100;
  return {
    products: rounded(products), freight: rounded(freight), customs: rounded(customs),
    declaration: rounded(declaration), exportFee: rounded(exportFee),
    documents: rounded(documents), clearance: rounded(clearance), fixed: rounded(fixed),
    total: rounded(total), unit: rounded(total, denominator * BigInt(quantity)),
  };
}
