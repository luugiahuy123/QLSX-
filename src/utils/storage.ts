import { HR_STORAGE_URL, USER_STORAGE_URL } from "@/config/env";

const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i;
const SAFE_EXTERNAL_URL_RE =
  /^(?:https:\/\/|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/|blob:)/i;
const SCHEME_OR_PROTOCOL_REL_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function resolveExplicitUrl(p: string): string | null {
  if (SAFE_EXTERNAL_URL_RE.test(p) || SAFE_DATA_IMAGE_RE.test(p)) {
    return p;
  }
  if (SCHEME_OR_PROTOCOL_REL_RE.test(p)) {
    return "";
  }
  return null;
}

export function resolveStoragePath(path?: string | null): string {
  if (!path) return "";
  const p = String(path).trim();
  if (!p) return "";

  const resolvedExplicit = resolveExplicitUrl(p);
  if (resolvedExplicit !== null) {
    return resolvedExplicit;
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

  const resolvedExplicit = resolveExplicitUrl(p);
  if (resolvedExplicit !== null) {
    return resolvedExplicit;
  }

  const base = HR_STORAGE_URL.replace(/\/+$/, "");
  const clean = p.replace(/^\/+/, "");
  return `${base}/${clean}`;
}
