import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { teamService } from "@/services/teamService";
import { workshopService } from "@/services/workshopService";

describe("workshopService & teamService (QLSX Version 14 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const wsId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";
  const teamId = "e83a562b-c917-49f0-8bc2-fc4f63eb8a35";

  it("calls /workshops endpoints with GUID IDs via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: wsId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: wsId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await workshopService.listAll();
    await workshopService.getById(wsId);
    await workshopService.create({ code: " XM1 ", name: " Xi măng 1 " });
    await workshopService.update(wsId, { code: "XM1", name: "Xi măng 1B" });
    await workshopService.remove(wsId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/workshops", { params: {} });
    expect(getSpy).toHaveBeenNthCalledWith(2, `/workshops/${wsId}`);
    expect(postSpy).toHaveBeenCalledWith("/workshops", {
      code: "XM1",
      name: "Xi măng 1",
    });
    expect(putSpy).toHaveBeenCalledWith(`/workshops/${wsId}`, {
      code: "XM1",
      name: "Xi măng 1B",
    });
    expect(deleteSpy).toHaveBeenCalledWith(`/workshops/${wsId}`);
  });

  it("calls /teams endpoints including GUID workshop_id filter via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: teamId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: teamId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await teamService.listAll({ workshop_id: wsId });
    await teamService.getById(teamId);
    await teamService.create({
      code: " D1-XM1 ",
      name: " Đúc 1 ",
      workshop_id: wsId,
    });
    await teamService.update(teamId, {
      code: "D1-XM1",
      name: "Đúc 1A",
      workshop_id: wsId,
    });
    await teamService.remove(teamId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/teams", {
      params: { workshop_id: wsId },
    });
    expect(getSpy).toHaveBeenNthCalledWith(2, `/teams/${teamId}`);
    expect(postSpy).toHaveBeenCalledWith("/teams", {
      code: "D1-XM1",
      name: "Đúc 1",
      workshop_id: wsId,
    });
    expect(putSpy).toHaveBeenCalledWith(`/teams/${teamId}`, {
      code: "D1-XM1",
      name: "Đúc 1A",
      workshop_id: wsId,
    });
    expect(deleteSpy).toHaveBeenCalledWith(`/teams/${teamId}`);
  });
});
