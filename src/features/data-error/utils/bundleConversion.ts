export const BUNDLE_PIECE_COUNT_MAP: Record<string, number> = {
  S1: 1,
  B1: 1,
  L1: 1,
  S2: 2,
  L2: 2,
  B2: 2,
  S3: 3,
  L3: 3,
  B3: 3,
  S4: 4,
  L4: 4,
  B4: 4,
  S5: 5,
  L5: 5,
  B5: 5,
  S6: 6,
  X1: 2,
  X2: 2,
  X3: 2,
  X4: 3,
  X5: 3,
  X6: 4,
};

export function extractBundleCode(itemCode?: string | null): string | null {
  if (!itemCode) return null;
  const parts = String(itemCode)
    .split("-")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 4) return parts[parts.length - 2].toUpperCase();
  if (parts.length === 3) return parts[2].toUpperCase();
  return null;
}

export function calculateErrorQtyConverted(
  errorQty: unknown,
  itemCode?: string | null,
): number {
  const actual = Number(errorQty ?? 0);
  if (!Number.isFinite(actual) || actual < 0) return 0;
  const bundleCode = extractBundleCode(itemCode);
  const pieceCount = bundleCode
    ? (BUNDLE_PIECE_COUNT_MAP[bundleCode] ?? 1)
    : 1;
  return Math.round(actual * pieceCount * 10000) / 10000;
}

export function cleanTextKey(v: unknown): string {
  return String(v ?? "")
    .replace(/\u00A0/g, " ")
    .replace(/\u200B/g, "")
    .trim();
}
