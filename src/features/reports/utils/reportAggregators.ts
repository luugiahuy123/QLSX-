import dayjs from "dayjs";
import type { DataErrorRecord, ProductivityEntry, Stage, Team, Workshop } from "@/types/models";
import {
  computeLayoutQtyRounded,
  computeStandardQty,
  toCode,
  toLayoutKey,
} from "@/features/productivity/utils/productivityCalc";
import {
  allocateQuantity,
  getActualQty,
  getErrorQty,
  uniqueBy,
} from "./reportQuantityUtils";

// ===================== BÁO CÁO NĂNG SUẤT =====================

export interface ProductivityReportRow {
  key: string;
  workshop_id: string;
  workshop_name: string;
  team_id: string;
  team_name: string;
  item_code: string;
  total_qty_actual: number;
  slsp_nang_suat: number | null;
  slsp_nang_suat_note: string | null;
  slsp_layout: number | null;
  slsp_layout_note: string | null;
}

export interface TeamTotalsRow {
  key: string;
  workshop_id: string;
  workshop_name: string;
  team_id: string;
  team_name: string;
  total_qty_actual: number;
  total_slsp_nang_suat: number;
  total_slsp_layout: number;
  item_count: number;
  missing_nang_suat_count: number;
  missing_layout_count: number;
}

export interface TeamDailySummaryRow {
  key: string;
  workshop_id: string;
  workshop_name: string;
  team_id: string;
  team_name: string;
  team_label: string;
  data_days: number;
  ns_chuan_ngay: number | null;
  ns_chuan_khoang: number | null;
  tong_slsp_nang_suat: number;
  ratio_pct: number | null;
}

export interface TeamLayoutSummaryRow {
  key: string;
  workshop_id: string;
  workshop_name: string;
  team_id: string;
  team_name: string;
  team_label: string;
  data_days: number;
  ns_chuan_layout: number | null;
  ns_chuan_khoang: number | null;
  tong_slsp_layout: number;
  ratio_pct: number | null;
}

export function toFiniteNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function buildDataDaysMap(
  entries: ProductivityEntry[],
): Map<string, number> {
  const datesByWtt = new Map<string, Set<string>>();
  for (const e of entries) {
    const wid = String(e.workshop_id ?? "");
    const tid = String(e.team_id ?? "");
    const rawDate =
      e.work_date ??
      e.working_date ??
      e.entry_date ??
      e.production_date ??
      e.report_date ??
      e.date ??
      e.created_at;
    if (!rawDate) continue;
    const d = dayjs(String(rawDate));
    if (!d.isValid()) continue;
    const ymd = d.format("YYYY-MM-DD");
    const key = `${wid}::${tid}`;
    if (!datesByWtt.has(key)) datesByWtt.set(key, new Set());
    datesByWtt.get(key)!.add(ymd);
  }
  const out = new Map<string, number>();
  for (const [k, set] of datesByWtt.entries()) {
    out.set(k, set.size);
  }
  return out;
}

