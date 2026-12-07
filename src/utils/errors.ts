import axios from "axios";

const HTTP_STATUS_FALLBACKS: Record<number, string> = {
  400: "Dữ liệu không hợp lệ.",
  401: "Phiên xác thực không hợp lệ.",
  403: "Không có quyền thực hiện thao tác này hoặc CSRF token không hợp lệ.",
  404: "API hoặc dữ liệu không tồn tại.",
  409: "Dữ liệu bị trùng mã hoặc đang được sử dụng bởi dữ liệu liên quan.",
  422: "Dữ liệu không hợp lệ.",
};

export function extractAxiosErrorMessage(
  err: unknown,
  fallback = "Có lỗi xảy ra. Vui lòng thử lại.",
): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const statusFallback = status ? HTTP_STATUS_FALLBACKS[status] : undefined;
    const data = err.response?.data as
      | { message?: string; error?: string; errors?: Record<string, string[]> }
      | undefined;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (data?.errors && typeof data.errors === "object") {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey && Array.isArray(data.errors[firstKey])) {
        return data.errors[firstKey][0] || statusFallback || fallback;
      }
    }
    if (statusFallback) return statusFallback;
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
    const data = err.response?.data as
      | { message?: string; error?: string; errors?: Record<string, string[]> }
      | undefined;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (data?.errors && typeof data.errors === "object") {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey && Array.isArray(data.errors[firstKey])) {
        return data.errors[firstKey][0] || statusFallback;
      }
    }
    return statusFallback;
  }
  return extractAxiosErrorMessage(err, fallback);
}
