import userApiClient from "./api/userApiClient";
import type { User } from "@/types/models";

export interface UserPayload {
  name: string;
  msnv: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  department_id?: number | null;
  position_id?: number | null;
  position_detail?: string | null;
  is_admin?: boolean;
  division?: string | null;
}

export const userService = {
  list(params: Record<string, unknown> = {}, signal?: AbortSignal) {
    return userApiClient.get<User[]>("/users", { params, signal });
  },
  show(id: number | string) {
    return userApiClient.get<User>(`/users/${id}`);
  },
  create(payload: UserPayload) {
    return userApiClient.post<{ user?: User } & User>("/users", payload);
  },
  update(id: number | string, payload: UserPayload) {
    return userApiClient.put<{ user?: User } & User>(`/users/${id}`, payload);
  },
  remove(id: number | string) {
    return userApiClient.delete(`/users/${id}`);
  },
  assignRole(id: number | string, roleIds: number[]) {
    return userApiClient.post(`/users/${id}/assign-role`, { role_ids: roleIds });
  },
  uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append("avatar", file);
    return userApiClient.post("/users/user/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  uploadSignature(file: File) {
    const formData = new FormData();
    formData.append("signature", file);
    return userApiClient.post("/users/user/signature", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
  findByName(name: string) {
    return userApiClient.get("/users/find-by-name", { params: { name } });
  },
  getLowerManagers() {
    return userApiClient.get("/managers");
  },
  batchGet(ids: number[] = []) {
    return userApiClient.get<User[]>("/users", {
      params: { ids: ids.join(",") },
    });
  },
  changePasswordFirstTime(payload: {
    password: string;
    password_confirmation: string;
  }) {
    return userApiClient.post("/change-password-first-time", payload);
  },
};