export function groupProductivityByWTT(
  entries: ProductivityEntry[],
  workshops: Workshop[],
  teams: Team[],
  stdCoeffMap: Map<string, number>,
  layoutRatioMap: Map<string, number>,
): ProductivityReportRow[] {
  const wsMap = new Map(workshops.map((w) => [String(w.id), w.name]));
  const tmMap = new Map(teams.map((t) => [String(t.id), t.name]));

  interface Acc {
    workshop_id: string;
    workshop_name: string;
    team_id: string;
    team_name: string;
    item_code: string;
    total_qty_actual: number;
    slsp_nang_suat: number;
    _std_any: boolean;
    slsp_layout: number;
    _layout_any: boolean;
  }

  const accMap = new Map<string, Acc>();

  for (const e of entries) {
    if (!e.item_code) continue;
    const wid = String(e.workshop_id ?? "");
    const tid = String(e.team_id ?? "");
    const key = `${wid}::${tid}::${e.item_code}`;

    if (!accMap.has(key)) {
      accMap.set(key, {
        workshop_id: wid,
        workshop_name: e.workshop?.name || wsMap.get(wid) || `Xưởng #${wid}`,
        team_id: tid,
        team_name: e.team?.name || tmMap.get(tid) || `Tổ #${tid}`,
        item_code: e.item_code,
        total_qty_actual: 0,
        slsp_nang_suat: 0,
        _std_any: false,
        slsp_layout: 0,
        _layout_any: false,
      });
    }

    const row = accMap.get(key)!;
    const actualSetQty = toFiniteNumber(e.qty_actual) ?? 0;
    row.total_qty_actual += actualSetQty;

    const stdCoeff = stdCoeffMap.get(toCode(e.item_code));
    const stdQty = computeStandardQty(actualSetQty, stdCoeff);
    if (stdQty !== null) {
      row.slsp_nang_suat += stdQty;
      row._std_any = true;
    }

    const layoutRatio = layoutRatioMap.get(toLayoutKey(e.item_code));
    const layoutRes = computeLayoutQtyRounded(actualSetQty, layoutRatio);
    if (layoutRes.value !== null) {
      row.slsp_layout += layoutRes.value;
      row._layout_any = true;
    }
  }

  return Array.from(accMap.entries()).map(([key, r]) => ({
    key,
    workshop_id: r.workshop_id,
    workshop_name: r.workshop_name,
    team_id: r.team_id,
    team_name: r.team_name,
    item_code: r.item_code,
    total_qty_actual: r.total_qty_actual,
    slsp_nang_suat: r._std_any ? r.slsp_nang_suat : null,
    slsp_nang_suat_note: r._std_any
      ? null
      : "Không tìm thấy hệ số chuẩn cho mã hàng",
    slsp_layout: r._layout_any ? r.slsp_layout : null,
    slsp_layout_note: r._layout_any
      ? null
      : "Không tìm thấy hệ số layout cho mã hàng",
  }));
}

