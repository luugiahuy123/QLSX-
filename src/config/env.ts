const normalize = (u: string | undefined, fallback: string) =>
  (u || fallback).replace(/\/+$/, "");

const parsedAppId = Number(import.meta.env.VITE_APPLICATION_ID || 7);

export const APPLICATION_CODE =
  (import.meta.env.VITE_APPLICATION_CODE || "QLSX").trim().toUpperCase() ||
  "QLSX";

export const APPLICATION_ID = Number.isFinite(parsedAppId) ? parsedAppId : 7;

export const USER_API_URL = normalize(
  import.meta.env.VITE_USER_URL,
  "/gateway/user/api",
);

export const QLSX_API_URL = normalize(
  import.meta.env.VITE_QLSX_API_URL,
  "/api",
);

export const HR_API_URL = normalize(
  import.meta.env.VITE_HR_API_URL,
  "/gateway/hr/api",
);

export const HR_STORAGE_URL = normalize(
  import.meta.env.VITE_HR_STORAGE_URL,
  "/gateway/hr",
);

export const USER_STORAGE_URL = normalize(
  import.meta.env.VITE_USER_STORAGE_URL,
  "/gateway/user",
);

export const PRODUCTION_API_URL = normalize(
  import.meta.env.VITE_PRODUCTION_API_URL,
  "/_proxy_prod/api",
);

export const PRODUCTION_STORAGE_URL = normalize(
  import.meta.env.VITE_PRODUCTION_STORAGE_URL,
  "",
);
