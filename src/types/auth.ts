export type AuthDeviceType = "WEB" | "PC_WEB" | "MOBILE_WEB" | "MOBILE_APP";

export interface LoginRequest {
  usernameOrEmail: string;
  password: string;
  applicationCode: string;
  deviceType: AuthDeviceType;
}

export interface AuthCompanyDto {
  companyId?: number;
  companyCode?: string | null;
  companyName?: string | null;
  isDefault?: boolean;
  [key: string]: unknown;
}

export interface AuthUserInfoDto {
  userId: number;
  employeeCode?: string | null;
  employee_code?: string | null;
  employeeRef?: string | null;
  employee_ref?: string | null;
  msnv?: string | null;
  displayName?: string | null;
  email?: string | null;
  isSystemAdmin?: boolean;
  activeCompanyId?: number | null;
  activeCompanyCode?: string | null;
  activeCompanyName?: string | null;
  active_company_id?: number | null;
  active_company_code?: string | null;
  companies?: AuthCompanyDto[] | null;
}

export type AuthFlowStatus =
  | "OTP_REQUIRED"
  | "PASSKEY_REQUIRED"
  | "LOGIN_SUCCESS"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_LOCKED"
  | "APPLICATION_ACCESS_DENIED"
  | string;

export interface LoginResponseDto {
  status?: AuthFlowStatus | null;
  loginSessionId?: string | null;
  message?: string | null;
  requiredSecondFactor?: "OTP" | "PASSKEY" | "NONE" | string | null;
  deviceType?: string | null;
  expiresInSeconds?: number;
  user?: AuthUserInfoDto | null;
  permissions?: unknown[];
  companies?: AuthCompanyDto[];
}

export interface VerifyOtpRequest {
  loginSessionId: string;
  otp: string;
}

export interface VerifyOtpResponseDto {
  status?: AuthFlowStatus | null;
  message?: string | null;
  expiresInSeconds?: number;
  user?: AuthUserInfoDto | null;
  hasPasskey?: boolean;
  shouldPromptPasskeyRegistration?: boolean;
  permissions?: unknown[];
  companies?: AuthCompanyDto[];
}

export interface RefreshTokenResponseDto {
  expiresInSeconds?: number;
  user?: AuthUserInfoDto | null;
  permissions?: unknown[];
  companies?: AuthCompanyDto[];
}

export interface CentralRoleDto {
  id?: string;
  roleId?: string;
  code?: string | null;
  roleCode?: string | null;
  name?: string | null;
  roleName?: string | null;
  moduleId?: string | null;
  [key: string]: unknown;
}

export interface CentralPermissionDto {
  id?: string;
  moduleId?: string;
  actionId?: string;
  code?: string | null;
  permissionCode?: string | null;
  name?: string | null;
  menuId?: string;
  menuActionId?: string;
  [key: string]: unknown;
}

export interface CentralMenuDto {
  id?: string;
  code?: string | null;
  name?: string | null;
  path?: string | null;
  [key: string]: unknown;
}

export interface CentralAuthorization {
  userId: number;
  employeeCode?: string | null;
  displayName?: string | null;
  applicationId: number;
  applicationCode?: string | null;
  companyId?: number | null;
  isSystemAdmin: boolean;
  hasFullAccess?: boolean;
  roles?: CentralRoleDto[] | string[] | unknown;
  permissions?: CentralPermissionDto[] | unknown;
  permissionCodes?: string[] | null;
  menus?: CentralMenuDto[] | unknown;
}
