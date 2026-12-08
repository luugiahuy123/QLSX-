import qlsxApiClient from "./api/qlsxApiClient";
import {
  extractFilenameFromContentDisposition,
  getContentDispositionHeader,
} from "@/utils/fileDownload";

export interface ErrorReportQueryParams {
  workshop_id: string;
  date_from: string;
  date_to: string;
  team_id?: string;
  stage_ids?: string[];
  error_code?: string;
  item_code?: string;
  only_has_error?: boolean;
  top_n?: number;
  max_types?: number;
}

export interface StageSlice {
  name: string;
  errors: number;
  actual: number;
  value: number | null;
}

export interface ErrorIssue {
  row_id: string;
  type: string;
  detail: string;
}

export interface StageErrorRate {
  total_errors: number;
  total_actual: number;
  overall_rate: number | null;
  slices: StageSlice[];
  issues: ErrorIssue[];
}

export interface ErrorSeries {
  name: string;
  data: number[];
}

export interface TeamErrorCodeBarData {
  teams: string[];
  series: ErrorSeries[];
}

export interface TeamErrorRateItem {
  team_id: string;
  name: string;
  actual: number;
  errors: number;
  value: number | null;
}

export interface TeamCancelledOrderItem {
  team_id: string;
  name: string;
  scrap: number;
  actual: number;
  value: number | null;
}

export interface ItemErrorRateTeam {
  team_id: string;
  team_name: string;
  qty: number;
  pct: number | null;
}

export interface ItemErrorRatePair {
  stage: string;
  code: string;
  qty: number;
  pct: number | null;
}

export interface ItemErrorRateItem {
  item_code: string;
  actual: number;
  errors: number;
  rate: number | null;
  top_teams: ItemErrorRateTeam[];
  top_pairs: ItemErrorRatePair[];
  teams: ItemErrorRateTeam[];
  pairs: ItemErrorRatePair[];
}

export interface ErrorReportResponse {
  stage_error_rate: StageErrorRate;
  team_error_code_bar: TeamErrorCodeBarData;
  team_error_rate: TeamErrorRateItem[];
  team_cancelled_orders: TeamCancelledOrderItem[];
  item_error_rates: ItemErrorRateItem[];
}

function toNullableNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toNumberOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function normalizeTeamList(rows: unknown): ItemErrorRateTeam[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const obj = (r ?? {}) as Partial<ItemErrorRateTeam>;
    return {
      team_id: String(obj.team_id ?? ""),
      team_name: String(obj.team_name ?? ""),
      qty: toNumberOrZero(obj.qty),
      pct: toNullableNumber(obj.pct),
    };
  });
}

function normalizePairList(rows: unknown): ItemErrorRatePair[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const obj = (r ?? {}) as Partial<ItemErrorRatePair>;
    return {
      stage: String(obj.stage ?? ""),
      code: String(obj.code ?? ""),
      qty: toNumberOrZero(obj.qty),
      pct: toNullableNumber(obj.pct),
    };
  });
}

function normalizeStageErrorRate(raw: unknown): StageErrorRate {
  const obj = (raw ?? {}) as Partial<StageErrorRate>;
  const slices = Array.isArray(obj.slices)
    ? obj.slices.map((s) => {
        const item = (s ?? {}) as Partial<StageSlice>;
        return {
          name: String(item.name ?? ""),
          errors: toNumberOrZero(item.errors),
          actual: toNumberOrZero(item.actual),
          value: toNullableNumber(item.value),
        };
      })
    : [];

  const issues = Array.isArray(obj.issues)
    ? obj.issues.map((i) => {
        const item = (i ?? {}) as Partial<ErrorIssue>;
        return {
          row_id: String(item.row_id ?? ""),
          type: String(item.type ?? ""),
          detail: String(item.detail ?? ""),
        };
      })
    : [];

  return {
    total_errors: toNumberOrZero(obj.total_errors),
    total_actual: toNumberOrZero(obj.total_actual),
    overall_rate: toNullableNumber(obj.overall_rate),
    slices,
    issues,
  };
}

