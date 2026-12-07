import qlsxApiClient from "./api/qlsxApiClient";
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
};