export function buildTeamTotalsRows(
  reportRows: ProductivityReportRow[],
): TeamTotalsRow[] {
  const map = new Map<string, TeamTotalsRow>();
  for (const r of reportRows) {
    const key = `${r.workshop_id}::${r.team_id}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        workshop_id: r.workshop_id,
        workshop_name: r.workshop_name,
        team_id: r.team_id,
        team_name: r.team_name,
        total_qty_actual: 0,
        total_slsp_nang_suat: 0,
        total_slsp_layout: 0,
        item_count: 0,
        missing_nang_suat_count: 0,
        missing_layout_count: 0,
      });
    }
    const acc = map.get(key)!;
    acc.total_qty_actual += Number(r.total_qty_actual || 0);
    acc.item_count += 1;
    if (r.slsp_nang_suat != null) {
      acc.total_slsp_nang_suat += Number(r.slsp_nang_suat);
    } else {
      acc.missing_nang_suat_count += 1;
    }
    if (r.slsp_layout != null) {
      acc.total_slsp_layout += Number(r.slsp_layout);
    } else {
      acc.missing_layout_count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const wCmp = a.workshop_name.localeCompare(b.workshop_name, "vi");
    return wCmp !== 0 ? wCmp : a.team_name.localeCompare(b.team_name, "vi");
  });
}

export function buildTeamDailyRows(
  teamTotals: TeamTotalsRow[],
  dataDaysMap: Map<string, number>,
  stdDailyMap: Map<string, number | null>,
): TeamDailySummaryRow[] {
  return teamTotals.map((t) => {
    const dataDays = dataDaysMap.get(t.key) ?? 0;
    const nsNgay = stdDailyMap.get(String(t.team_id)) ?? null;
    const nsKhoang =
      nsNgay != null && Number.isFinite(nsNgay) && dataDays > 0
        ? Number(nsNgay) * dataDays
        : null;
    const ratioPct =
      nsKhoang && nsKhoang !== 0
        ? (Number(t.total_slsp_nang_suat) / nsKhoang) * 100
        : null;
    return {
      key: t.key,
      workshop_id: t.workshop_id,
      workshop_name: t.workshop_name,
      team_id: t.team_id,
      team_name: t.team_name,
      team_label: `${t.workshop_name} - ${t.team_name}`,
      data_days: dataDays,
      ns_chuan_ngay: nsNgay,
      ns_chuan_khoang: nsKhoang,
      tong_slsp_nang_suat: t.total_slsp_nang_suat,
      ratio_pct: ratioPct,
    };
  });
}

export function buildTeamLayoutRows(
  teamTotals: TeamTotalsRow[],
  dataDaysMap: Map<string, number>,
  stdLayoutMap: Map<string, number | null>,
): TeamLayoutSummaryRow[] {
  return teamTotals.map((t) => {
    const dataDays = dataDaysMap.get(t.key) ?? 0;
    const nsLayout = stdLayoutMap.get(String(t.team_id)) ?? null;
    const nsKhoang =
      nsLayout != null && Number.isFinite(nsLayout) && dataDays > 0
        ? Number(nsLayout) * dataDays
        : null;
    const ratioPct =
      nsKhoang && nsKhoang !== 0
        ? (Number(t.total_slsp_layout) / nsKhoang) * 100
        : null;
    return {
      key: t.key,
      workshop_id: t.workshop_id,
      workshop_name: t.workshop_name,
      team_id: t.team_id,
      team_name: t.team_name,
      team_label: `${t.workshop_name} - ${t.team_name}`,
      data_days: dataDays,
      ns_chuan_layout: nsLayout,
      ns_chuan_khoang: nsKhoang,
      tong_slsp_layout: t.total_slsp_layout,
      ratio_pct: ratioPct,
    };
  });
}

// ===================== BÁO CÁO LỖI / LAYOUT =====================

export function computeTeamRateRows(
  errors: DataErrorRecord[],
  entries: ProductivityEntry[],
  teams: Team[],
) {
  const teamNameMap = new Map(teams.map((t) => [String(t.id), t.name]));
  const actualByTeam = new Map<string, number>();
  const errByTeam = new Map<string, number>();

  for (const e of entries) {
    const tid = String(e.team_id ?? "").trim();
    if (!tid) continue;
    if (!teamNameMap.has(tid) && e.team?.name) {
      teamNameMap.set(tid, e.team.name);
    }
    const qty = getActualQty(e as unknown as Record<string, unknown>);
    actualByTeam.set(tid, (actualByTeam.get(tid) ?? 0) + qty);
  }

  for (const r of errors) {
    const tid = String(r.team_id ?? "").trim();
    if (!tid) continue;
    if (!teamNameMap.has(tid) && r.team?.name) {
      teamNameMap.set(tid, r.team.name);
    }
    const qty = getErrorQty(r as unknown as Record<string, unknown>);
    errByTeam.set(tid, (errByTeam.get(tid) ?? 0) + qty);
  }

  const allTeamIds = new Set<string>([
    ...actualByTeam.keys(),
    ...errByTeam.keys(),
  ]);

  const rows: Array<{
    team_id: string;
    name: string;
    actual: number;
    errors: number;
    value: number;
  }> = [];

  for (const tid of allTeamIds) {
    const actual = actualByTeam.get(tid) ?? 0;
    const errs = errByTeam.get(tid) ?? 0;
    if (actual <= 0) continue;
    const rate = (errs / actual) * 100;
    rows.push({
      team_id: tid,
      name: teamNameMap.get(tid) || `Tổ #${tid}`,
      actual,
      errors: errs,
      value: Number(rate.toFixed(2)),
    });
  }

  rows.sort((a, b) => b.value - a.value);
  return rows;
}

