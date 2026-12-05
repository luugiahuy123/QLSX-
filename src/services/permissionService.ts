import userApiClient from "./api/userApiClient";
import type {
  ActionItem,
  PermissionItem,
  RolePermissionRecord,
  UserModule,
  UserRoleRecord,
} from "@/types/models";

export const permissionService = {
  listActions(params: Record<string, unknown> = {}) {
    return userApiClient.get<ActionItem[]>("/actions", { params });
  },
  list(params: Record<string, unknown> = {}) {
    return userApiClient.get<PermissionItem[]>("/permissions", { params });
  },
  create(payload: Record<string, unknown>) {
    return userApiClient.post("/permissions", payload);
  },
  permissionsByModule(moduleId: number | string) {
    return userApiClient.get<PermissionItem[]>(
      `/permissions/by-module/${moduleId}`,
    );
  },
  rolePermissions(params: Record<string, unknown> = {}) {
    return userApiClient.get<RolePermissionRecord[]>("/role-permissions", {
      params,
    });
  },
  assignPermissions(roleId: number, permissionIds: number[]) {
    return userApiClient.post("/role-permissions", { roleId, permissionIds });
  },
  updateRolePermission(
    roleId: number,
    moduleId: number,
    permissionIds: number[] = [],
  ) {
    return userApiClient.post("/permissions/update-role-permission", {
      roleId,
      moduleId,
      permissionIds: Array.isArray(permissionIds) ? permissionIds : [],
    });
  },
  listUserRoles(params: Record<string, unknown> = {}) {
    return userApiClient.get<UserRoleRecord[]>("/user-roles", { params });
  },
  addUserRole(
    user_id: number,
    role_id: number,
    module_id: number | null = null,
  ) {
    return userApiClient.post("/add-user-roles", {
      user_id,
      role_id,
      module_id,
    });
  },
  removeUserRole(id: number | string) {
    return userApiClient.delete(`/user-roles/${id}`);
  },
  roleModules(roleId: number | string) {
    return userApiClient.get<UserModule[]>(`/roles/${roleId}/modules`);
  },
};
