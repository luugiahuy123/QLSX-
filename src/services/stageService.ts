import productionApiClient from "./api/productionApiClient";
import type { Stage } from "@/types/models";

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

export const stageService = {
  list(params: Record<string, unknown> = {}) {
    return productionApiClient.get<Stage[] | { data: Stage[] }>("/stages", {
      params,
    });
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Stage[]> {
    const { data } = await this.list(params);
    return extractArray<Stage>(data);
  },
  create(payload: { name: string; code: string; abbr?: string }) {
    return productionApiClient.post<Stage>("/stages", payload);
  },
  update(
    id: number | string,
    payload: { name: string; code: string; abbr?: string },
  ) {
    return productionApiClient.put<Stage>(`/stages/${id}`, payload);
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/stages/${id}`);
  },
  toOptions(rows: Stage[] = []) {
    return rows.map((r) => ({ label: r.name, value: r.id }));
  },
};
