import productionApiClient from "./api/productionApiClient";
import type { ErrorCode } from "@/types/models";

export const errorCodeService = {
  async listAll(params: Record<string, unknown> = {}): Promise<ErrorCode[]> {
    const { data } = await productionApiClient.get<ErrorCode[]>(
      "/error-codes",
      { params },
    );
    return Array.isArray(data) ? data : [];
  },
  create(payload: { code: string; name: string }) {
    return productionApiClient.post<ErrorCode>("/error-codes", payload);
  },
  update(id: number | string, payload: { code: string; name: string }) {
    return productionApiClient.put<ErrorCode>(`/error-codes/${id}`, payload);
  },
  remove(id: number | string) {
    return productionApiClient.delete(`/error-codes/${id}`);
  },
};
