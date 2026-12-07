import { HR_STORAGE_URL, USER_STORAGE_URL } from "@/config/env";

export function resolveStoragePath(path?: string | null): string {
  if (!path) return "";
  const p = String(path).trim();
  if (!p) return "";

  if (/^(https?:)?\/\//i.test(p) || /^data:/.test(p) || /^blob:/.test(p)) {
    return p;
  }

  const base = USER_STORAGE_URL.replace(/\/+$/, "");
  const clean = p.replace(/^\/+/, "");

  if (clean.startsWith("storage/")) return `${base}/${clean}`;
  if (p.startsWith("/storage/")) return `${base}${p}`;

  return `${base}/storage/${clean}`;
}

export function resolveHrAvatarUrl(avatarPath?: string | null): string {
  if (!avatarPath) return "";
  const p = String(avatarPath).trim();
  if (!p) return "";

  if (/^(https?:)?\/\//i.test(p) || /^data:/.test(p) || /^blob:/.test(p)) {
    return p;
  }

  const base = HR_STORAGE_URL.replace(/\/+$/, "");
  const clean = p.replace(/^\/+/, "");
  return `${base}/${clean}`;
}
