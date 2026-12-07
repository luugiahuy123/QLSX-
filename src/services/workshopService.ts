import qlsxApiClient from "./api/qlsxApiClient";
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
    return qlsxApiClient.get<Workshop[] | { data: Workshop[] }>("/workshops", {
      params,
    });
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Workshop[]> {
    const { data } = await this.list(params);
    return extractArray<Workshop>(data);
  },
  getById(id: string) {
    return qlsxApiClient.get<Workshop>(`/workshops/${id}`);
  },
  create(payload: { name: string; code: string }) {
    return qlsxApiClient.post<Workshop>("/workshops", {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },
  update(id: string, payload: { name: string; code: string }) {
    return qlsxApiClient.put<Workshop>(`/workshops/${id}`, {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },
  remove(id: string) {
    return qlsxApiClient.delete(`/workshops/${id}`);
  },
  toOptions(rows: Workshop[] = []) {
    return rows.map((r) => ({
      label: `${r.name} (${r.code})`,
      value: r.id,
      code: r.code,
    }));
  },
};
