import qlsxApiClient from "./api/qlsxApiClient";
import type { LayoutCoefficient } from "@/types/models";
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

export interface LayoutCoefficientRequest {
  item_code: string;
  L: number | null;
  W: number | null;
  H: number | null;
  coefficient: number | null;
}

export interface CalcCoefficientResponse {
  updated: number;
  message?: string;
}

export interface RecalculateLayoutResponse {
  updated: number;
  denominator_used?: number | null;
  message?: string;
}

export interface GenerateFromSPreviewItem {
  item_code: string;
  old_coefficient?: number | string | null;
  new_coefficient: number | string;
  sources: string[];
}

export interface GenerateFromSPreviewResponse {
  created_count?: number;
  updated_count?: number;
  errors_count?: number;
  to_create: GenerateFromSPreviewItem[];
  to_update: GenerateFromSPreviewItem[];
  errors: string[];
}

export interface GenerateFromSApplyResponse {
  created_count: number;
  updated_count: number;
  errors_count: number;
  applied?: number;
  errors?: string[];
}

function buildPayload(
  payload: LayoutCoefficientRequest,
): LayoutCoefficientRequest {
  return {
    item_code: String(payload.item_code ?? "").trim(),
    L: payload.L ?? null,
    W: payload.W ?? null,
    H: payload.H ?? null,
    coefficient: payload.coefficient ?? null,
  };
}

export const layoutCoefficientService = {
  list(params: Record<string, unknown> = {}) {
    return qlsxApiClient.get<
      LayoutCoefficient[] | { data: LayoutCoefficient[] }
    >("/layout-coefficients", { params });
  },

  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<LayoutCoefficient[]> {
    const { data } = await this.list(params);
    return extractArray<LayoutCoefficient>(data);
  },

  async getById(id: string): Promise<LayoutCoefficient> {
    const { data } = await qlsxApiClient.get<LayoutCoefficient>(
      `/layout-coefficients/${id}`,
    );
    return data;
  },

  create(payload: LayoutCoefficientRequest) {
    return qlsxApiClient.post<LayoutCoefficient>(
      "/layout-coefficients",
      buildPayload(payload),
    );
  },

  update(id: string, payload: LayoutCoefficientRequest) {
    return qlsxApiClient.put<LayoutCoefficient>(
      `/layout-coefficients/${id}`,
      buildPayload(payload),
    );
  },

  remove(id: string) {
    return qlsxApiClient.delete(`/layout-coefficients/${id}`);
  },

  async calcCoefficient(): Promise<CalcCoefficientResponse> {
    const { data } = await qlsxApiClient.post<CalcCoefficientResponse>(
      "/layout-coefficients/calc-coefficient",
    );
    return data;
  },

  async recalculate(): Promise<RecalculateLayoutResponse> {
    const { data } = await qlsxApiClient.post<RecalculateLayoutResponse>(
      "/layout-coefficients/recalculate",
    );
    return data;
  },

  async generateFromSPreview(): Promise<GenerateFromSPreviewResponse> {
    const { data } = await qlsxApiClient.post<GenerateFromSPreviewResponse>(
      "/layout-coefficients/generate-from-s-db/preview",
    );
    return data;
  },

  async generateFromSApply(): Promise<GenerateFromSApplyResponse> {
    const { data } = await qlsxApiClient.post<GenerateFromSApplyResponse>(
      "/layout-coefficients/generate-from-s-db/apply",
    );
    return data;
  },

  async downloadImportTemplate(): Promise<{ blob: Blob; filename: string }> {
    const res = await qlsxApiClient.get<Blob>(
      "/layout-coefficients/import-template",
      {
        responseType: "blob",
        timeout: 60000,
      },
    );
    const filename = extractFilenameFromContentDisposition(
      getContentDispositionHeader(res.headers),
      "MauImportHeSoLayout.xlsx",
    );
    return { blob: res.data, filename };
  },

  async importExcel(file: File): Promise<CoefficientImportResult> {
    const formData = new FormData();
    formData.append("file", file);
    const { data } = await qlsxApiClient.post<unknown>(
      "/layout-coefficients/import-excel",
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
      "/layout-coefficients/history",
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
