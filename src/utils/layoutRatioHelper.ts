import type { LayoutCoefficient } from "@/types/models";

export function buildCoeffMap(
  list: LayoutCoefficient[] = [],
): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of list) {
    const code = String(r?.item_code ?? "").trim();
    if (!code) continue;
    const ratio = Number(r?.layout_ratio);
    if (r?.layout_ratio != null && Number.isFinite(ratio)) {
      map.set(code, ratio);
    }
  }
  return map;
}

export function getBasePrefixByHyphens(code: string): string {
  const parts = String(code ?? "")
    .trim()
    .split("-");
  if (parts.length < 2) return "";
  return `${parts.slice(0, 2).join("-")}-`;
}

export function parseByPos10_11(itemCode: string) {
  const s = String(itemCode ?? "").trim();
  const basePrefix = getBasePrefixByHyphens(s);
  const c10 = s.charAt(9);
  const c11 = s.charAt(10);
  const keyStr = `${c10}${c11}`;

  if (/[BLSX]/i.test(c10) && /\d/.test(c11)) {
    return {
      basePrefix,
      type: c10.toUpperCase(),
      n: parseInt(c11, 10),
      keyStr,
      raw: s,
    };
  }

  return {
    basePrefix,
    type: "0",
    n: 1,
    keyStr,
    raw: s,
  };
}

export function findAvailableZeroCodes(
  basePrefix: string,
  coeffMap: Map<string, number>,
): string[] {
  if (!basePrefix) return [];
  const matches: Array<{ code: string; num: number }> = [];
  for (const code of coeffMap.keys()) {
    if (!code.startsWith(basePrefix)) continue;
    const suffix = code.slice(basePrefix.length);
    if (/^\d{2}$/.test(suffix)) {
      matches.push({ code, num: parseInt(suffix, 10) });
    }
  }
  matches.sort((a, b) => a.num - b.num);
  return matches.map((m) => m.code);
}

export function selectByRule(
  type: string,
  n: number,
  available: string[],
): { ok: boolean; list: string[]; warn: string | null } {
  if (type === "B" || type === "L") {
    if (n < 2 || n > 5) {
      return {
        ok: false,
        list: [],
        warn: `Loại ${type} yêu cầu số từ 2 đến 5 (nhận ${n}).`,
      };
    }
  } else if (n < 1 || n > 6) {
    return {
      ok: false,
      list: [],
      warn: `Loại ${type} yêu cầu số từ 1 đến 6 (nhận ${n}).`,
    };
  }

  const byNum = new Map<number, string>();
  for (const code of available) {
    const num = parseInt(code.slice(-2), 10);
    if (!Number.isNaN(num)) byNum.set(num, code);
  }

  if (type === "L" || type === "X" || type === "S") {
    const selected: string[] = [];
    for (let i = 1; i <= n; i++) {
      const hit = byNum.get(i);
      if (!hit) {
        return {
          ok: false,
          list: [],
          warn: `Thiếu mã con số ${String(i).padStart(2, "0")}.`,
        };
      }
      selected.push(hit);
    }
    return { ok: true, list: selected, warn: null };
  }

  if (type === "B") {
    if (byNum.size === 0) {
      return { ok: false, list: [], warn: "Không có mã con nào khả dụng." };
    }
    const maxNum = Math.max(...byNum.keys());
    const selected: string[] = [];
    for (let i = 0; i < n; i++) {
      const target = maxNum - i;
      const hit = byNum.get(target);
      if (!hit) {
        return {
          ok: false,
          list: [],
          warn: `Thiếu mã con số ${String(target).padStart(2, "0")} cho quy tắc B.`,
        };
      }
      selected.push(hit);
    }
    return { ok: true, list: selected, warn: null };
  }

  return { ok: false, list: [], warn: "Loại quy tắc không hỗ trợ." };
}

export function computeLayoutQtyVerboseByPos(
  itemCode: string,
  qtyActual: number,
  coeffMap: Map<string, number>,
): { total: number | null; used: string[]; warn: string | null } {
  const qty = Number(qtyActual);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { total: 0, used: [], warn: null };
  }

  const parsed = parseByPos10_11(itemCode);
  if (parsed.type === "0" && /^\d{2}$/.test(parsed.keyStr)) {
    const full = `${parsed.basePrefix}${parsed.keyStr}`;
    const ratio = coeffMap.get(full);
    if (ratio == null || !Number.isFinite(Number(ratio))) {
      return {
        total: null,
        used: [],
        warn: `Không tìm thấy hệ số layout cho ${full}`,
      };
    }
    return { total: qty * Number(ratio), used: [full], warn: null };
  }

  if (parsed.type === "S") {
    const directS = `${parsed.basePrefix}S${parsed.n}`;
    const ratioS = coeffMap.get(directS);
    if (ratioS != null && Number.isFinite(Number(ratioS))) {
      return { total: qty * Number(ratioS), used: [directS], warn: null };
    }
  }

  const available = findAvailableZeroCodes(parsed.basePrefix, coeffMap);
  const sel = selectByRule(parsed.type, parsed.n, available);
  if (!sel.ok) {
    return { total: null, used: [], warn: sel.warn };
  }

  let sum = 0;
  for (const code of sel.list) {
    const ratio = coeffMap.get(code);
    if (ratio == null || !Number.isFinite(Number(ratio))) {
      return {
        total: null,
        used: [],
        warn: `Thiếu hệ số cho ${code}`,
      };
    }
    sum += qty * Number(ratio);
  }

  return { total: sum, used: sel.list, warn: null };
}
