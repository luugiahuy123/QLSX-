import productionApiClient from "./api/productionApiClient";
import type { LayoutStandardProductivity } from "@/types/models";

export const layoutStandardProductivityService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<LayoutStandardProductivity[]> {
    const { data } = await productionApiClient.get<
      LayoutStandardProductivity[]
    >("/layout-standard-productivities", { params });
    return Array.isArray(data) ? data : [];
  },
  async getByTeam(teamId: number | string) {
    const { data } = await productionApiClient.get<LayoutStandardProductivity>(
      `/layout-standard-productivities/${teamId}`,
    );
    return data;
  },
  async upsert(payload: { team_id: number; layout_std_qty: number | null }) {
    const { data } =
      await productionApiClient.post<LayoutStandardProductivity>(
        "/layout-standard-productivities",
        payload,
      );
    return data;
  },
  async deleteByTeam(teamId: number | string) {
    const { data } = await productionApiClient.delete(
      `/layout-standard-productivities/${teamId}`,
    );
    return data;
  },
};
