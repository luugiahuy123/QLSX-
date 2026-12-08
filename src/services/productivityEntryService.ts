import qlsxApiClient from "./api/qlsxApiClient";
import type { PaginatedResponse, ProductivityEntry } from "@/types/models";
import {
  extractFilenameFromContentDisposition,
  getContentDispositionHeader,
} from "@/utils/fileDownload";
import {
  MAX_BULK_INSERT_BATCH_SIZE,
  MAX_PAGE_SIZE,
} from "@/utils/requestLimits";

export interface ProductivityEntryQueryParams {
  page?: number;
  per_page?: number;
  date_from?: string;
  date_to?: string;
  workshop_id?: string;
  team_id?: string;
  order_no?: string;
  item_code?: string;
  created_by_name?: string;
  fields?: "keys" | string;
}

export interface ProductivityEntryCreatePayload {
  production_date: string;
  workshop_id: string;
  team_id: string;
  order_no: string;
  item_code: string;
  qty_actual: number;
}

export type ProductivityEntryUpdatePayload =
  Partial<ProductivityEntryCreatePayload>;

export interface ProductivityBulkInsertRow {
  __row?: number;
  production_date: string;
  workshop_code: string;
  team_code: string;
  order_no: string;
  item_code: string;
  qty_actual: number;
}

export interface ProductivityBulkInsertResponse {
  ok: boolean;
  inserted_count: number;
  message?: string;
}

export interface ProductivityBulkInsertRowError {
  row: number;
  errors: string[];
}

export interface ProductivityBulkInsertErrorResponse {
  ok: false;
  message?: string;
  errors?: ProductivityBulkInsertRowError[];
}

export interface SaveCalcsPayload {
  qty_actual: number | null;
  qty_standard_product: number | null;
}

export interface SaveCalcsResponse {
  ok: boolean;
  data: ProductivityEntry;
}

export interface SaveCalcsBulkRow extends SaveCalcsPayload {
  id: string;
}

export interface SaveCalcsBulkResponse {
  ok: boolean;
  updated: number;
  message?: string;
}

export interface ProductivityIssueItem {
  item_code: string;
  layout_key11?: string | null;
  standard_coefficient?: number | null;
  layout_ratio?: number | null;
  ratio?: number | null;
  reason?: string | null;
  qty_actual?: number | null;
  qty_layout_output?: string | number | null;
  missing_standard?: boolean;
  missing_layout?: boolean;
  row_count?: number;
}

export interface ProductivityIssuesResponse {
  missing_standard: ProductivityIssueItem[];
  missing_layout: ProductivityIssueItem[];
  layout_issues: ProductivityIssueItem[];
}

export interface SaveCalcsFilteredPayload {
  date_from?: string;
  date_to?: string;
  workshop_id?: string;
  team_id?: string;
  order_no?: string;
  item_code?: string;
  created_by_name?: string;
}

export interface SaveCalcsFilteredResponse {
  ok: boolean;
  updated: number;
  missing_standard_count?: number;
  missing_layout_count?: number;
  message?: string;
}

export interface BulkProgress {
  done: number;
  total: number;
  batchIndex: number;
  batchTotal: number;
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

function sanitizeCreatePayload(
  payload: ProductivityEntryCreatePayload,
): ProductivityEntryCreatePayload {
  return {
    production_date: payload.production_date,
    workshop_id: payload.workshop_id,
    team_id: payload.team_id,
    order_no: payload.order_no,
    item_code: payload.item_code,
    qty_actual: payload.qty_actual,
  };
}

function sanitizeUpdatePayload(
  payload: ProductivityEntryUpdatePayload,
): ProductivityEntryUpdatePayload {
  const out: ProductivityEntryUpdatePayload = {};
  if (payload.production_date !== undefined) {
    out.production_date = payload.production_date;
  }
  if (payload.workshop_id !== undefined) {
    out.workshop_id = payload.workshop_id;
  }
  if (payload.team_id !== undefined) {
    out.team_id = payload.team_id;
  }
  if (payload.order_no !== undefined) {
    out.order_no = payload.order_no;
  }
  if (payload.item_code !== undefined) {
    out.item_code = payload.item_code;
  }
  if (payload.qty_actual !== undefined) {
    out.qty_actual = payload.qty_actual;
  }
  return out;
}

function sanitizeBulkRow(
  row: ProductivityBulkInsertRow,
): ProductivityBulkInsertRow {
  const out: ProductivityBulkInsertRow = {
    production_date: row.production_date,
    workshop_code: row.workshop_code,
    team_code: row.team_code,
    order_no: row.order_no,
    item_code: row.item_code,
    qty_actual: row.qty_actual,
  };
  if (row.__row !== undefined) {
    out.__row = row.__row;
  }
  return out;
}

function normalizeIssueList(raw: unknown): ProductivityIssueItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): ProductivityIssueItem | null => {
      if (typeof item === "string") {
        const code = item.trim();
        return code ? { item_code: code } : null;
      }
      if (item && typeof item === "object") {
        return item as ProductivityIssueItem;
      }
      return null;
    })
    .filter((item): item is ProductivityIssueItem => item !== null);
}

function buildProductivityFilterQuery(
  params: SaveCalcsFilteredPayload | Record<string, unknown> = {},
): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  const p = params as SaveCalcsFilteredPayload;
  if (p.date_from) query.date_from = p.date_from;
  if (p.date_to) query.date_to = p.date_to;
  if (p.workshop_id) query.workshop_id = p.workshop_id;
  if (p.team_id) query.team_id = p.team_id;
  if (p.order_no) query.order_no = p.order_no;
  if (p.item_code) query.item_code = p.item_code;
  if (p.created_by_name) query.created_by_name = p.created_by_name;
  return query;
}

