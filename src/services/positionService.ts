import userApiClient from "./api/userApiClient";
import type { Position } from "@/types/models";

export const positionService = {
  list(params: Record<string, unknown> = {}) {
    return userApiClient.get<Position[]>("/positions", { params });
  },
  create(payload: { name: string }) {
    return userApiClient.post<{ position?: Position } & Position>(
      "/positions",
      payload,
    );
  },
  update(id: number | string, payload: { name: string }) {
    return userApiClient.put<{ position?: Position } & Position>(
      `/positions/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return userApiClient.delete(`/positions/${id}`);
  },
  toOptions(rows: Position[] = []) {
    return rows.map((r) => ({ label: r.name, value: r.id }));
  },
};
