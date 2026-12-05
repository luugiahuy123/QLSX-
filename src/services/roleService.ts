import userApiClient from "./api/userApiClient";
import type { Role } from "@/types/models";

export const roleService = {
  list(params: Record<string, unknown> = {}) {
    return userApiClient.get<Role[]>("/roles", { params });
  },
  create(payload: { name: string; code: string }) {
    return userApiClient.post<{ role?: Role } & Role>("/roles", payload);
  },
  update(id: number | string, payload: { name: string; code: string }) {
    return userApiClient.put<{ role?: Role } & Role>(`/roles/${id}`, payload);
  },
  remove(id: number | string) {
    return userApiClient.delete(`/roles/${id}`);
  },
  toOptions(rows: Role[] = []) {
    return rows.map((r) => ({ label: r.name, value: r.id }));
  },
};
