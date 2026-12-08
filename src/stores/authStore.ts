import { create } from "zustand";
import { queryClient } from "@/app/queryClient";
import { authService } from "@/services/authService";
import { clearQlsxCsrfToken } from "@/services/api/qlsxApiClient";
import { purgeLegacyAuthStorage } from "@/services/api/userApiClient";
import type { AuthUserInfoDto, CentralAuthorization } from "@/types/auth";
import type { Role, User } from "@/types/models";

export function isAdminFlag(v: unknown): boolean {
  return v === true || v === 1 || v === "1";
}

export function isFirstPasswordNotChanged(v: unknown): boolean {
  return v === 0 || v === "0" || v === false;
}

export function resolveFullAccess(
  authUser: AuthUserInfoDto | null | undefined,
  authorization: CentralAuthorization | null | undefined,
): boolean {
  if (typeof authorization?.hasFullAccess === "boolean") {
    return authorization.hasFullAccess;
  }
  return Boolean(authorization?.isSystemAdmin || authUser?.isSystemAdmin);
}

export function normalizeRoles(rawRoles: unknown): Role[] {
  if (!Array.isArray(rawRoles)) return [];

  const result: Role[] = [];
  rawRoles.forEach((item, index) => {
    if (typeof item === "string") {
      const val = item.trim();
      if (val) {
        result.push({ id: val, code: val, name: val });
      }
      return;
    }

    if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const code = String(obj.code ?? obj.roleCode ?? obj.name ?? obj.roleName ?? "").trim();
      const name = String(obj.name ?? obj.roleName ?? obj.code ?? obj.roleCode ?? "").trim();
      const rawId = obj.id ?? obj.roleId;
      const id =
        typeof rawId === "string" && rawId.trim()
          ? rawId.trim()
          : rawId != null && String(rawId).trim()
            ? String(rawId).trim()
            : code || name || String(index + 1);

      if (code || name) {
        result.push({ id, code: code || name, name: name || code });
      }
    }
  });

  return result;
}

export function extractPermissionCodes(
  authorization: CentralAuthorization | null | undefined,
): string[] {
  if (!authorization) return [];
  const codes = new Set<string>();

  if (Array.isArray(authorization.permissionCodes)) {
    for (const c of authorization.permissionCodes) {
      const clean = String(c ?? "").trim();
      if (clean) codes.add(clean);
    }
  }

  if (Array.isArray(authorization.permissions)) {
    for (const item of authorization.permissions) {
      if (typeof item === "string") {
        const clean = item.trim();
        if (clean) codes.add(clean);
      } else if (item && typeof item === "object") {
        const obj = item as Record<string, unknown>;
        const clean = String(
          obj.code ?? obj.permissionCode ?? obj.name ?? "",
        ).trim();
        if (clean) codes.add(clean);
      }
    }
  }

  return Array.from(codes);
}

export function mapAuthToUser(
  authUser: AuthUserInfoDto,
  authorization: CentralAuthorization | null,
): User {
  const roles = normalizeRoles(authorization?.roles);
  const msnv =
    authorization?.employeeCode ||
    authUser.msnv ||
    authUser.employeeCode ||
    authUser.employee_code ||
    authUser.employeeRef ||
    authUser.employee_ref ||
    "";
  const displayName =
    authorization?.displayName ||
    authUser.displayName ||
    authUser.email ||
    msnv ||
    `User #${authUser.userId}`;
  const isAdmin = resolveFullAccess(authUser, authorization);

  return {
    id: authUser.userId,
    name: displayName,
    full_name: authorization?.displayName ?? authUser.displayName ?? undefined,
    msnv: msnv || undefined,
    email: authUser.email || "",
    is_admin: isAdmin,
    roles,
  };
}

interface AuthState {
  isAuthenticated: boolean;
  sessionChecked: boolean;
  meLoaded: boolean;
  authUser: AuthUserInfoDto | null;
  authorization: CentralAuthorization | null;
  testAuthResult: unknown | null;
  user: User | null;
  rolesList: Role[];
  permissionCodeList: string[];

  hydrateSession: (opts?: { force?: boolean }) => Promise<boolean>;
  verifyAndLoadSessionAfterLogin: () => Promise<void>;
  setUser: (user: User | null) => void;
  patchUser: (partial: Partial<User>) => void;
  logout: () => void;

  isAdmin: () => boolean;
  hasFullAccess: () => boolean;
  hasPermission: (code: string) => boolean;
  hasRole: (codeOrName: string) => boolean;
  hasModule: (codeOrId: string) => boolean;
  permissionCodes: () => string[];
  roles: () => Role[];
}

const EMPTY_ROLES: Role[] = [];
const EMPTY_PERMISSIONS: string[] = [];

