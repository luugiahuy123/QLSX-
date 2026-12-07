import qlsxApiClient from "./api/qlsxApiClient";
import type {
  RbacActionDto,
  RbacAssignUserRolesPayload,
  RbacModuleDto,
  RbacModulePayload,
  RbacPermissionCreatePayload,
  RbacPermissionDto,
  RbacRoleDto,
  RbacRolePayload,
  RbacRolePermissionDto,
  RbacUserDto,
  RbacUserRoleDto,
  RbacUserRoleFilter,
} from "@/types/rbac";

export function unwrapList<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of [
      "data",
      "items",
      "users",
      "modules",
      "roles",
      "actions",
      "permissions",
      "rolePermissions",
      "userRoles",
    ]) {
      if (Array.isArray(obj[key])) {
        return obj[key] as T[];
      }
    }
  }
  return [];
}

export const rbacService = {
  // ===== Modules =====
  async getModules(): Promise<RbacModuleDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/modules");
    return unwrapList<RbacModuleDto>(data);
  },

  createModule(payload: RbacModulePayload) {
    return qlsxApiClient.post<RbacModuleDto>("/rbac/modules", {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },

  updateModule(id: string, payload: RbacModulePayload) {
    return qlsxApiClient.put<RbacModuleDto>(`/rbac/modules/${id}`, {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },

  deactivateModule(id: string) {
    return qlsxApiClient.delete(`/rbac/modules/${id}`);
  },

  // ===== Actions & Permissions =====
  async getActions(): Promise<RbacActionDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/actions");
    return unwrapList<RbacActionDto>(data);
  },

  async getPermissions(moduleId?: string): Promise<RbacPermissionDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/permissions", {
      params: moduleId ? { moduleId } : undefined,
    });
    return unwrapList<RbacPermissionDto>(data);
  },

  createPermission(payload: RbacPermissionCreatePayload) {
    return qlsxApiClient.post<RbacPermissionDto>("/rbac/permissions", {
      moduleId: payload.moduleId,
      actionId: payload.actionId,
    });
  },

  // ===== Roles =====
  async getRoles(): Promise<RbacRoleDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/roles");
    return unwrapList<RbacRoleDto>(data);
  },

  createRole(payload: RbacRolePayload) {
    return qlsxApiClient.post<RbacRoleDto>("/rbac/roles", {
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
    });
  },

  updateRole(id: string, payload: RbacRolePayload) {
    return qlsxApiClient.put<RbacRoleDto>(`/rbac/roles/${id}`, {
      code: payload.code.trim().toUpperCase(),
      name: payload.name.trim(),
    });
  },

  deactivateRole(id: string) {
    return qlsxApiClient.delete(`/rbac/roles/${id}`);
  },

  // ===== Role Permissions =====
  async getRolePermissions(roleId: string): Promise<RbacRolePermissionDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/role-permissions", {
      params: { roleId },
    });
    return unwrapList<RbacRolePermissionDto>(data);
  },

  async getRoleModules(roleId: string): Promise<RbacModuleDto[]> {
    const { data } = await qlsxApiClient.get<unknown>(
      `/rbac/roles/${roleId}/modules`,
    );
    return unwrapList<RbacModuleDto>(data);
  },

  updateRoleModulePermissions(
    roleId: string,
    moduleId: string,
    permissionIds: string[],
  ) {
    return qlsxApiClient.put(
      `/rbac/roles/${roleId}/modules/${moduleId}/permissions`,
      { permissionIds },
    );
  },

  // ===== Users & User Roles (employeeCode-based) =====
  async getUsers(): Promise<RbacUserDto[]> {
    const { data } = await qlsxApiClient.get<unknown>("/rbac/users");
    return unwrapList<RbacUserDto>(data);
  },

  async getUserRoles(filters?: RbacUserRoleFilter): Promise<RbacUserRoleDto[]> {
    const params: Record<string, string> = {};
    if (filters?.employeeCode?.trim()) {
      params.employeeCode = filters.employeeCode.trim();
    }
    if (filters?.roleId?.trim()) {
      params.roleId = filters.roleId.trim();
    }
    if (filters?.moduleId?.trim()) {
      params.moduleId = filters.moduleId.trim();
    }
    const { data } = await qlsxApiClient.get<unknown>("/rbac/user-roles", {
      params: Object.keys(params).length > 0 ? params : undefined,
    });
    return unwrapList<RbacUserRoleDto>(data);
  },

  assignUserRoles(payload: RbacAssignUserRolesPayload) {
    return qlsxApiClient.post("/rbac/user-roles", {
      employeeCodes: payload.employeeCodes,
      roleId: payload.roleId ?? null,
      moduleId: payload.moduleId ?? null,
      confirmBulkScope: Boolean(payload.confirmBulkScope),
    });
  },

  revokeUserRole(id: string) {
    return qlsxApiClient.delete(`/rbac/user-roles/${id}`);
  },
};