export function aggregateStageErrorRate(
  errors: DataErrorRecord[],
  entries: ProductivityEntry[],
  stages: Stage[],
  options: {
    teamId?: string;
    stageIds?: string[];
    percentDigits?: number;
  } = {},
) {
  const { teamId, stageIds = [], percentDigits = 2 } = options;

  const selectedStagesMeta = stages.filter((s) => stageIds.includes(s.id));
  const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

  const isStageMatched = (rawStage: string): boolean => {
    if (selectedStagesMeta.length === 0) return true;
    const q = norm(rawStage);
    return selectedStagesMeta.some(
      (s) => norm(s.name) === q || norm(s.code) === q || norm(s.abbr) === q,
    );
  };

  const resolveStageDisplay = (rawStage: string): string => {
    const q = norm(rawStage);
    const hit = stages.find(
      (s) => norm(s.name) === q || norm(s.code) === q || norm(s.abbr) === q,
    );
    if (hit?.name) return hit.name;
    return rawStage.replace(/\s*\([^)]*\)\s*$/, "").trim();
  };

  let denominatorActual = 0;
  for (const e of entries) {
    if (teamId !== undefined && String(e.team_id) !== String(teamId)) continue;
    const qty = getActualQty(e as unknown as Record<string, unknown>);
    if (qty > 0) denominatorActual += qty;
  }

  const stageSum = new Map<string, number>();
  const issues: Array<{ rowId: string; type: string; detail: string }> = [];

  for (const row of errors) {
    if (teamId !== undefined && String(row.team_id) !== String(teamId)) {
      continue;
    }
    const qty = getErrorQty(row as unknown as Record<string, unknown>);
    if (qty <= 0) continue;

    const pairs: Array<{ stage: string; code: string }> = [];
    const seenCodes = new Set<string>();
    const seenPairs = new Set<string>();

    for (const i of [1, 2, 3] as const) {
      const stageVal = String(row[`error_stage_${i}`] ?? "").trim();
      const codeVal = String(row[`error_code_${i}`] ?? "").trim();

      if (stageVal && !codeVal) {
        issues.push({
          rowId: row.id,
          type: "missing_code",
          detail: `Dòng #${row.id}: có công đoạn '${stageVal}' nhưng thiếu mã lỗi ${i}`,
        });
      }
      if (codeVal) {
        const ck = codeVal.toUpperCase();
        if (seenCodes.has(ck)) {
          issues.push({
            rowId: row.id,
            type: "dup_code",
            detail: `Dòng #${row.id}: trùng mã lỗi '${codeVal}'`,
          });
        }
        seenCodes.add(ck);

        const pk = `${stageVal.toLowerCase()}__${ck}`;
        if (seenPairs.has(pk)) {
          issues.push({
            rowId: row.id,
            type: "dup_pair",
            detail: `Dòng #${row.id}: trùng cặp công đoạn - mã lỗi`,
          });
        }
        seenPairs.add(pk);
      }

      if (stageVal && isStageMatched(stageVal)) {
        pairs.push({ stage: stageVal, code: codeVal });
      }
    }

    let stageLabels = uniqueBy(
      pairs.map((p) => resolveStageDisplay(p.stage)),
      (lbl) => lbl,
    );

    if (stageLabels.length === 0 && selectedStagesMeta.length === 0) {
      stageLabels = ["Chưa xác định công đoạn"];
    }

    // Business rule: Do NOT split qty among stages; add full qty to each unique stage on the row.
    for (const lbl of stageLabels) {
      stageSum.set(lbl, (stageSum.get(lbl) ?? 0) + qty);
    }
  }

  let totalErrors = 0;
  for (const v of stageSum.values()) totalErrors += v;

  const slices = Array.from(stageSum.entries())
    .map(([name, errQty]) => {
      const rate =
        denominatorActual > 0 ? (errQty / denominatorActual) * 100 : 0;
      return {
        name,
        errors: errQty,
        actual: denominatorActual,
        value: Number(rate.toFixed(percentDigits)),
      };
    })
    .sort((a, b) => b.value - a.value);

  const overallRate =
    denominatorActual > 0 ? (totalErrors / denominatorActual) * 100 : 0;

  return {
    slices,
    totalErrors,
    totalActual: denominatorActual,
    overallRate,
    issues,
  };
}

