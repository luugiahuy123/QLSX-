import qlsxApiClient from "./api/qlsxApiClient";
import type { StandardProductArea } from "@/types/models";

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

export interface StandardProductAreaPayload {
  standard_area?: number | null;
  is_selected?: boolean;
}

export const standardProductAreaService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardProductArea[]> {
    const { data } = await qlsxApiClient.get<
      StandardProductArea[] | { data: StandardProductArea[] }
    >("/standard-product-areas", { params });
    return extractArray<StandardProductArea>(data);
  },

  async getSelected(): Promise<StandardProductArea | null> {
    const { data } = await qlsxApiClient.get<StandardProductArea | null>(
      "/standard-product-areas/selected",
    );
    return data ?? null;
  },

  async getById(id: string): Promise<StandardProductArea> {
    const { data } = await qlsxApiClient.get<StandardProductArea>(
      `/standard-product-areas/${id}`,
    );
    return data;
  },

  async get(id: string): Promise<StandardProductArea> {
    return this.getById(id);
  },

  async create(
    payload: StandardProductAreaPayload,
  ): Promise<StandardProductArea> {
    const body = {
      standard_area:
        payload.standard_area === null || payload.standard_area === undefined
          ? null
          : Number(payload.standard_area),
      is_selected: Boolean(payload.is_selected ?? false),
    };
    const { data } = await qlsxApiClient.post<StandardProductArea>(
      "/standard-product-areas",
      body,
    );
    return data;
  },

  async update(
    id: string,
    payload: StandardProductAreaPayload,
  ): Promise<StandardProductArea> {
    const body: StandardProductAreaPayload = {};
    if ("standard_area" in payload && payload.standard_area !== undefined) {
      body.standard_area =
        payload.standard_area === null ? null : Number(payload.standard_area);
    }
    if ("is_selected" in payload && payload.is_selected !== undefined) {
      body.is_selected = Boolean(payload.is_selected);
    }
    const { data } = await qlsxApiClient.put<StandardProductArea>(
      `/standard-product-areas/${id}`,
      body,
    );
    return data;
  },

  async select(id: string): Promise<StandardProductArea> {
    const { data } = await qlsxApiClient.put<StandardProductArea>(
      `/standard-product-areas/${id}/select`,
    );
    return data;
  },

  async remove(id: string): Promise<{ message?: string }> {
    const { data } = await qlsxApiClient.delete<{ message?: string }>(
      `/standard-product-areas/${id}`,
    );
    return data;
  },
};
