import qlsxApiClient from "./api/qlsxApiClient";
import type { StandardDailyProductivity } from "@/types/models";

export const standardDailyProductivityService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<StandardDailyProductivity[]> {
    const { data } = await qlsxApiClient.get<StandardDailyProductivity[]>(
      "/standard-daily-productivities",
      { params },
    );
    return Array.isArray(data) ? data : [];
  },

  async getByTeam(teamId: string): Promise<StandardDailyProductivity> {
    const { data } = await qlsxApiClient.get<StandardDailyProductivity>(
      `/standard-daily-productivities/${teamId}`,
    );
    return data;
  },

  async upsert(payload: {
    team_id: string;
    std_qty?: number | null;
  }): Promise<StandardDailyProductivity> {
    const body = {
      team_id: String(payload.team_id).trim(),
      std_qty:
        payload.std_qty === null || payload.std_qty === undefined
          ? null
          : Number(payload.std_qty),
    };
    const { data } = await qlsxApiClient.post<StandardDailyProductivity>(
      "/standard-daily-productivities",
      body,
    );
    return data;
  },

  async deleteByTeam(teamId: string): Promise<{ message?: string }> {
    const { data } = await qlsxApiClient.delete<{ message?: string }>(
      `/standard-daily-productivities/${teamId}`,
    );
    return data;
  },
};
