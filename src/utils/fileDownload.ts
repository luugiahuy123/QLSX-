function sanitizeFilename(raw: string, fallback: string): string {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  const base = trimmed.split(/[\\/]/).pop()?.trim() ?? "";
  return base || fallback;
}

export function getContentDispositionHeader(
  headers: unknown,
): string | undefined {
  if (!headers || typeof headers !== "object") return undefined;

  const maybeHeaders = headers as {
    get?: (name: string) => unknown;
    "content-disposition"?: unknown;
    "Content-Disposition"?: unknown;
  };

  if (typeof maybeHeaders.get === "function") {
    const val = maybeHeaders.get("content-disposition");
    if (typeof val === "string" && val.trim()) return val;
  }

  const raw =
    maybeHeaders["content-disposition"] ?? maybeHeaders["Content-Disposition"];
  return typeof raw === "string" && raw.trim() ? raw : undefined;
}

export function extractFilenameFromContentDisposition(
  headerValue: unknown,
  fallback: string,
): string {
  if (typeof headerValue !== "string" || !headerValue.trim()) {
    return fallback;
  }

  const starMatch = headerValue.match(
    /filename\*\s*=\s*(?:UTF-8''|utf-8'')?([^;\r\n]+)/i,
  );
  if (starMatch?.[1]) {
    const rawStar = starMatch[1].trim().replace(/^["']|["']$/g, "");
    try {
      const decoded = decodeURIComponent(rawStar);
      const clean = sanitizeFilename(decoded, "");
      if (clean) return clean;
    } catch {
      const clean = sanitizeFilename(rawStar, "");
      if (clean) return clean;
    }
  }

  const quotedMatch = headerValue.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return sanitizeFilename(quotedMatch[1], fallback);
  }

  const plainMatch = headerValue.match(/filename\s*=\s*([^;\r\n]+)/i);
  if (plainMatch?.[1]) {
    return sanitizeFilename(plainMatch[1], fallback);
  }

  return fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    window.URL.revokeObjectURL(url);
  }, 1000);
}
