import qlsxApiClient from "./api/qlsxApiClient";
import type { ErrorCode } from "@/types/models";

function extractArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return (data as { data: T[] }).data;
  }
  return [];
}

export const errorCodeService = {
  list(params: Record<string, unknown> = {}) {
    return qlsxApiClient.get<ErrorCode[] | { data: ErrorCode[] }>(
      "/error-codes",
      { params },
    );
  },
  async listAll(params: Record<string, unknown> = {}): Promise<ErrorCode[]> {
    const { data } = await this.list(params);
    return extractArray<ErrorCode>(data);
  },
  getById(id: string) {
    return qlsxApiClient.get<ErrorCode>(`/error-codes/${id}`);
  },
  create(payload: { code: string; name: string }) {
    return qlsxApiClient.post<ErrorCode>("/error-codes", {
      code: payload.code.trim(),
      name: payload.name.trim(),
    });
  },
  update(id: string, payload: { code?: string; name?: string }) {
    return qlsxApiClient.put<ErrorCode>(`/error-codes/${id}`, {
      ...(payload.code !== undefined ? { code: payload.code.trim() } : {}),
      ...(payload.name !== undefined ? { name: payload.name.trim() } : {}),
    });
  },
  remove(id: string) {
    return qlsxApiClient.delete(`/error-codes/${id}`);
  },
};
