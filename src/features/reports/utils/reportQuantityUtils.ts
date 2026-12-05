export function toNumber(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;
  const normalized = String(value).replace(/,/g, "").trim();
  if (!normalized) return 0;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

export function hasNumericValue(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  const normalized = String(value).replace(/,/g, "").trim();
  if (!normalized) return false;
  return Number.isFinite(Number(normalized));
}

export function getActualQty(row: Record<string, unknown> | null | undefined): number {
  if (!row) return 0;
  if (hasNumericValue(row.qty_actual_converted)) {
    return toNumber(row.qty_actual_converted);
  }
  const fallbacks = ["qty_actual", "actual"];
  for (const key of fallbacks) {
    if (hasNumericValue(row[key])) {
      return toNumber(row[key]);
    }
  }
  return 0;
}

export function getErrorQty(row: Record<string, unknown> | null | undefined): number {
  if (!row) return 0;
  if (hasNumericValue(row.error_qty_converted)) {
    return toNumber(row.error_qty_converted);
  }
  const fallbacks = [
    "error_qty",
    "defect_qty",
    "qty_error",
    "scrap_qty",
    "cancel_qty",
    "canceled_qty",
  ];
  for (const key of fallbacks) {
    if (hasNumericValue(row[key])) {
      return toNumber(row[key]);
    }
  }
  return 0;
}

export function formatQty(value: unknown, maximumFractionDigits = 2): string {
  return toNumber(value).toLocaleString("vi-VN", {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
}

export function uniqueBy<T>(
  items: T[],
  keySelector: (item: T) => string,
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = keySelector(item);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out;
}

export function allocateQuantity<T>(
  total: number,
  items: T[],
): Array<{ item: T; qty: number }> {
  const qty = Number(total);
  if (!Number.isFinite(qty) || qty <= 0 || items.length === 0) {
    return [];
  }
  const share = qty / items.length;
  return items.map((item, idx) => ({
    item,
    qty:
      idx === items.length - 1
        ? qty - share * (items.length - 1)
        : share,
  }));
}
