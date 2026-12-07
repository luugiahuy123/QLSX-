import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { errorCodeService } from "@/services/errorCodeService";
import { stageService } from "@/services/stageService";

describe("stageService & errorCodeService (QLSX Version 15 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const stageId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";
  const errorCodeId = "e83a562b-c917-49f0-8bc2-fc4f63eb8a35";

  it("calls /stages endpoints via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: stageId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: stageId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await stageService.listAll();
    await stageService.getById(stageId);
    await stageService.create({ code: " TH ", name: " Tạo hình " });
    await stageService.update(stageId, { code: "TH", name: "Tạo hình mới" });
    await stageService.update(stageId, { name: "Chỉ sửa tên" });
    await stageService.remove(stageId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/stages", { params: {} });
    expect(getSpy).toHaveBeenNthCalledWith(2, `/stages/${stageId}`);
    expect(postSpy).toHaveBeenCalledWith("/stages", {
      code: "TH",
      name: "Tạo hình",
    });
    expect(putSpy).toHaveBeenNthCalledWith(1, `/stages/${stageId}`, {
      code: "TH",
      name: "Tạo hình mới",
    });
    expect(putSpy).toHaveBeenNthCalledWith(2, `/stages/${stageId}`, {
      name: "Chỉ sửa tên",
    });
    expect(deleteSpy).toHaveBeenCalledWith(`/stages/${stageId}`);
  });

  it("calls /error-codes endpoints via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: errorCodeId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: errorCodeId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await errorCodeService.listAll();
    await errorCodeService.getById(errorCodeId);
    await errorCodeService.create({ code: " 01A ", name: " Nứt " });
    await errorCodeService.update(errorCodeId, { code: "01A", name: "Nứt mặt" });
    await errorCodeService.update(errorCodeId, { code: "01B" });
    await errorCodeService.remove(errorCodeId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/error-codes", { params: {} });
    expect(getSpy).toHaveBeenNthCalledWith(2, `/error-codes/${errorCodeId}`);
    expect(postSpy).toHaveBeenCalledWith("/error-codes", {
      code: "01A",
      name: "Nứt",
    });
    expect(putSpy).toHaveBeenNthCalledWith(1, `/error-codes/${errorCodeId}`, {
      code: "01A",
      name: "Nứt mặt",
    });
    expect(putSpy).toHaveBeenNthCalledWith(2, `/error-codes/${errorCodeId}`, {
      code: "01B",
    });
    expect(deleteSpy).toHaveBeenCalledWith(`/error-codes/${errorCodeId}`);
  });
});
