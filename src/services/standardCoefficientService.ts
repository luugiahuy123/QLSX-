import qlsxApiClient from "./api/qlsxApiClient";
import type { StandardCoefficient } from "@/types/models";
import {
  extractFilenameFromContentDisposition,
  getContentDispositionHeader,
} from "@/utils/fileDownload";
import {
  buildHistoryQueryParams,
  normalizeCoefficientHistoryResponse,
  normalizeCoefficientImportResult,
  type CoefficientHistoryQueryParams,
  type CoefficientHistoryResponse,
  type CoefficientImportResult,
} from "./coefficientImportHistory";

function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return (data as { data: T[] }).data;
  }
  return [];
}

export const standardCoefficientService = {
  list(params: Record<string, unknown> = {}) {
    return qlsxApiClient.get<
      StandardCoefficient[] | { data: StandardCoefficient[] }
    >("/standard-coefficients", { params });
  },
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardCoefficient[]> {
    const { data } = await this.list(params);
    return extractArray<StandardCoefficient>(data);
  },
  getById(id: string) {
    return qlsxApiClient.get<StandardCoefficient>(
      `/standard-coefficients/${id}`,
    );
  },
  create(payload: { item_code: string; coefficient: number }) {
    return qlsxApiClient.post<StandardCoefficient>("/standard-coefficients", {
      item_code: payload.item_code.trim(),
      coefficient: Number(payload.coefficient),
    });
  },
  update(
    id: string,
    payload: { item_code?: string; coefficient?: number },
  ) {
    return qlsxApiClient.put<StandardCoefficient>(
      `/standard-coefficients/${id}`,
      {
        ...(payload.item_code !== undefined
          ? { item_code: payload.item_code.trim() }
          : {}),
        ...(payload.coefficient !== undefined
          ? { coefficient: Number(payload.coefficient) }
          : {}),
      },
    );
  },
  remove(id: string) {
    return qlsxApiClient.delete(`/standard-coefficients/${id}`);
  },
  async downloadImportTemplate(): Promise<{ blob: Blob; filename: string }> {
    const res = await qlsxApiClient.get<Blob>(
      "/standard-coefficients/import-template",
      {
        responseType: "blob",
        timeout: 60000,
      },
    );
    const filename = extractFilenameFromContentDisposition(
      getContentDispositionHeader(res.headers),
      "MauImportHeSoChuan.xlsx",
    );
    return { blob: res.data, filename };
  },
  async importExcel(file: File): Promise<CoefficientImportResult> {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await qlsxApiClient.post<unknown>(
      "/standard-coefficients/import-excel",
      formData,
      {
        timeout: 120000,
      },
    );
    return normalizeCoefficientImportResult(data);
  },
  async getHistory(
    params: CoefficientHistoryQueryParams = {},
  ): Promise<CoefficientHistoryResponse> {
    const { data } = await qlsxApiClient.get<unknown>(
      "/standard-coefficients/history",
      {
        params: buildHistoryQueryParams(params),
        timeout: 60000,
      },
    );
    return normalizeCoefficientHistoryResponse(
      data,
      params.page,
      params.per_page,
    );
  },
};
