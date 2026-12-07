import qlsxApiClient from "./api/qlsxApiClient";
import type { Team } from "@/types/models";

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

export const teamService = {
  list(params: Record<string, unknown> = {}) {
    return qlsxApiClient.get<Team[] | { data: Team[] }>("/teams", {
      params,
    });
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Team[]> {
    const { data } = await this.list(params);
    return extractArray<Team>(data);
  },
  getById(id: string) {
    return qlsxApiClient.get<Team>(`/teams/${id}`);
  },
  create(payload: { name: string; code: string; workshop_id: string }) {
    return qlsxApiClient.post<Team>("/teams", {
      code: payload.code.trim(),
      name: payload.name.trim(),
      workshop_id: payload.workshop_id,
    });
  },
  update(
    id: string,
    payload: { name?: string; code?: string; workshop_id?: string },
  ) {
    return qlsxApiClient.put<Team>(`/teams/${id}`, {
      ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
      ...(payload.workshop_id !== undefined
        ? { workshop_id: payload.workshop_id }
        : {}),
    });
  },
  remove(id: string) {
    return qlsxApiClient.delete(`/teams/${id}`);
  },
  toOptions(rows: Team[] = []) {
    return rows.map((r) => ({
      label: `${r.name} (${r.code})`,
      value: r.id,
      code: r.code,
      workshop_id: r.workshop_id,
    }));
  },
};
