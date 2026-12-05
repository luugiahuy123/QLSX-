import axios, { type InternalAxiosRequestConfig } from "axios";
import { USER_API_URL } from "@/config/env";

interface RetryableConfig extends InternalAxiosRequestConfig {
  __isRetry?: boolean;
}

export const userApiClient = axios.create({
  baseURL: USER_API_URL,
  timeout: 10000,
});

const refreshClient = axios.create({
  baseURL: USER_API_URL,
  timeout: 10000,
});

let onHardLogoutCallback: (() => void) | null = null;
export function registerHardLogoutHandler(cb: () => void) {
  onHardLogoutCallback = cb;
}

export function triggerHardLogout() {
  try {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
  } catch {
    // ignore storage errors
  }
  onHardLogoutCallback?.();
}

userApiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let queue: Array<(token: string | null) => void> = [];

function enqueue(cb: (token: string | null) => void) {
  queue.push(cb);
}

function resolveQueue(newToken: string | null) {
  queue.forEach((cb) => cb(newToken));
  queue = [];
}

userApiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error?.response?.status;
    const original = error?.config as RetryableConfig | undefined;
    if (!error?.response || !original) {
      return Promise.reject(error);
    }

    if (status === 401) {
      const url = String(original.url || "");
      const isAuthPath =
        url.includes("/login") ||
        url.includes("/refresh") ||
        url.includes("/forgot-password") ||
        url.includes("/reset-password");

      if (isAuthPath || original.__isRetry) {
        triggerHardLogout();
        return Promise.reject(error);
      }

      original.__isRetry = true;

      if (isRefreshing) {
        return new Promise((resolve) => {
          enqueue((newToken) => {
            if (newToken) {
              original.headers.Authorization = `Bearer ${newToken}`;
            }
            resolve(userApiClient(original));
          });
        });
      }

      isRefreshing = true;
      try {
        const currToken = localStorage.getItem("auth_token");
        const resp = await refreshClient.post(
          "/refresh",
          {},
          { headers: currToken ? { Authorization: `Bearer ${currToken}` } : {} },
        );

        const newToken: string | null =
          resp?.data?.token || resp?.data?.access_token || null;
        const newUser = resp?.data?.user || null;
        if (!newToken) {
          throw new Error("No token in refresh response");
        }

        localStorage.setItem("auth_token", newToken);
        if (newUser) {
          localStorage.setItem("auth_user", JSON.stringify(newUser));
        }

        isRefreshing = false;
        resolveQueue(newToken);

        original.headers.Authorization = `Bearer ${newToken}`;
        return userApiClient(original);
      } catch (refreshError) {
        isRefreshing = false;
        resolveQueue(null);
        triggerHardLogout();
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export default userApiClient;
