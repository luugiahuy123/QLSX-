import axios, {
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { USER_API_URL } from "@/config/env";

interface RetryableConfig extends InternalAxiosRequestConfig {
  __isRetry?: boolean;
}

const LEGACY_AUTH_KEYS = [
  "auth_token",
  "auth_user",
  "auth_my_modules",
  "auth_my_modules_roles",
];

export function purgeLegacyAuthStorage(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of LEGACY_AUTH_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export const userApiClient = axios.create({
  baseURL: USER_API_URL,
  withCredentials: true,
  timeout: 15000,
});

const refreshClient = axios.create({
  baseURL: USER_API_URL,
  withCredentials: true,
  timeout: 15000,
});

let onHardLogoutCallback: (() => void) | null = null;
export function registerHardLogoutHandler(cb: () => void) {
  onHardLogoutCallback = cb;
}

export function triggerHardLogout() {
  purgeLegacyAuthStorage();
  onHardLogoutCallback?.();
}

let refreshPromise: Promise<boolean> | null = null;

/** Gia hạn phiên tập trung qua HttpOnly cookie vg_refresh_token (single-flight). */
export async function refreshAuthSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post("/Auth/refresh-token", {}, { withCredentials: true })
      .then((res) => res.status >= 200 && res.status < 300)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function isNonRefreshableAuthPath(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("/auth/login") ||
    lower.includes("/auth/verify-otp") ||
    lower.includes("/auth/refresh-token") ||
    lower.includes("/auth/logout")
  );
}

/** Gắn interceptor tự động refresh cookie 1 lần khi gặp 401. */
export function attachSessionRefreshInterceptor(client: AxiosInstance): void {
  client.interceptors.response.use(
    (res) => res,
    async (error) => {
      const status = error?.response?.status;
      const original = error?.config as RetryableConfig | undefined;
      if (!error?.response || !original || status !== 401) {
        return Promise.reject(error);
      }

      const url = String(original.url || "");
      if (isNonRefreshableAuthPath(url) || original.__isRetry) {
        if (!url.toLowerCase().includes("/auth/me")) {
          triggerHardLogout();
        }
        return Promise.reject(error);
      }

      original.__isRetry = true;
      const refreshed = await refreshAuthSession();
      if (refreshed) {
        return client(original);
      }

      const isMeCheck = url.toLowerCase().includes("/auth/me");
      const isOnLoginPage =
        typeof window !== "undefined" &&
        window.location.pathname === "/login";
      if (!isMeCheck || !isOnLoginPage) {
        if (!isMeCheck) {
          triggerHardLogout();
        }
      }
      return Promise.reject(error);
    },
  );
}

attachSessionRefreshInterceptor(userApiClient);

export default userApiClient;
