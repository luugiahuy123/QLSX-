import qlsxApiClient from "./api/qlsxApiClient";
import type { LayoutStandardProductivity } from "@/types/models";

export const layoutStandardProductivityService = {
  async listAll(
    params: Record<string, unknown> = {},
  ): Promise<LayoutStandardProductivity[]> {
    const { data } = await qlsxApiClient.get<LayoutStandardProductivity[]>(
      "/layout-standard-productivities",
      { params },
    );
    return Array.isArray(data) ? data : [];
  },

  async getByTeam(teamId: string): Promise<LayoutStandardProductivity> {
    const { data } = await qlsxApiClient.get<LayoutStandardProductivity>(
      `/layout-standard-productivities/${teamId}`,
    );
    return data;
  },

  async upsert(payload: {
    team_id: string;
    layout_std_qty?: number | null;
  }): Promise<LayoutStandardProductivity> {
    const body = {
      team_id: String(payload.team_id).trim(),
      layout_std_qty:
        payload.layout_std_qty === null || payload.layout_std_qty === undefined
          ? null
          : Number(payload.layout_std_qty),
    };
    const { data } = await qlsxApiClient.post<LayoutStandardProductivity>(
      "/layout-standard-productivities",
      body,
    );
    return data;
  },

  async deleteByTeam(teamId: string): Promise<{ message?: string }> {
    const { data } = await qlsxApiClient.delete<{ message?: string }>(
      `/layout-standard-productivities/${teamId}`,
    );
    return data;
  },
};