export const productivityEntryService = {
  list(params: ProductivityEntryQueryParams | Record<string, unknown> = {}) {
    const cleanParams = { ...params } as Record<string, unknown>;
    if (cleanParams.per_page !== undefined) {
      cleanParams.per_page = Math.min(
        MAX_PAGE_SIZE,
        Math.max(1, Number(cleanParams.per_page) || 50),
      );
    }
    return qlsxApiClient.get<
      ProductivityEntry[] | PaginatedResponse<ProductivityEntry>
    >("/productivity-entries", { params: cleanParams });
  },

  async listAll(
    params: ProductivityEntryQueryParams | Record<string, unknown> = {},
  ): Promise<ProductivityEntry[]> {
    const { data } = await this.list(params);
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object" && Array.isArray(data.data)) {
      return data.data;
    }
    return [];
  },

  async getIssues(
    params: SaveCalcsFilteredPayload | Record<string, unknown> = {},
  ): Promise<ProductivityIssuesResponse> {
    const { data } = await qlsxApiClient.get<
      Partial<ProductivityIssuesResponse> | undefined
    >("/productivity-entries/issues", {
      params: buildProductivityFilterQuery(params),
      timeout: 120000,
    });
    return {
      missing_standard: normalizeIssueList(data?.missing_standard),
      missing_layout: normalizeIssueList(data?.missing_layout),
      layout_issues: normalizeIssueList(data?.layout_issues),
    };
  },

  async exportExcel(
    params: SaveCalcsFilteredPayload = {},
  ): Promise<{ blob: Blob; filename: string }> {
    const query = buildProductivityFilterQuery(params);
    const res = await qlsxApiClient.get<Blob>("/productivity-entries/export", {
      params: query,
      responseType: "blob",
      timeout: 120000,
    });
    const fallback =
      params.date_from && params.date_to
        ? `BaoCaoChiTietNangSuat_${params.date_from}_${params.date_to}.xlsx`
        : "BaoCaoChiTietNangSuat.xlsx";
    const filename = extractFilenameFromContentDisposition(
      getContentDispositionHeader(res.headers),
      fallback,
    );
    return { blob: res.data, filename };
  },

  async getById(id: string): Promise<ProductivityEntry> {
    const { data } = await qlsxApiClient.get<ProductivityEntry>(
      `/productivity-entries/${id}`,
    );
    return data;
  },

  create(payload: ProductivityEntryCreatePayload) {
    return qlsxApiClient.post<ProductivityEntry>(
      "/productivity-entries",
      sanitizeCreatePayload(payload),
    );
  },

  update(id: string, payload: ProductivityEntryUpdatePayload) {
    return qlsxApiClient.put<ProductivityEntry>(
      `/productivity-entries/${id}`,
      sanitizeUpdatePayload(payload),
    );
  },

  remove(id: string) {
    return qlsxApiClient.delete(`/productivity-entries/${id}`);
  },

  bulkInsert(payload: { rows: ProductivityBulkInsertRow[] }) {
    const rows = Array.isArray(payload?.rows)
      ? payload.rows.map(sanitizeBulkRow)
      : [];
    return qlsxApiClient.post<ProductivityBulkInsertResponse>(
      "/productivity-entries/bulk-insert",
      { rows },
      { timeout: 60000 },
    );
  },

  saveCalcs(id: string, payload?: Partial<SaveCalcsPayload>) {
    const body: Partial<SaveCalcsPayload> = {};
    if (payload && payload.qty_actual !== undefined) {
      body.qty_actual = payload.qty_actual;
    }
    if (payload && payload.qty_standard_product !== undefined) {
      body.qty_standard_product = payload.qty_standard_product;
    }
    return qlsxApiClient.post<SaveCalcsResponse>(
      `/productivity-entries/${id}/save-calcs`,
      body,
    );
  },

  saveCalcsFiltered(
    payload: SaveCalcsFilteredPayload | Record<string, unknown> = {},
  ) {
    return qlsxApiClient.post<SaveCalcsFilteredResponse>(
      "/productivity-entries/save-calcs-filtered",
      payload,
      { timeout: 120000 },
    );
  },

  saveCalcsBulk(rows: SaveCalcsBulkRow[] = []) {
    const compactRows: SaveCalcsBulkRow[] = rows.map((r) => ({
      id: r.id,
      qty_actual: r.qty_actual ?? null,
      qty_standard_product: r.qty_standard_product ?? null,
    }));
    return qlsxApiClient.post<SaveCalcsBulkResponse>(
      "/productivity-entries/save-calcs-bulk",
      { rows: compactRows },
      { timeout: 60000 },
    );
  },

  async saveCalcsBulkChunked(
    rows: SaveCalcsBulkRow[] = [],
    chunkSize = 300,
    onProgress?: (p: BulkProgress) => void,
  ) {
    const safeChunkSize = Math.min(
      MAX_BULK_INSERT_BATCH_SIZE,
      Math.max(1, Math.trunc(chunkSize) || 300),
    );
    const chunks = chunkArray(rows, safeChunkSize);
    let done = 0;
    let updated = 0;
    const total = rows.length;
    for (let i = 0; i < chunks.length; i++) {
      const res = await this.saveCalcsBulk(chunks[i]);
      done += chunks[i].length;
      if (typeof res.data?.updated === "number") {
        updated += res.data.updated;
      } else {
        updated += chunks[i].length;
      }
      onProgress?.({
        done,
        total,
        batchIndex: i + 1,
        batchTotal: chunks.length,
      });
    }
    return { done, total, updated, batches: chunks.length };
  },
};
