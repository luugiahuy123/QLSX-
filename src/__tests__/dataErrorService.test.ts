import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { dataErrorService } from "@/services/dataErrorService";

describe("dataErrorService (QLSX Version 21 .NET 8)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const recordId = "99999999-1111-2222-3333-444444444444";
  const workshopId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const teamId = "ffffffff-1111-2222-3333-444444444444";

  it("calls paginated GET /data-errors and caps listAll per_page at 500", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValueOnce({
        data: {
          current_page: 1,
          last_page: 2,
          per_page: 500,
          total: 2,
          data: [{ id: "1" }],
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          current_page: 2,
          last_page: 2,
          per_page: 500,
          total: 2,
          data: [{ id: "2" }],
        },
      } as never)
      .mockResolvedValueOnce({
        data: { id: recordId },
      } as never);

    const all = await dataErrorService.listAll({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      per_page: 999,
    });
    const detail = await dataErrorService.get(recordId);

    expect(all).toEqual([{ id: "1" }, { id: "2" }]);
    expect(detail.data).toEqual({ id: recordId });

    expect(getSpy).toHaveBeenNthCalledWith(1, "/data-errors", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        page: 1,
        per_page: 500,
      },
    });
    expect(getSpy).toHaveBeenNthCalledWith(2, "/data-errors", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        page: 2,
        per_page: 500,
      },
    });
    expect(getSpy).toHaveBeenNthCalledWith(3, `/data-errors/${recordId}`);
  });

  it("create and update strip error_qty_converted & error_type_n and coerce is_scrapped boolean", async () => {
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: recordId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: recordId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    const dirtyPayload = {
      production_date: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      error_qty: 5,
      error_qty_converted: "999.0000",
      error_code_1: "01A",
      error_type_1: "Nứt",
      error_stage_1: "TRK",
      error_code_2: null,
      error_stage_2: null,
      error_code_3: null,
      error_stage_3: null,
      is_scrapped: 0 as unknown as boolean,
    };

    await dataErrorService.create(dirtyPayload as never);
    await dataErrorService.update(recordId, {
      ...dirtyPayload,
      is_scrapped: true,
    } as never);
    await dataErrorService.remove(recordId);

    const expectedClean = {
      production_date: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      error_qty: 5,
      error_code_1: "01A",
      error_stage_1: "TRK",
      error_code_2: null,
      error_stage_2: null,
      error_code_3: null,
      error_stage_3: null,
      is_scrapped: false,
    };

    expect(postSpy).toHaveBeenCalledWith("/data-errors", expectedClean);
    expect(postSpy.mock.calls[0][1]).not.toHaveProperty("error_qty_converted");
    expect(postSpy.mock.calls[0][1]).not.toHaveProperty("error_type_1");

    expect(putSpy).toHaveBeenCalledWith(`/data-errors/${recordId}`, {
      ...expectedClean,
      is_scrapped: true,
    });
    expect(putSpy.mock.calls[0][1]).not.toHaveProperty("error_qty_converted");
    expect(putSpy.mock.calls[0][1]).not.toHaveProperty("error_type_1");

    expect(deleteSpy).toHaveBeenCalledWith(`/data-errors/${recordId}`);
  });

  it("bulkInsert preserves __row and recalculateConvertedQty posts filters", async () => {
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValueOnce({ data: { inserted_count: 1 } } as never)
      .mockResolvedValueOnce({
        data: { ok: true, updated: 100, message: "Đã tính lại SL lỗi quy đổi cho 100 dòng." },
      } as never);

    const rows = [
      {
        __row: 2,
        production_date: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        order_no: "DH001",
        item_code: "66-39600-S3-30",
        error_qty: 5,
        error_code_1: "01A",
        error_stage_1: "TRK",
        error_type_1: "FakeType",
        error_qty_converted: 999,
        is_scrapped: false,
      },
    ];

    const bulkRes = await dataErrorService.bulkInsert(rows);
    const recalcRes = await dataErrorService.recalculateConvertedQty({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
    });

    expect(bulkRes.data.inserted_count).toBe(1);
    expect(recalcRes.data.updated).toBe(100);

    const sentBulkRows = (postSpy.mock.calls[0][1] as { rows: Record<string, unknown>[] }).rows;
    expect(sentBulkRows[0]).toHaveProperty("__row", 2);
    expect(sentBulkRows[0]).not.toHaveProperty("error_type_1");
    expect(sentBulkRows[0]).not.toHaveProperty("error_qty_converted");
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      "/data-errors/recalculate-converted-qty",
      {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
      },
      { timeout: 120000 },
    );
  });
});
