import productionApiClient from "./api/productionApiClient";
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
    return productionApiClient.get<Team[] | { data: Team[] }>("/teams", {
      params,
    });
  },
  async listAll(params: Record<string, unknown> = {}): Promise<Team[]> {
    const { data } = await this.list(params);
    return extractArray<Team>(data);
  },
  create(payload: { name: string; code: string; workshop_id: number }) {
    return productionApiClient.post<Team>("/teams", payload);
  },
  update(
    id: number | string,
    payload: { name?: string; code?: string; workshop_id?: number },
  ) {
    return productionApiClient.put<Team>(`/teams/${id}`, payload);
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/teams/${id}`);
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
