import userApiClient from "./api/userApiClient";
import type { Department } from "@/types/models";

export interface DepartmentPayload {
  name: string;
  code: string;
  description?: string | null;
}

export const departmentService = {
  list(params: Record<string, unknown> = {}) {
    return userApiClient.get<Department[]>("/departments", { params });
  },
  create(payload: DepartmentPayload) {
    return userApiClient.post<{ department?: Department } & Department>(
      "/departments",
      payload,
    );
  },
  update(id: number | string, payload: DepartmentPayload) {
    return userApiClient.put<{ department?: Department } & Department>(
      `/departments/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return userApiClient.delete(`/departments/${id}`);
  },
  toOptions(rows: Department[] = []) {
    return rows.map((r) => ({ label: r.name, value: r.id }));
  },
};
