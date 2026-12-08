import qlsxApiClient from "./api/qlsxApiClient";
import type { DataErrorRecord, PaginatedResponse } from "@/types/models";

export interface DataErrorQueryParams {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  workshop_id?: string;
  team_id?: string;
  order_no?: string;
  item_code?: string;
}

export interface DataErrorRequestPayload {
  production_date: string;
  workshop_id: string;
  team_id: string;
  order_no: string;
  item_code: string;
  error_qty: number;
  error_code_1?: string | null;
  error_stage_1?: string | null;
  error_code_2?: string | null;
  error_stage_2?: string | null;
  error_code_3?: string | null;
  error_stage_3?: string | null;
  is_scrapped: boolean;
}

export interface DataErrorBulkInsertResponse {
  inserted_count: number;
  message?: string;
}

export interface DataErrorBulkInsertRowError {
  row: number;
  errors: string[];
}

export interface DataErrorBulkInsertErrorResponse {
  message?: string;
  errors?: DataErrorBulkInsertRowError[];
}

export interface DataErrorRecalculateFilter {
  date_from?: string;
  date_to?: string;
  workshop_id?: string;
  team_id?: string;
  order_no?: string;
  item_code?: string;
}

export interface DataErrorRecalculateResponse {
  ok: boolean;
  updated: number;
  message?: string;
}

function sanitizeDataErrorPayload(
  payload: DataErrorRequestPayload,
): DataErrorRequestPayload {
  return {
    production_date: payload.production_date,
    workshop_id: payload.workshop_id,
    team_id: payload.team_id,
    order_no: payload.order_no,
    item_code: payload.item_code,
    error_qty: Math.trunc(Number(payload.error_qty ?? 0)),
    error_code_1: payload.error_code_1 ?? null,
    error_stage_1: payload.error_stage_1 ?? null,
    error_code_2: payload.error_code_2 ?? null,
    error_stage_2: payload.error_stage_2 ?? null,
    error_code_3: payload.error_code_3 ?? null,
    error_stage_3: payload.error_stage_3 ?? null,
    is_scrapped: Boolean(payload.is_scrapped),
  };
}

function sanitizeDataErrorBulkRow(
  row: Record<string, unknown>,
): Record<string, unknown> {
  const {
    error_type_1: _t1,
    error_type_2: _t2,
    error_type_3: _t3,
    error_qty_converted: _conv,
    ...rest
  } = row;
  return rest;
}

export const dataErrorService = {
  list(params: DataErrorQueryParams | Record<string, unknown> = {}) {
    return qlsxApiClient.get<
      DataErrorRecord[] | PaginatedResponse<DataErrorRecord>
    >("/data-errors", { params });
  },

  async listAll(
    params: DataErrorQueryParams | Record<string, unknown> = {},
  ): Promise<DataErrorRecord[]> {
    const cleanParams = { ...params } as Record<string, unknown>;
    const requestedPageSize = cleanParams.per_page;
    const requestedPage = cleanParams.page;
    delete cleanParams.page;
    delete cleanParams.per_page;

    const pageSize = Math.min(
      500,
      Math.max(1, Number(requestedPageSize) || 500),
    );
    let page = Math.max(1, Number(requestedPage) || 1);
    const allRows: DataErrorRecord[] = [];

    while (true) {
      const { data } = await this.list({
        ...cleanParams,
        page,
        per_page: pageSize,
      });

      if (Array.isArray(data)) {
        return data;
      }

      const pageRows = Array.isArray(data?.data) ? data.data : [];
      allRows.push(...pageRows);

      const currentPage = Number(
        data?.current_page ?? data?.meta?.current_page ?? page,
      );
      const lastPage = Number(
        data?.last_page ?? data?.meta?.last_page ?? currentPage,
      );

      if (pageRows.length === 0 || currentPage >= lastPage) {
        break;
      }
      page = currentPage + 1;
    }

    return allRows;
  },

  get(id: string) {
    return qlsxApiClient.get<DataErrorRecord>(`/data-errors/${id}`);
  },

  create(payload: DataErrorRequestPayload) {
    return qlsxApiClient.post<DataErrorRecord>(
      "/data-errors",
      sanitizeDataErrorPayload(payload),
    );
  },

  update(id: string, payload: DataErrorRequestPayload) {
    return qlsxApiClient.put<DataErrorRecord>(
      `/data-errors/${id}`,
      sanitizeDataErrorPayload(payload),
    );
  },

  remove(id: string) {
    return qlsxApiClient.delete(`/data-errors/${id}`);
  },

  bulkInsert(rows: Record<string, unknown>[] = []) {
    const cleanRows = Array.isArray(rows)
      ? rows.map(sanitizeDataErrorBulkRow)
      : [];
    return qlsxApiClient.post<DataErrorBulkInsertResponse>(
      "/data-errors/bulk-insert",
      { rows: cleanRows },
      { timeout: 60000 },
    );
  },

  recalculateConvertedQty(
    params: DataErrorRecalculateFilter | Record<string, unknown> = {},
  ) {
    return qlsxApiClient.post<DataErrorRecalculateResponse>(
      "/data-errors/recalculate-converted-qty",
      params,
      { timeout: 120000 },
    );
  },
};