let hydratePromise: Promise<boolean> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false,
  sessionChecked: false,
  meLoaded: false,
  authUser: null,
  authorization: null,
  testAuthResult: null,
  user: null,
  rolesList: EMPTY_ROLES,
  permissionCodeList: EMPTY_PERMISSIONS,

  hydrateSession: async ({ force = false } = {}) => {
    if (get().sessionChecked && !force) {
      return get().isAuthenticated;
    }
    if (hydratePromise && !force) {
      return hydratePromise;
    }

    purgeLegacyAuthStorage();

    hydratePromise = (async () => {
      try {
        const meRes = await authService.me();
        const authUser = meRes.data;
        if (!authUser || !authUser.userId) {
          throw new Error("Không nhận được thông tin người dùng từ User Service.");
        }

        const [testAuthRes, authzRes] = await Promise.all([
          authService.testQlsxAuth(),
          authService.getQlsxAuthorization(),
        ]);

        const authorization = authzRes.data ?? null;
        const user = mapAuthToUser(authUser, authorization);
        const rolesList = normalizeRoles(authorization?.roles);
        const permissionCodeList = extractPermissionCodes(authorization);

        set({
          isAuthenticated: true,
          sessionChecked: true,
          meLoaded: true,
          authUser,
          authorization,
          testAuthResult: testAuthRes.data ?? null,
          user,
          rolesList,
          permissionCodeList,
        });
        return true;
      } catch {
        set({
          isAuthenticated: false,
          sessionChecked: true,
          meLoaded: true,
          authUser: null,
          authorization: null,
          testAuthResult: null,
          user: null,
          rolesList: EMPTY_ROLES,
          permissionCodeList: EMPTY_PERMISSIONS,
        });
        return false;
      } finally {
        hydratePromise = null;
      }
    })();

    return hydratePromise;
  },

  verifyAndLoadSessionAfterLogin: async () => {
    purgeLegacyAuthStorage();
    try {
      const meRes = await authService.me();
      const authUser = meRes.data;
      if (!authUser || !authUser.userId) {
        throw new Error("Không lấy được thông tin tài khoản từ /api/Auth/me.");
      }

      const [testAuthRes, authzRes] = await Promise.all([
        authService.testQlsxAuth(),
        authService.getQlsxAuthorization(),
      ]);

      const authorization = authzRes.data ?? null;
      const user = mapAuthToUser(authUser, authorization);
      const rolesList = normalizeRoles(authorization?.roles);
      const permissionCodeList = extractPermissionCodes(authorization);

      set({
        isAuthenticated: true,
        sessionChecked: true,
        meLoaded: true,
        authUser,
        authorization,
        testAuthResult: testAuthRes.data ?? null,
        user,
        rolesList,
        permissionCodeList,
      });
    } catch (err) {
      set({
        isAuthenticated: false,
        sessionChecked: true,
        meLoaded: true,
        authUser: null,
        authorization: null,
        testAuthResult: null,
        user: null,
        rolesList: EMPTY_ROLES,
        permissionCodeList: EMPTY_PERMISSIONS,
      });
      throw err;
    }
  },

  setUser: (user) => {
    set({ user });
  },

  patchUser: (partial) => {
    const curr = get().user;
    if (!curr) return;
    set({ user: { ...curr, ...partial } });
  },

  logout: () => {
    purgeLegacyAuthStorage();
    clearQlsxCsrfToken();
    queryClient.clear();
    hydratePromise = null;
    set({
      isAuthenticated: false,
      sessionChecked: true,
      meLoaded: true,
      authUser: null,
      authorization: null,
      testAuthResult: null,
      user: null,
      rolesList: EMPTY_ROLES,
      permissionCodeList: EMPTY_PERMISSIONS,
    });
  },

  hasFullAccess: () =>
    resolveFullAccess(get().authUser, get().authorization),

  isAdmin: () => get().hasFullAccess(),

  permissionCodes: () => get().permissionCodeList,

  roles: () => get().rolesList,

  hasPermission: (code: string) => {
    if (get().hasFullAccess()) return true;
    const norm = String(code ?? "").trim().toUpperCase();
    if (!norm) return false;
    const codes = extractPermissionCodes(get().authorization).map((c) =>
      c.toUpperCase(),
    );
    return codes.includes(norm);
  },

  hasRole: (codeOrName: string) => {
    const norm = String(codeOrName ?? "").trim().toUpperCase();
    if (!norm) return false;
    return normalizeRoles(get().authorization?.roles).some(
      (r) =>
        r.code.trim().toUpperCase() === norm ||
        r.name.trim().toUpperCase() === norm,
    );
  },

  hasModule: (codeOrId) => {
    const norm = String(codeOrId ?? "").trim().toUpperCase();
    if (!norm) return false;
    const appCode = String(get().authorization?.applicationCode ?? "")
      .trim()
      .toUpperCase();
    return Boolean(appCode && appCode === norm);
  },
}));
