export interface CoefficientImportErrorItem {
  row_number: number | null;
  item_code: string;
  reason: string;
}

export interface CoefficientImportResult {
  ok?: boolean;
  message?: string;
  import_batch_id?: string | null;
  total_rows: number;
  success_count: number;
  failed_count: number;
  errors: CoefficientImportErrorItem[];
}

export interface CoefficientHistoryQueryParams {
  coefficient_id?: string;
  item_code?: string;
  action?: string;
  source?: string;
  import_batch_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
}

export interface CoefficientHistoryItem {
  id: string;
  coefficient_id?: string | null;
  item_code: string;
  action: string;
  source?: string | null;
  performed_by?: string | null;
  performed_by_user_id?: number | string | null;
  performed_at?: string | null;
  before_values?: Record<string, unknown> | null;
  after_values?: Record<string, unknown> | null;
  changed_fields?: string[] | null;
  excel_row?: number | null;
  import_batch_id?: string | null;
  note?: string | null;
}

export interface CoefficientHistoryResponse {
  data: CoefficientHistoryItem[];
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

function toFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function toNonEmptyString(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  return s || null;
}

function parseValueRecord(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return null;
}

export function buildHistoryQueryParams(
  params: CoefficientHistoryQueryParams = {},
): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  if (params.coefficient_id?.trim()) {
    query.coefficient_id = params.coefficient_id.trim();
  }
  if (params.item_code?.trim()) {
    query.item_code = params.item_code.trim();
  }
  if (params.action?.trim()) {
    query.action = params.action.trim();
  }
  if (params.source?.trim()) {
    query.source = params.source.trim();
  }
  if (params.import_batch_id?.trim()) {
    query.import_batch_id = params.import_batch_id.trim();
  }
  if (params.date_from?.trim()) {
    query.date_from = params.date_from.trim();
  }
  if (params.date_to?.trim()) {
    query.date_to = params.date_to.trim();
  }
  if (params.page !== undefined && Number.isFinite(params.page)) {
    query.page = Math.max(1, Math.trunc(params.page));
  }
  if (params.per_page !== undefined && Number.isFinite(params.per_page)) {
    query.per_page = Math.max(1, Math.trunc(params.per_page));
  }
  return query;
}

export function normalizeCoefficientImportResult(
  raw: unknown,
): CoefficientImportResult {
  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const payload =
    obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? (obj.data as Record<string, unknown>)
      : obj;

  const rawErrors = Array.isArray(payload.errors)
    ? payload.errors
    : Array.isArray(payload.failed_rows)
      ? payload.failed_rows
      : Array.isArray(payload.error_rows)
        ? payload.error_rows
        : [];

  const errors: CoefficientImportErrorItem[] = rawErrors.map((item) => {
    if (typeof item === "string") {
      return { row_number: null, item_code: "", reason: item };
    }
    const row =
      item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const rowNum =
      toFiniteNumber(row.row_number) ??
      toFiniteNumber(row.excel_row) ??
      toFiniteNumber(row.row);
    const itemCode =
      toNonEmptyString(row.item_code ?? row.itemCode ?? row.code) ?? "";
    const reasonText =
      toNonEmptyString(row.reason ?? row.error ?? row.message) ??
      (Array.isArray(row.errors)
        ? row.errors
            .map((e) => String(e ?? "").trim())
            .filter(Boolean)
            .join("; ")
        : "Dữ liệu không hợp lệ");
    return {
      row_number: rowNum,
      item_code: itemCode,
      reason: reasonText || "Dữ liệu không hợp lệ",
    };
  });

  const successCount =
    toFiniteNumber(
      payload.success_count ??
        payload.imported_count ??
        payload.created_count ??
        payload.inserted_count,
    ) ?? 0;
  const failedCount =
    toFiniteNumber(payload.failed_count ?? payload.error_count) ??
    errors.length;
  const totalRows =
    toFiniteNumber(payload.total_rows ?? payload.total) ??
    successCount + failedCount;

  return {
    ok: typeof payload.ok === "boolean" ? payload.ok : failedCount === 0,
    message: toNonEmptyString(payload.message) ?? undefined,
    import_batch_id: toNonEmptyString(payload.import_batch_id),
    total_rows: totalRows,
    success_count: successCount,
    failed_count: failedCount,
    errors,
  };
}

export function normalizeCoefficientHistoryResponse(
  raw: unknown,
  fallbackPage = 1,
  fallbackPerPage = 20,
): CoefficientHistoryResponse {
  if (Array.isArray(raw)) {
    const items = raw.map((item, idx) => normalizeHistoryItem(item, idx));
    return {
      data: items,
      current_page: fallbackPage,
      per_page: fallbackPerPage,
      total: items.length,
      last_page: Math.max(1, Math.ceil(items.length / Math.max(1, fallbackPerPage))),
    };
  }

  const obj =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const meta =
    obj.meta && typeof obj.meta === "object"
      ? (obj.meta as Record<string, unknown>)
      : {};

  const rawList = Array.isArray(obj.data)
    ? obj.data
    : Array.isArray(obj.items)
      ? obj.items
      : [];

  const items = rawList.map((item, idx) => normalizeHistoryItem(item, idx));
  const currentPage =
    toFiniteNumber(obj.current_page ?? meta.current_page) ?? fallbackPage;
  const perPage =
    toFiniteNumber(obj.per_page ?? meta.per_page) ?? fallbackPerPage;
  const total = toFiniteNumber(obj.total ?? meta.total) ?? items.length;
  const lastPage =
    toFiniteNumber(obj.last_page ?? meta.last_page) ??
    Math.max(1, Math.ceil(total / Math.max(1, perPage)));

  return {
    data: items,
    current_page: currentPage,
    per_page: perPage,
    total,
    last_page: lastPage,
  };
}

function normalizeHistoryItem(
  raw: unknown,
  idx: number,
): CoefficientHistoryItem {
  const row =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const changedFields = Array.isArray(row.changed_fields)
    ? row.changed_fields.map((f) => String(f ?? "").trim()).filter(Boolean)
    : null;

  return {
    id: String(row.id ?? `history-${idx}`),
    coefficient_id: toNonEmptyString(
      row.coefficient_id ?? row.standard_coefficient_id ?? row.layout_coefficient_id,
    ),
    item_code: toNonEmptyString(row.item_code ?? row.itemCode) ?? "",
    action: toNonEmptyString(row.action) ?? "",
    source: toNonEmptyString(row.source),
    performed_by: toNonEmptyString(
      row.performed_by ??
        row.performed_by_name ??
        row.actor_name ??
        row.created_by_name ??
        row.user_name,
    ),
    performed_by_user_id:
      (row.performed_by_user_id as number | string | null | undefined) ?? null,
    performed_at: toNonEmptyString(
      row.performed_at ?? row.created_at ?? row.timestamp,
    ),
    before_values: parseValueRecord(
      row.before_values ?? row.old_values ?? row.previous_values,
    ),
    after_values: parseValueRecord(
      row.after_values ?? row.new_values ?? row.current_values,
    ),
    changed_fields: changedFields,
    excel_row: toFiniteNumber(
      row.excel_row ?? row.row_number ?? row.source_row,
    ),
    import_batch_id: toNonEmptyString(row.import_batch_id),
    note: toNonEmptyString(row.note ?? row.reason ?? row.description),
  };
}
