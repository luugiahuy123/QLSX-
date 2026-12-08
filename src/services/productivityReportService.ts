import qlsxApiClient from "./api/qlsxApiClient";
import {
  extractFilenameFromContentDisposition,
  getContentDispositionHeader,
} from "@/utils/fileDownload";
import type {
  ProductivityReportRow,
  TeamDailySummaryRow,
  TeamLayoutSummaryRow,
  TeamTotalsRow,
} from "@/features/reports/utils/reportAggregators";

export interface ProductivityReportQueryParams {
  date_from?: string;
  date_to?: string;
  workshop_id?: string;
  team_id?: string;
  item_code?: string;
}

export interface ProductivityReportResponse {
  detail_rows: ProductivityReportRow[];
  team_totals: TeamTotalsRow[];
  team_daily_rows: TeamDailySummaryRow[];
  team_layout_rows: TeamLayoutSummaryRow[];
  source_row_count?: number;
  calculation_basis?: string;
}

function normalizeDetailRows(
  rows: ProductivityReportRow[] | undefined,
): ProductivityReportRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r, idx) => ({
    ...r,
    key:
      r.key ||
      `${String(r.workshop_id ?? "")}::${String(r.team_id ?? "")}::${String(r.item_code ?? idx)}`,
  }));
}

function normalizeTeamTotals(
  rows: TeamTotalsRow[] | undefined,
): TeamTotalsRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r, idx) => ({
    ...r,
    key:
      r.key ||
      `${String(r.workshop_id ?? "")}::${String(r.team_id ?? idx)}`,
  }));
}

function toNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function normalizeTeamDaily(
  rows: TeamDailySummaryRow[] | undefined,
): TeamDailySummaryRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r, idx) => ({
    ...r,
    key:
      r.key ||
      `${String(r.workshop_id ?? "")}::${String(r.team_id ?? idx)}`,
    team_label:
      r.team_label ||
      `${r.workshop_name || ""} - ${r.team_name || ""}`.trim(),
    ns_chuan_khoang: toNullableNumber(r.ns_chuan_khoang),
    ratio_pct: toNullableNumber(r.ratio_pct),
  }));
}

function normalizeTeamLayout(
  rows: TeamLayoutSummaryRow[] | undefined,
): TeamLayoutSummaryRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r, idx) => ({
    ...r,
    key:
      r.key ||
      `${String(r.workshop_id ?? "")}::${String(r.team_id ?? idx)}`,
    team_label:
      r.team_label ||
      `${r.workshop_name || ""} - ${r.team_name || ""}`.trim(),
    ns_chuan_khoang: toNullableNumber(r.ns_chuan_khoang),
    ratio_pct: toNullableNumber(r.ratio_pct),
  }));
}

export const productivityReportService = {
  async getReport(
    params: ProductivityReportQueryParams = {},
  ): Promise<ProductivityReportResponse> {
    const { data } = await qlsxApiClient.get<
      Partial<ProductivityReportResponse> | undefined
    >("/productivity-reports", { params });

    return {
      detail_rows: normalizeDetailRows(data?.detail_rows),
      team_totals: normalizeTeamTotals(data?.team_totals),
      team_daily_rows: normalizeTeamDaily(data?.team_daily_rows),
      team_layout_rows: normalizeTeamLayout(data?.team_layout_rows),
      source_row_count: data?.source_row_count,
      calculation_basis: data?.calculation_basis,
    };
  },

  async exportExcel(
    params: ProductivityReportQueryParams = {},
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await qlsxApiClient.get<Blob>("/productivity-reports/export", {
      params,
      responseType: "blob",
      timeout: 120000,
    });

    const fallback = `BaoCaoNangSuat_${params.date_from || "all"}_${params.date_to || "all"}.xlsx`;
    const filename = extractFilenameFromContentDisposition(
      getContentDispositionHeader(res.headers),
      fallback,
    );

    return { blob: res.data, filename };
  },
};
