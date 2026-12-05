import productionApiClient from "./api/productionApiClient";
import type { StandardDailyProductivity } from "@/types/models";

export const standardDailyProductivityService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardDailyProductivity[]> {
    const { data } = await productionApiClient.get<StandardDailyProductivity[]>(
      "/standard-daily-productivities",
      { params },
    );
    return Array.isArray(data) ? data : [];
  },
  async getByTeam(teamId: number | string) {
    const { data } = await productionApiClient.get<StandardDailyProductivity>(
      `/standard-daily-productivities/${teamId}`,
    );
    return data;
  },
  async upsert(payload: { team_id: number; std_qty: number | null }) {
    const { data } = await productionApiClient.post<StandardDailyProductivity>(
      "/standard-daily-productivities",
      payload,
    );
    return data;
  },
  async deleteByTeam(teamId: number | string) {
    const { data } = await productionApiClient.delete(
      `/standard-daily-productivities/${teamId}`,
    );
    return data;
  },
};