export function aggregateTeamErrorCodeBar(
  errors: DataErrorRecord[],
  entries: ProductivityEntry[],
  teams: Team[],
  options: {
    topN?: number;
    maxTypes?: number;
    sortBy?: "rate" | "errors";
    percentDigits?: number;
  } = {},
) {
  const {
    topN = 10,
    maxTypes = 6,
    sortBy = "rate",
    percentDigits = 2,
  } = options;
  const teamNameMap = new Map(teams.map((t) => [String(t.id), t.name]));

  const actualByTeam = new Map<string, number>();
  for (const e of entries) {
    const tid = String(e.team_id ?? "").trim();
    if (!tid) continue;
    if (!teamNameMap.has(tid) && e.team?.name) teamNameMap.set(tid, e.team.name);
    const qty = getActualQty(e as unknown as Record<string, unknown>);
    if (qty > 0) actualByTeam.set(tid, (actualByTeam.get(tid) ?? 0) + qty);
  }

  interface TeamAcc {
    team_id: string;
    team_name: string;
    totalErrors: number;
    actual: number;
    perType: Map<string, number>;
  }
  const teamAccMap = new Map<string, TeamAcc>();

  for (const r of errors) {
    const tid = String(r.team_id ?? "").trim();
    if (!tid) continue;
    const qty = getErrorQty(r as unknown as Record<string, unknown>);
    if (qty <= 0) continue;

    if (!teamAccMap.has(tid)) {
      teamAccMap.set(tid, {
        team_id: tid,
        team_name: r.team?.name || teamNameMap.get(tid) || `Tổ #${tid}`,
        totalErrors: 0,
        actual: actualByTeam.get(tid) ?? 0,
        perType: new Map(),
      });
    }
    const acc = teamAccMap.get(tid)!;
    acc.totalErrors += qty;

    const rawTypes: string[] = [];
    for (const i of [1, 2, 3] as const) {
      const lbl = String(
        r[`error_type_${i}`] || r[`error_code_${i}`] || "",
      ).trim();
      if (lbl) rawTypes.push(lbl);
    }
    const uniqueTypes =
      rawTypes.length > 0
        ? uniqueBy(rawTypes, (x) => x)
        : ["Chưa xác định dạng lỗi"];

    const allocated = allocateQuantity(qty, uniqueTypes);
    for (const { item: typeLbl, qty: share } of allocated) {
      acc.perType.set(typeLbl, (acc.perType.get(typeLbl) ?? 0) + share);
    }
  }

  const viable = Array.from(teamAccMap.values())
    .filter((t) => t.actual > 0)
    .sort((a, b) => {
      if (sortBy === "errors") return b.totalErrors - a.totalErrors;
      const ra = (a.totalErrors / a.actual) * 100;
      const rb = (b.totalErrors / b.actual) * 100;
      return rb - ra;
    })
    .slice(0, topN);

  const globalTypeTotals = new Map<string, number>();
  for (const t of viable) {
    for (const [typeName, errQty] of t.perType.entries()) {
      globalTypeTotals.set(
        typeName,
        (globalTypeTotals.get(typeName) ?? 0) + errQty,
      );
    }
  }

  const sortedTypes = Array.from(globalTypeTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);

  const topTypeNames = sortedTypes.slice(0, maxTypes);
  const hasOthers = sortedTypes.length > maxTypes;
  const seriesNames = hasOthers ? [...topTypeNames, "Khác"] : topTypeNames;

  const series = seriesNames.map((typeName) => ({
    name: typeName,
    data: viable.map((t) => {
      let err = 0;
      if (typeName === "Khác") {
        for (const [k, v] of t.perType.entries()) {
          if (!topTypeNames.includes(k)) err += v;
        }
      } else {
        err = t.perType.get(typeName) ?? 0;
      }
      return Number(((err / t.actual) * 100).toFixed(percentDigits));
    }),
  }));

  return {
    teams: viable.map((t) => t.team_name),
    series,
  };
}

