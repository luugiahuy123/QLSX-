import productionApiClient from "./api/productionApiClient";
import type { PaginatedResponse, ProductivityEntry } from "@/types/models";

export interface SaveCalcsPayload {
  qty_actual: number | null;
  qty_standard_product: number | null;
  qty_layout_output: number | null;
}

export interface SaveCalcsBulkRow extends SaveCalcsPayload {
  id: number;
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

export const productivityEntryService = {
  list(params: Record<string, unknown> = {}) {
    return productionApiClient.get<
      ProductivityEntry[] | PaginatedResponse<ProductivityEntry>
    >("/productivity-entries", { params });
  },
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<ProductivityEntry[]> {
    const { data } = await this.list(params);
    if (Array.isArray(data)) return data;
    if (data && typeof data === "object" && Array.isArray(data.data)) {
      return data.data;
    }
    return [];
  },
  create(payload: Record<string, unknown>) {
    return productionApiClient.post<ProductivityEntry>(
      "/productivity-entries",
      payload,
    );
  },
  update(id: number | string, payload: Record<string, unknown>) {
    return productionApiClient.put<ProductivityEntry>(
      `/productivity-entries/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/productivity-entries/${id}`);
  },
  bulkInsert(payload: { rows: Record<string, unknown>[] }) {
    return productionApiClient.post("/productivity-entries/bulk-insert", payload);
  },
  saveCalcs(id: number | string, payload: Partial<SaveCalcsPayload> = {}) {
    return productionApiClient.post(`/productivity-entries/${id}/save-calcs`, {
      qty_actual: payload.qty_actual ?? null,
      qty_standard_product: payload.qty_standard_product ?? null,
      qty_layout_output: payload.qty_layout_output ?? null,
    });
  },
  saveCalcsBulk(rows: SaveCalcsBulkRow[] = []) {
    return productionApiClient.post(
      "/productivity-entries/save-calcs-bulk",
      { rows },
      { timeout: 60000 },
    );
  },
  async saveCalcsBulkChunked(
    rows: SaveCalcsBulkRow[] = [],
    chunkSize = 300,
    onProgress?: (p: BulkProgress) => void,
  ) {
    const chunks = chunkArray(rows, chunkSize);
    let done = 0;
    const total = rows.length;
    for (let i = 0; i < chunks.length; i++) {
      await this.saveCalcsBulk(chunks[i]);
      done += chunks[i].length;
      onProgress?.({
        done,
        total,
        batchIndex: i + 1,
        batchTotal: chunks.length,
      });
    }
    return { done, total, batches: chunks.length };
  },
};
