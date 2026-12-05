import productionApiClient from "./api/productionApiClient";
import type { Workshop } from "@/types/models";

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

export const workshopService = {
  list(params: Record<string, unknown> = {}) {
    return productionApiClient.get<Workshop[] | { data: Workshop[] }>(
      "/workshops",
      { params },
    );
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Workshop[]> {
    const { data } = await this.list(params);
    return extractArray<Workshop>(data);
  },
  create(payload: { name: string; code: string }) {
    return productionApiClient.post<Workshop>("/workshops", payload);
  },
  update(id: number | string, payload: { name: string; code: string }) {
    return productionApiClient.put<Workshop>(`/workshops/${id}`, payload);
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/workshops/${id}`);
  },
  toOptions(rows: Workshop[] = []) {
    return rows.map((r) => ({
      label: `${r.name} (${r.code})`,
      value: r.id,
      code: r.code,
    }));
  },
};
