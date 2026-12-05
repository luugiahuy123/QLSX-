const SCHEME =
  typeof window !== "undefined" && window.location?.protocol === "https:"
    ? "https"
    : "http";

const withScheme = (hostPath: string) => `${SCHEME}://${hostPath}`;

const normalize = (u: string | undefined, fallback: string) =>
  (u || fallback).replace(/\/+$/, "");

export const USER_API_URL = normalize(
  import.meta.env.VITE_USER_URL,
  withScheme("userqlsx.vinhgiapottery.com/api"),
);

export const USER_STORAGE_URL = normalize(
  import.meta.env.VITE_USER_STORAGE_URL,
  withScheme("userqlsx.vinhgiapottery.com"),
);

export const PRODUCTION_API_URL = normalize(
  import.meta.env.VITE_PRODUCTION_API_URL,
  withScheme("apidashboard.vinhgiapottery.com/api"),
);

export const PRODUCTION_STORAGE_URL = normalize(
  import.meta.env.VITE_PRODUCTION_STORAGE_URL,
  withScheme("apidashboard.vinhgiapottery.com"),
);
