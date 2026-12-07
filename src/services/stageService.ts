import qlsxApiClient from "./api/qlsxApiClient";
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
    return qlsxApiClient.get<Stage[] | { data: Stage[] }>("/stages", {
      params,
    });
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Stage[]> {
    const { data } = await this.list(params);
    return extractArray<Stage>(data);
  },
  getById(id: string) {
    return qlsxApiClient.get<Stage>(`/stages/${id}`);
  },
  create(payload: { name: string; code: string }) {
    return qlsxApiClient.post<Stage>("/stages", {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },
  update(id: string, payload: { name?: string; code?: string }) {
    return qlsxApiClient.put<Stage>(`/stages/${id}`, {
      ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
    });
  },
  remove(id: string) {
    return qlsxApiClient.delete(`/stages/${id}`);
  },
  toOptions(rows: Stage[] = []) {
    return rows.map((r) => ({ label: r.name, value: r.id }));
  },
};
