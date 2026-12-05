import { create } from "zustand";
import userApiClient from "@/services/api/userApiClient";
import { authService } from "@/services/authService";
import type { User, UserModule, UserModuleWithRoles } from "@/types/models";

function safeParse<T>(json: string | null, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

export function isAdminFlag(v: unknown): boolean {
  return v === true || v === 1 || v === "1";
}

export function isFirstPasswordNotChanged(v: unknown): boolean {
  return v === 0 || v === "0" || v === false;
}

interface AuthState {
  token: string | null;
  user: User | null;
  meLoaded: boolean;
  myModules: UserModule[];
  myModulesLoaded: boolean;
  myModulesWithRoles: UserModuleWithRoles[] | null;
  myModulesWithRolesLoaded: boolean;

  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setAuth: (token: string | null, user: User | null) => void;
  patchUser: (partial: Partial<User>) => void;
  loadAuthFromLocalStorage: () => void;

  fetchMe: () => Promise<void>;
  fetchMyModules: (opts?: { force?: boolean }) => Promise<UserModule[]>;
  fetchMyModulesWithRoles: (opts?: {
    force?: boolean;
  }) => Promise<UserModuleWithRoles[] | null>;
  refreshAfterPasswordChange: () => Promise<void>;
  refreshMyAccess: () => Promise<void>;
  logout: () => void;

  isAdmin: () => boolean;
  hasPermission: (code: string) => boolean;
  hasModule: (codeOrId: string | number) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem("auth_token") || null,
  user: safeParse<User | null>(localStorage.getItem("auth_user"), null),
  meLoaded: false,

  myModules: safeParse<UserModule[]>(localStorage.getItem("auth_my_modules"), []),
  myModulesLoaded: false,
  myModulesWithRoles: safeParse<UserModuleWithRoles[] | null>(
    localStorage.getItem("auth_my_modules_roles"),
    null,
  ),
  myModulesWithRolesLoaded: false,

  setToken: (token) => {
    if (token) localStorage.setItem("auth_token", token);
    else localStorage.removeItem("auth_token");
    set({ token });
  },

  setUser: (user) => {
    if (user) localStorage.setItem("auth_user", JSON.stringify(user));
    else localStorage.removeItem("auth_user");
    set({ user });
  },

  setAuth: (token, user) => {
    get().setToken(token);
    get().setUser(user);
  },

  patchUser: (partial) => {
    const curr = get().user || ({} as User);
    get().setUser({ ...curr, ...partial });
  },

  loadAuthFromLocalStorage: () => {
    set({
      token: localStorage.getItem("auth_token") || null,
      user: safeParse<User | null>(localStorage.getItem("auth_user"), null),
      myModules: safeParse<UserModule[]>(
        localStorage.getItem("auth_my_modules"),
        [],
      ),
      myModulesWithRoles: safeParse<UserModuleWithRoles[] | null>(
        localStorage.getItem("auth_my_modules_roles"),
        null,
      ),
    });
  },

  fetchMe: async () => {
    try {
      const { data } = await userApiClient.get<User>("/me");
      get().setUser(data);
    } catch {
      get().setUser(null);
      get().setToken(null);
    } finally {
      set({ meLoaded: true });
    }
  },

  fetchMyModules: async ({ force = false } = {}) => {
    if (get().myModulesLoaded && !force) return get().myModules;
    try {
      const { data } = await authService.meModules();
      const list = Array.isArray(data) ? data : [];
      localStorage.setItem("auth_my_modules", JSON.stringify(list));
      set({ myModules: list });
      return list;
    } finally {
      set({ myModulesLoaded: true });
    }
  },

  fetchMyModulesWithRoles: async ({ force = false } = {}) => {
    if (get().myModulesWithRolesLoaded && !force) {
      return get().myModulesWithRoles;
    }
    try {
      const { data } = await authService.meModulesWithRoles();
      const list = Array.isArray(data) ? data : [];
      localStorage.setItem("auth_my_modules_roles", JSON.stringify(list));
      set({ myModulesWithRoles: list });
      return list;
    } finally {
      set({ myModulesWithRolesLoaded: true });
    }
  },

  refreshAfterPasswordChange: async () => {
    set({
      meLoaded: false,
      myModulesLoaded: false,
      myModulesWithRolesLoaded: false,
    });
    await get().fetchMe();
    await Promise.all([
      get().fetchMyModules({ force: true }),
      get().fetchMyModulesWithRoles({ force: true }),
    ]);
  },

  refreshMyAccess: async () => {
    set({ myModulesLoaded: false, myModulesWithRolesLoaded: false });
    await Promise.all([
      get().fetchMyModules({ force: true }),
      get().fetchMyModulesWithRoles({ force: true }),
    ]);
  },

  logout: () => {
    get().setToken(null);
    get().setUser(null);
    localStorage.removeItem("auth_my_modules");
    localStorage.removeItem("auth_my_modules_roles");
    set({
      meLoaded: false,
      myModules: [],
      myModulesLoaded: false,
      myModulesWithRoles: null,
      myModulesWithRolesLoaded: false,
    });
  },

  isAdmin: () => isAdminFlag(get().user?.is_admin),

  hasPermission: (code: string) => {
    const { user } = get();
    if (isAdminFlag(user?.is_admin)) return true;
    const norm = String(code ?? "").trim().toUpperCase();
    if (!norm) return false;
    const codes = new Set(
      (user?.modules || [])
        .map((m) => String(m.code ?? "").trim().toUpperCase())
        .filter(Boolean),
    );
    return codes.has(norm);
  },

  hasModule: (codeOrId) => {
    if (!codeOrId) return false;
    return (get().myModules || []).some(
      (m) => m.code === codeOrId || m.id === Number(codeOrId),
    );
  },
}));