export function aggregateTeamCancelledOrders(
  errors: DataErrorRecord[],
  entries: ProductivityEntry[],
  teams: Team[],
  options: { topN?: number; percentDigits?: number } = {},
) {
  const { topN = 12, percentDigits = 2 } = options;
  const isTrue = (v: unknown) => v === true || v === 1 || v === "true";

  const teamNameMap = new Map(teams.map((t) => [String(t.id), t.name]));
  const actualByTeam = new Map<string, number>();

  for (const p of entries) {
    const tid = String(p.team_id ?? "").trim();
    if (!tid) continue;
    if (!teamNameMap.has(tid) && p.team?.name) teamNameMap.set(tid, p.team.name);
    const qty = getActualQty(p as unknown as Record<string, unknown>);
    if (qty > 0) actualByTeam.set(tid, (actualByTeam.get(tid) ?? 0) + qty);
  }

  const scrapQtyByTeam = new Map<string, number>();
  const distinctKeyByTeam = new Map<string, Set<string>>();

  for (const r of errors) {
    if (!isTrue(r.is_scrapped)) continue;
    const tid = String(r.team_id ?? "").trim();
    if (!tid) continue;
    if (!teamNameMap.has(tid) && r.team?.name) teamNameMap.set(tid, r.team.name);

    const qtyScrap = getErrorQty(r as unknown as Record<string, unknown>);
    if (qtyScrap > 0) {
      scrapQtyByTeam.set(tid, (scrapQtyByTeam.get(tid) ?? 0) + qtyScrap);
    }

    if (!distinctKeyByTeam.has(tid)) distinctKeyByTeam.set(tid, new Set());
    distinctKeyByTeam
      .get(tid)!
      .add(`${String(r.order_no ?? "").trim()}__${String(r.item_code ?? "").trim()}`);
  }

  const allTeamIds = new Set<string>([
    ...actualByTeam.keys(),
    ...scrapQtyByTeam.keys(),
    ...distinctKeyByTeam.keys(),
  ]);

  const rows: Array<{
    team_id: string;
    name: string;
    scrap: number;
    actual: number;
    value: number;
  }> = [];

  for (const tid of allTeamIds) {
    const actual = actualByTeam.get(tid) ?? 0;
    if (actual <= 0) continue;
    const qtySum = scrapQtyByTeam.get(tid) ?? 0;
    const scrap =
      qtySum > 0 ? qtySum : (distinctKeyByTeam.get(tid)?.size ?? 0);
    const rate = (scrap / actual) * 100;
    rows.push({
      team_id: tid,
      name: teamNameMap.get(tid) || `Tổ #${tid}`,
      scrap,
      actual,
      value: Number(rate.toFixed(percentDigits)),
    });
  }

  return rows.sort((a, b) => b.value - a.value).slice(0, topN);
}

export interface ItemErrorRateTeamBreakdown {
  team_id: string;
  team_name: string;
  qty: number;
  pct: number;
}

export interface ItemErrorRatePairBreakdown {
  stage: string;
  code: string;
  qty: number;
  pct: number;
}

export interface ItemErrorRateRow {
  item_code: string;
  actual: number;
  errors: number;
  rate: number;
  top_teams: ItemErrorRateTeamBreakdown[];
  top_pairs: ItemErrorRatePairBreakdown[];
  _teams: ItemErrorRateTeamBreakdown[];
  _pairs: ItemErrorRatePairBreakdown[];
}

export function pickItemCode(row: Record<string, unknown>): string {
  const keys = ["item_code", "ma_hang", "product_code", "sku", "item", "code"];
  for (const k of keys) {
    const v = row[k];
    if (v != null && String(v).trim() !== "") return String(v).trim();
  }
  const fb = row.order_item_code ?? row.order_code;
  return fb != null ? String(fb).trim() : "";
}

