export const toCode = (s: unknown): string =>
  String(s ?? "")
    .trim()
    .toUpperCase();

export const toLayoutKey = (s: unknown): string => toCode(s).substring(0, 11);

export function toIntOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function computeStandardQty(
  qtyActual: unknown,
  coefficient: unknown,
): number | null {
  const q = Number(qtyActual ?? 0);
  const c = Number(coefficient);
  if (!Number.isFinite(q) || !Number.isFinite(c)) return null;
  return Math.round(q * c);
}

export function computeLayoutQtyRounded(
  qtyActual: unknown,
  layoutRatio: unknown,
): { value: number | null; reason: string | null } {
  const q = Number(qtyActual ?? 0);
  if (!Number.isFinite(q)) {
    return { value: null, reason: "SL thực tế không hợp lệ" };
  }
  if (layoutRatio === null || layoutRatio === undefined) {
    return { value: null, reason: "Thiếu hệ số layout" };
  }
  const ratio = Number(layoutRatio);
  if (!Number.isFinite(ratio)) {
    return { value: null, reason: "Hệ số layout không hợp lệ" };
  }
  const product = ratio * q;
  const rounded =
    product > 0 ? Math.max(1, Math.round(product)) : Math.round(product);
  return { value: rounded, reason: null };
}
