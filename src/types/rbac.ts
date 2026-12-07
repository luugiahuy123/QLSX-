export interface RbacModuleDto {
  id: string;
  code: string;
  name: string;
  isActive?: boolean | number;
  status?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface RbacModulePayload {
  code: string;
  name: string;
}

export interface RbacActionDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
}

export interface RbacPermissionDto {
  id: string;
  moduleId: string;
  moduleCode?: string | null;
  moduleName?: string | null;
  actionId: string;
  actionCode?: string | null;
  actionName?: string | null;
  code?: string | null;
  permissionCode?: string | null;
  name?: string | null;
  module?: RbacModuleDto | null;
  action?: RbacActionDto | null;
}

export interface RbacPermissionCreatePayload {
  moduleId: string;
  actionId: string;
}

export interface RbacRoleDto {
  id: string;
  code: string;
  name: string;
  isActive?: boolean | number;
  status?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface RbacRolePayload {
  code: string;
  name: string;
}

export interface RbacRolePermissionDto {
  id?: string;
  roleId: string;
  permissionId: string;
  moduleId?: string | null;
  moduleCode?: string | null;
  moduleName?: string | null;
  actionId?: string | null;
  actionCode?: string | null;
  actionName?: string | null;
  permissionCode?: string | null;
  permission?: RbacPermissionDto | null;
}

export interface RbacUpdateRoleModulePermissionsPayload {
  permissionIds: string[];
}

export interface RbacUserDto {
  employeeCode: string;
  displayName?: string | null;
  email?: string | null;
  username?: string | null;
  userId?: number | null;
  isSystemAdmin?: boolean;
}

export interface RbacUserRoleDto {
  id: string;
  employeeCode: string;
  displayName?: string | null;
  email?: string | null;
  username?: string | null;
  roleId?: string | null;
  roleCode?: string | null;
  roleName?: string | null;
  moduleId?: string | null;
  moduleCode?: string | null;
  moduleName?: string | null;
  role?: RbacRoleDto | null;
  module?: RbacModuleDto | null;
  createdAt?: string | null;
}

export interface RbacUserRoleFilter {
  employeeCode?: string;
  roleId?: string;
  moduleId?: string;
}

export interface RbacAssignUserRolesPayload {
  employeeCodes: string[];
  roleId?: string | null;
  moduleId?: string | null;
  confirmBulkScope: boolean;
}