function normalizeTeamErrorCodeBar(raw: unknown): TeamErrorCodeBarData {
  const obj = (raw ?? {}) as Partial<TeamErrorCodeBarData>;
  const teams = Array.isArray(obj.teams)
    ? obj.teams.map((t) => String(t ?? ""))
    : [];
  const series = Array.isArray(obj.series)
    ? obj.series.map((s) => {
        const item = (s ?? {}) as Partial<ErrorSeries>;
        return {
          name: String(item.name ?? ""),
          data: Array.isArray(item.data)
            ? item.data.map((d) => toNumberOrZero(d))
            : [],
        };
      })
    : [];

  return { teams, series };
}

function buildErrorReportQuery(
  params: ErrorReportQueryParams,
): Record<string, unknown> {
  const query: Record<string, unknown> = {
    workshop_id: params.workshop_id,
    date_from: params.date_from,
    date_to: params.date_to,
  };
  if (params.team_id) query.team_id = params.team_id;
  if (params.stage_ids && params.stage_ids.length > 0) {
    query.stage_ids = params.stage_ids.join(",");
  }
  if (params.error_code) query.error_code = params.error_code;
  if (params.item_code) query.item_code = params.item_code;
  if (params.only_has_error !== undefined) {
    query.only_has_error = params.only_has_error;
  }
  if (params.top_n !== undefined) query.top_n = params.top_n;
  if (params.max_types !== undefined) query.max_types = params.max_types;
  return query;
}

export const errorReportService = {
  async getReport(
    params: ErrorReportQueryParams,
  ): Promise<ErrorReportResponse> {
    const query = buildErrorReportQuery(params);

    const { data } = await qlsxApiClient.get<
      Partial<ErrorReportResponse> | undefined
    >("/error-reports", { params: query });

    return {
      stage_error_rate: normalizeStageErrorRate(data?.stage_error_rate),
      team_error_code_bar: normalizeTeamErrorCodeBar(data?.team_error_code_bar),
      team_error_rate: Array.isArray(data?.team_error_rate)
        ? data.team_error_rate.map((r) => ({
            team_id: String(r?.team_id ?? ""),
            name: String(r?.name ?? ""),
            actual: toNumberOrZero(r?.actual),
            errors: toNumberOrZero(r?.errors),
            value: toNullableNumber(r?.value),
          }))
        : [],
      team_cancelled_orders: Array.isArray(data?.team_cancelled_orders)
        ? data.team_cancelled_orders.map((r) => ({
            team_id: String(r?.team_id ?? ""),
            name: String(r?.name ?? ""),
            scrap: toNumberOrZero(r?.scrap),
            actual: toNumberOrZero(r?.actual),
            value: toNullableNumber(r?.value),
          }))
        : [],
      item_error_rates: Array.isArray(data?.item_error_rates)
        ? data.item_error_rates.map((r) => ({
            item_code: String(r?.item_code ?? ""),
            actual: toNumberOrZero(r?.actual),
            errors: toNumberOrZero(r?.errors),
            rate: toNullableNumber(r?.rate),
            top_teams: normalizeTeamList(r?.top_teams),
            top_pairs: normalizePairList(r?.top_pairs),
            teams: normalizeTeamList(r?.teams),
            pairs: normalizePairList(r?.pairs),
          }))
        : [],
    };
  },

  async exportExcel(
    params: ErrorReportQueryParams,
  ): Promise<{ blob: Blob; filename: string }> {
    const res = await qlsxApiClient.get<Blob>("/error-reports/export", {
      params: buildErrorReportQuery(params),
      responseType: "blob",
      timeout: 120000,
    });

    const fallback = `BaoCaoThongKeLoi_${params.date_from}_${params.date_to}.xlsx`;
    const filename = extractFilenameFromContentDisposition(
      getContentDispositionHeader(res.headers),
      fallback,
    );

    return { blob: res.data, filename };
  },
};
