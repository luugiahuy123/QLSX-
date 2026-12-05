import userApiClient from "./api/userApiClient";
import type { User, UserModule, UserModuleWithRoles } from "@/types/models";

export interface LoginPayload {
  email: string;
  password: string;
  remember?: boolean;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
}

export const authService = {
  login(data: LoginPayload) {
    return userApiClient.post<{
      token?: string;
      access_token?: string;
      user?: User;
    }>("/login", data);
  },
  logout() {
    return userApiClient.post("/logout");
  },
  changePassword(data: ChangePasswordPayload) {
    return userApiClient.post("/change-password", data);
  },
  sendResetLink(data: { email: string }) {
    return userApiClient.post("/forgot-password", data);
  },
  resetPassword(data: Record<string, unknown>) {
    return userApiClient.post("/reset-password", data);
  },
  refresh() {
    return userApiClient.post("/refresh");
  },
  me() {
    return userApiClient.get<User>("/me");
  },
  meModules() {
    return userApiClient.get<UserModule[]>("/me/modules");
  },
  meModulesWithRoles() {
    return userApiClient.get<UserModuleWithRoles[]>("/me/modules-with-roles");
  },
};
