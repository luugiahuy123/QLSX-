import axios from "axios";

const HTTP_STATUS_FALLBACKS: Record<number, string> = {
  400: "Dữ liệu không hợp lệ.",
  401: "Phiên xác thực không hợp lệ.",
  403: "Không có quyền thực hiện thao tác này hoặc CSRF token không hợp lệ.",
  404: "API hoặc dữ liệu không tồn tại.",
  409: "Dữ liệu bị trùng mã hoặc đang được sử dụng bởi dữ liệu liên quan.",
  422: "Dữ liệu không hợp lệ.",
  429: "Bạn thao tác quá nhanh (vượt giới hạn tần suất). Vui lòng đợi một lát rồi thử lại.",
};

interface ErrorPayload {
  message?: string;
  error?: string;
  detail?: string;
  title?: string;
  errors?: Record<string, string[]>;
}

function extractMessageFromErrorPayload(data: ErrorPayload | undefined): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  if (data.message) return data.message;
  if (data.error) return data.error;
  if (data.detail) return data.detail;
  if (data.errors && typeof data.errors === "object") {
    const firstKey = Object.keys(data.errors)[0];
    if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey][0]) {
      return data.errors[firstKey][0];
    }
  }
  if (data.title) return data.title;
  return undefined;
}

function formatRateLimitMessage(
  baseMessage: string,
  headers: Record<string, unknown> | undefined,
): string {
  const rawRetryAfter =
    headers?.["retry-after"] ?? headers?.["Retry-After"];
  const seconds = Number(rawRetryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return `${baseMessage} (thử lại sau ${Math.ceil(seconds)} giây)`;
  }
  return baseMessage;
}

export function extractAxiosErrorMessage(
  err: unknown,
  fallback = "Có lỗi xảy ra. Vui lòng thử lại.",
): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const statusFallback = status ? HTTP_STATUS_FALLBACKS[status] : undefined;
    const msg = extractMessageFromErrorPayload(
      err.response?.data as ErrorPayload | undefined,
    );
    const resolved = msg || statusFallback;
    if (resolved) {
      return status === 429
        ? formatRateLimitMessage(
            resolved,
            err.response?.headers as Record<string, unknown> | undefined,
          )
        : resolved;
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function extractQlsxMutationError(
  err: unknown,
  fallback = "Thao tác thất bại. Vui lòng thử lại.",
): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const statusFallback = status ? HTTP_STATUS_FALLBACKS[status] || fallback : fallback;
    const msg = extractMessageFromErrorPayload(
      err.response?.data as ErrorPayload | undefined,
    );
    const resolved = msg || statusFallback;
    return status === 429
      ? formatRateLimitMessage(
          resolved,
          err.response?.headers as Record<string, unknown> | undefined,
        )
      : resolved;
  }
  return extractAxiosErrorMessage(err, fallback);
}

async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") {
    return blob.text();
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

export async function extractBlobAxiosErrorMessage(
  err: unknown,
  fallback = "Xuất file thất bại. Vui lòng thử lại.",
): Promise<string> {
  if (axios.isAxiosError(err) && err.response?.data instanceof Blob) {
    const status = err.response.status;
    const statusFallback = status ? HTTP_STATUS_FALLBACKS[status] || fallback : fallback;
    try {
      const text = await readBlobAsText(err.response.data);
      const trimmed = text.trim();
      if (trimmed) {
        try {
          const parsed = JSON.parse(trimmed) as ErrorPayload;
          const msg = extractMessageFromErrorPayload(parsed);
          if (msg) return msg;
        } catch {
          if (!trimmed.startsWith("<")) {
            return trimmed;
          }
        }
      }
    } catch {
      // Ignore blob read failure and fall back to HTTP status message.
    }
    return statusFallback;
  }
  return extractAxiosErrorMessage(err, fallback);
}