export function aggregateItemErrorRates(
  errors: DataErrorRecord[],
  entries: ProductivityEntry[],
  stages: Stage[],
  teams: Team[],
  options: { teamId?: string; stageIds?: string[] } = {},
): ItemErrorRateRow[] {
  const { teamId, stageIds = [] } = options;
  const teamNameMap = new Map(teams.map((t) => [String(t.id), t.name]));
  const selectedStagesMeta = stages.filter((s) => stageIds.includes(s.id));
  const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

  const isStageMatched = (rawStage: string): boolean => {
    if (selectedStagesMeta.length === 0) return true;
    const q = norm(rawStage);
    return selectedStagesMeta.some(
      (s) => norm(s.name) === q || norm(s.code) === q || norm(s.abbr) === q,
    );
  };

  const resolveStageDisplay = (rawStage: string): string => {
    const q = norm(rawStage);
    const hit = stages.find(
      (s) => norm(s.name) === q || norm(s.code) === q || norm(s.abbr) === q,
    );
    return hit?.name || rawStage;
  };

  const actualByItem = new Map<string, number>();
  for (const e of entries) {
    if (teamId !== undefined && String(e.team_id) !== String(teamId)) continue;
    const item = pickItemCode(e as unknown as Record<string, unknown>);
    if (!item) continue;
    const qty = getActualQty(e as unknown as Record<string, unknown>);
    if (qty >= 0) actualByItem.set(item, (actualByItem.get(item) ?? 0) + qty);
  }

  const errByItem = new Map<string, number>();
  const byItemTeam = new Map<string, Map<string, number>>();
  const byItemPair = new Map<string, Map<string, number>>();

  for (const r of errors) {
    if (teamId !== undefined && String(r.team_id) !== String(teamId)) continue;
    const item = pickItemCode(r as unknown as Record<string, unknown>);
    if (!item) continue;
    const qty = getErrorQty(r as unknown as Record<string, unknown>);
    if (qty <= 0) continue;

    const tid = String(r.team_id ?? "").trim();
    if (tid && !teamNameMap.has(tid) && r.team?.name) {
      teamNameMap.set(tid, r.team.name);
    }

    const rawPairs: Array<{ stage: string; code: string }> = [];
    for (const i of [1, 2, 3] as const) {
      const rawStage = String(r[`error_stage_${i}`] ?? "").trim();
      const rawCode = String(r[`error_code_${i}`] ?? "").trim();
      if (stageIds.length > 0) {
        if (rawStage && isStageMatched(rawStage)) {
          rawPairs.push({
            stage: resolveStageDisplay(rawStage),
            code: rawCode || "Chưa xác định mã lỗi",
          });
        }
      } else if (rawStage || rawCode) {
        rawPairs.push({
          stage: rawStage
            ? resolveStageDisplay(rawStage)
            : "Chưa xác định công đoạn",
          code: rawCode || "Chưa xác định mã lỗi",
        });
      }
    }

    let pairs = uniqueBy(rawPairs, (p) => `${p.stage}__${p.code}`);
    if (pairs.length === 0) {
      if (stageIds.length > 0) continue;
      pairs = [
        { stage: "Chưa xác định công đoạn", code: "Chưa xác định mã lỗi" },
      ];
    }

    errByItem.set(item, (errByItem.get(item) ?? 0) + qty);

    if (tid) {
      if (!byItemTeam.has(item)) byItemTeam.set(item, new Map());
      const tm = byItemTeam.get(item)!;
      tm.set(tid, (tm.get(tid) ?? 0) + qty);
    }

    if (!byItemPair.has(item)) byItemPair.set(item, new Map());
    const pm = byItemPair.get(item)!;
    const allocated = allocateQuantity(qty, pairs);
    for (const { item: p, qty: share } of allocated) {
      const pk = `${p.stage}:::${p.code}`;
      pm.set(pk, (pm.get(pk) ?? 0) + share);
    }
  }

  const allItems = new Set<string>([...actualByItem.keys(), ...errByItem.keys()]);
  const result: ItemErrorRateRow[] = [];

  for (const item of allItems) {
    const actual = actualByItem.get(item) ?? 0;
    const errTotal = errByItem.get(item) ?? 0;
    // Business rule: cap numerator at actual so rate never exceeds 100%, keeping full errors column
    const rate =
      actual > 0 ? (Math.min(errTotal, actual) / actual) * 100 : 0;

    const teamEntries = Array.from(
      (byItemTeam.get(item) ?? new Map()).entries(),
    ).map(([tid, qty]) => ({
      team_id: tid,
      team_name: teamNameMap.get(tid) || `Tổ #${tid}`,
      qty,
      pct: errTotal > 0 ? (qty / errTotal) * 100 : 0,
    }));
    teamEntries.sort((a, b) => b.qty - a.qty);
    const maxTeamQty = teamEntries.length > 0 ? teamEntries[0].qty : 0;
    const top_teams =
      maxTeamQty > 0
        ? teamEntries.filter((t) => Math.abs(t.qty - maxTeamQty) < 1e-9)
        : [];

    const pairEntries = Array.from(
      (byItemPair.get(item) ?? new Map()).entries(),
    ).map(([pk, qty]) => {
      const [stage, code] = pk.split(":::");
      return {
        stage,
        code,
        qty,
        pct: errTotal > 0 ? (qty / errTotal) * 100 : 0,
      };
    });
    pairEntries.sort((a, b) => b.qty - a.qty);
    const maxPairQty = pairEntries.length > 0 ? pairEntries[0].qty : 0;
    const top_pairs =
      maxPairQty > 0
        ? pairEntries.filter((p) => Math.abs(p.qty - maxPairQty) < 1e-9)
        : [];

    result.push({
      item_code: item,
      actual,
      errors: errTotal,
      rate,
      top_teams,
      top_pairs,
      _teams: teamEntries,
      _pairs: pairEntries,
    });
  }

  return result;
}
