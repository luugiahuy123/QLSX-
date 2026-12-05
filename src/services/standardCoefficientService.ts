import productionApiClient from "./api/productionApiClient";
import type { StandardCoefficient } from "@/types/models";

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
    return productionApiClient.get<
      StandardCoefficient[] | { data: StandardCoefficient[] }
    >("/standard-coefficients", { params });
  },
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardCoefficient[]> {
    const { data } = await this.list(params);
    return extractArray<StandardCoefficient>(data);
  },
  create(payload: { item_code: string; coefficient: number }) {
    return productionApiClient.post<StandardCoefficient>(
      "/standard-coefficients",
      payload,
    );
  },
  update(
    id: number | string,
    payload: { item_code: string; coefficient: number },
  ) {
    return productionApiClient.put<StandardCoefficient>(
      `/standard-coefficients/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/standard-coefficients/${id}`);
  },
};
