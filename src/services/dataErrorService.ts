import productionApiClient from "./api/productionApiClient";
import type { DataErrorRecord, PaginatedResponse } from "@/types/models";

export const dataErrorService = {
  list(params: Record<string, unknown> = {}) {
    return productionApiClient.get<
      DataErrorRecord[] | PaginatedResponse<DataErrorRecord>
    >("/data-errors", { params });
  },
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<DataErrorRecord[]> {
    const cleanParams = { ...params };
    const requestedPageSize = cleanParams.per_page;
    const requestedPage = cleanParams.page;
    delete cleanParams.page;
    delete cleanParams.per_page;

    const pageSize = Math.max(1, Number(requestedPageSize) || 500);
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
  create(payload: Record<string, unknown>) {
    return productionApiClient.post<DataErrorRecord>("/data-errors", payload);
  },
  get(id: number | string) {
    return productionApiClient.get<DataErrorRecord>(`/data-errors/${id}`);
  },
  update(id: number | string, payload: Record<string, unknown>) {
    return productionApiClient.put<DataErrorRecord>(
      `/data-errors/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/data-errors/${id}`);
  },
  bulkInsert(rows: Record<string, unknown>[] = []) {
    return productionApiClient.post("/data-errors/bulk-insert", { rows });
  },
  recalculateConvertedQty(params: Record<string, unknown> = {}) {
    return productionApiClient.post(
      "/data-errors/recalculate-converted-qty",
      params,
    );
  },
};
