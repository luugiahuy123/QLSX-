import productionApiClient from "./api/productionApiClient";
import type { LayoutCoefficient } from "@/types/models";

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

export interface GenerateFromSPreviewItem {
  item_code: string;
  old_coefficient?: number | string | null;
  new_coefficient: number | string;
  sources: string[];
}

export interface GenerateFromSPreviewResponse {
  to_create: GenerateFromSPreviewItem[];
  to_update: GenerateFromSPreviewItem[];
  errors: string[];
}

export interface GenerateFromSApplyResponse {
  created_count: number;
  updated_count: number;
  errors_count: number;
}

export const layoutCoefficientService = {
  list(params: Record<string, unknown> = {}) {
    return productionApiClient.get<
      LayoutCoefficient[] | { data: LayoutCoefficient[] }
    >("/layout-coefficients", { params });
  },
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<LayoutCoefficient[]> {
    const { data } = await this.list(params);
    return extractArray<LayoutCoefficient>(data);
  },
  create(payload: Record<string, unknown>) {
    return productionApiClient.post<LayoutCoefficient>(
      "/layout-coefficients",
      payload,
    );
  },
  update(id: number | string, payload: Record<string, unknown>) {
    return productionApiClient.put<LayoutCoefficient>(
      `/layout-coefficients/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/layout-coefficients/${id}`);
  },
  async calcCoefficient() {
    const { data } = await productionApiClient.post<{
      updated?: number;
      message?: string;
    }>("/layout-coefficients/calc-coefficient");
    return data;
  },
  async recalculate(payload: Record<string, unknown> = {}) {
    const { data } = await productionApiClient.post<{
      updated?: number;
      standard_area?: number;
      message?: string;
    }>("/layout-coefficients/recalculate", payload);
    return data;
  },
  async generateFromSAll() {
    const { data } = await productionApiClient.post(
      "/layout-coefficients/generate-from-s-db",
    );
    return data;
  },
  async generateFromSPreview() {
    const { data } =
      await productionApiClient.post<GenerateFromSPreviewResponse>(
        "/layout-coefficients/generate-from-s-db/preview",
      );
    return data;
  },
  async generateFromSApply() {
    const { data } =
      await productionApiClient.post<GenerateFromSApplyResponse>(
        "/layout-coefficients/generate-from-s-db/apply",
      );
    return data;
  },
};
