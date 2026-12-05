import userApiClient from "./api/userApiClient";
import type { UserModule } from "@/types/models";

export const moduleService = {
  list(params: Record<string, unknown> = {}) {
    return userApiClient.get<UserModule[]>("/modules", { params });
  },
  create(payload: { name: string; code: string; description?: string }) {
    return userApiClient.post<{ module?: UserModule } & UserModule>(
      "/modules",
      payload,
    );
  },
  update(
    id: number | string,
    payload: { name: string; code: string; description?: string },
  ) {
    return userApiClient.put<{ module?: UserModule } & UserModule>(
      `/modules/${id}`,
      payload,
    );
  },
  remove(id: number | string) {
    return userApiClient.delete(`/modules/${id}`);
  },
  toOptions(rows: UserModule[] = []) {
    return rows.map((m) => ({ label: m.name, value: m.id }));
  },
};
