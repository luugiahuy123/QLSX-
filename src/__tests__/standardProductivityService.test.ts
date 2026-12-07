import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { standardDailyProductivityService } from "@/services/standardDailyProductivityService";
import { layoutStandardProductivityService } from "@/services/layoutStandardProductivityService";

describe("standard productivity services (QLSX Version 19 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const teamId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

  it("calls /standard-daily-productivities endpoints via qlsxApiClient using team_id", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { team_id: teamId, std_qty: "120.5000" } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ data: { message: "Deleted" } } as never);

    await standardDailyProductivityService.listAll();
    await standardDailyProductivityService.listAll({ team_id: teamId });
    await standardDailyProductivityService.getByTeam(teamId);
    await standardDailyProductivityService.upsert({
      team_id: teamId,
      std_qty: 120.5,
    });
    await standardDailyProductivityService.upsert({
      team_id: teamId,
      std_qty: null,
    });
    await standardDailyProductivityService.deleteByTeam(teamId);

    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      "/standard-daily-productivities",
      { params: {} },
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      "/standard-daily-productivities",
      { params: { team_id: teamId } },
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      3,
      `/standard-daily-productivities/${teamId}`,
    );

    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      "/standard-daily-productivities",
      { team_id: teamId, std_qty: 120.5 },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      "/standard-daily-productivities",
      { team_id: teamId, std_qty: null },
    );
    for (const call of postSpy.mock.calls) {
      const body = call[1] as Record<string, unknown>;
      expect(body).not.toHaveProperty("updated_by");
      expect(body).not.toHaveProperty("updated_by_user_id");
    }

    expect(deleteSpy).toHaveBeenCalledWith(
      `/standard-daily-productivities/${teamId}`,
    );
  });

  it("calls /layout-standard-productivities endpoints via qlsxApiClient using team_id", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({
        data: { team_id: teamId, layout_std_qty: "95.2500" },
      } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ data: { message: "Deleted" } } as never);

    await layoutStandardProductivityService.listAll();
    await layoutStandardProductivityService.listAll({ team_id: teamId });
    await layoutStandardProductivityService.getByTeam(teamId);
    await layoutStandardProductivityService.upsert({
      team_id: teamId,
      layout_std_qty: 95.25,
    });
    await layoutStandardProductivityService.upsert({
      team_id: teamId,
      layout_std_qty: null,
    });
    await layoutStandardProductivityService.deleteByTeam(teamId);

    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      "/layout-standard-productivities",
      { params: {} },
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      "/layout-standard-productivities",
      { params: { team_id: teamId } },
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      3,
      `/layout-standard-productivities/${teamId}`,
    );

    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      "/layout-standard-productivities",
      { team_id: teamId, layout_std_qty: 95.25 },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      "/layout-standard-productivities",
      { team_id: teamId, layout_std_qty: null },
    );
    for (const call of postSpy.mock.calls) {
      const body = call[1] as Record<string, unknown>;
      expect(body).not.toHaveProperty("updated_by");
      expect(body).not.toHaveProperty("updated_by_user_id");
    }

    expect(deleteSpy).toHaveBeenCalledWith(
      `/layout-standard-productivities/${teamId}`,
    );
  });
});
