import productionApiClient from "./api/productionApiClient";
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

export const standardProductAreaService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardProductArea[]> {
    const { data } = await productionApiClient.get<
      StandardProductArea[] | { data: StandardProductArea[] }
    >("/standard-product-areas", { params });
    return extractArray<StandardProductArea>(data);
  },
  async get(id: number | string) {
    const { data } = await productionApiClient.get<StandardProductArea>(
      `/standard-product-areas/${id}`,
    );
    return data;
  },
  async getSelected() {
    const { data } = await productionApiClient.get<StandardProductArea | null>(
      "/standard-product-areas/selected",
    );
    return data ?? null;
  },
  async create(payload: { standard_area: number }) {
    const { data } = await productionApiClient.post<StandardProductArea>(
      "/standard-product-areas",
      payload,
    );
    return data;
  },
  async update(
    id: number | string,
    payload: { standard_area: number; is_selected?: boolean | number },
  ) {
    const { data } = await productionApiClient.put<StandardProductArea>(
      `/standard-product-areas/${id}`,
      payload,
    );
    return data;
  },
  async select(id: number | string) {
    const { data } = await productionApiClient.put<StandardProductArea>(
      `/standard-product-areas/${id}/select`,
    );
    return data;
  },
  async remove(id: number | string) {
    const { data } = await productionApiClient.delete(
      `/standard-product-areas/${id}`,
    );
    return data;
  },
};
