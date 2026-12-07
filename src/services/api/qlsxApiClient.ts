import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from "axios";
import { QLSX_API_URL } from "@/config/env";
import { attachSessionRefreshInterceptor } from "./userApiClient";

interface QlsxRetryableConfig extends InternalAxiosRequestConfig {
  __csrfRetried?: boolean;
}

interface CsrfTokenState {
  token: string;
  headerName: string;
}

const WRITE_METHODS = new Set(["post", "put", "patch", "delete"]);

export const qlsxCsrfClient = axios.create({
  baseURL: QLSX_API_URL,
  withCredentials: true,
  timeout: 15000,
});

export const qlsxApiClient = axios.create({
  baseURL: QLSX_API_URL,
  withCredentials: true,
  timeout: 15000,
});

let cachedCsrf: CsrfTokenState | null = null;
let csrfPromise: Promise<CsrfTokenState | null> | null = null;

export function clearQlsxCsrfToken(): void {
  cachedCsrf = null;
  csrfPromise = null;
}

function parseCsrfResponse(data: unknown): CsrfTokenState | null {
  if (typeof data === "string" && data.trim()) {
    return { token: data.trim(), headerName: "X-CSRF-TOKEN" };
  }
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  const rawToken = obj.token ?? obj.requestToken ?? obj.csrfToken ?? obj.value;
  const token = typeof rawToken === "string" ? rawToken.trim() : "";
  if (!token) return null;

  const rawHeader = obj.headerName ?? obj.header;
  const headerName =
    typeof rawHeader === "string" && rawHeader.trim()
      ? rawHeader.trim()
      : "X-CSRF-TOKEN";

  return { token, headerName };
}

export async function ensureQlsxCsrfToken(
  forceRefresh = false,
): Promise<CsrfTokenState | null> {
  if (cachedCsrf && !forceRefresh) {
    return cachedCsrf;
  }
  if (!csrfPromise || forceRefresh) {
    csrfPromise = qlsxCsrfClient
      .get("/authorization/csrf")
      .then((res) => {
        const parsed = parseCsrfResponse(res.data);
        if (parsed) {
          cachedCsrf = parsed;
        }
        return parsed;
      })
      .catch(() => null)
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

export function attachQlsxInterceptors(client: AxiosInstance): void {
  client.interceptors.request.use(async (config) => {
    const method = String(config.method || "get").toLowerCase();
    if (WRITE_METHODS.has(method)) {
      const csrf = await ensureQlsxCsrfToken();
      if (csrf?.token) {
        config.headers[csrf.headerName] = csrf.token;
      }
    }
    return config;
  });

  client.interceptors.response.use(
    (res) => res,
    async (error) => {
      const status = error?.response?.status;
      const original = error?.config as QlsxRetryableConfig | undefined;
      const method = String(original?.method || "get").toLowerCase();

      if (
        original &&
        !original.__csrfRetried &&
        WRITE_METHODS.has(method) &&
        (status === 400 || status === 403)
      ) {
        const data = error?.response?.data as
          | { code?: string; message?: string; errorCode?: string }
          | undefined;
        const hint =
          `${data?.code || ""} ${data?.errorCode || ""} ${data?.message || ""}`.toLowerCase();

        if (
          hint.includes("csrf") ||
          hint.includes("xsrf") ||
          hint.includes("antiforgery")
        ) {
          original.__csrfRetried = true;
          const freshCsrf = await ensureQlsxCsrfToken(true);
          if (freshCsrf?.token) {
            original.headers[freshCsrf.headerName] = freshCsrf.token;
            return client(original);
          }
        }
      }

      return Promise.reject(error);
    },
  );

  attachSessionRefreshInterceptor(client);
}

attachQlsxInterceptors(qlsxApiClient);

export default qlsxApiClient;
