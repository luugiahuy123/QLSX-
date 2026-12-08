import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { productivityEntryService } from "@/services/productivityEntryService";

describe("productivityEntryService (QLSX Version 22A .NET 8)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const entryId = "11111111-2222-3333-4444-555555555555";
  const workshopId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const teamId = "ffffffff-1111-2222-3333-444444444444";

  it("calls paginated GET /productivity-entries, GET /issues, and GET /{id}", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValueOnce({
        data: {
          current_page: 1,
          per_page: 50,
          total: 100,
          last_page: 2,
          data: [{ id: entryId }],
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          missing_standard: [{ item_code: "66-39600-S3-30" }],
          missing_layout: [{ item_code: "66-39600-S3-31" }],
          layout_issues: [{ item_code: "66-39600-S3-30", layout_key11: "66-39600-S3" }],
        },
      } as never)
      .mockResolvedValueOnce({ data: { id: entryId } } as never);

    const listRes = await productivityEntryService.list({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      created_by_name: "Nguyễn Văn A",
      page: 1,
      per_page: 50,
    });

    const issuesRes = await productivityEntryService.getIssues({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
    });

    const single = await productivityEntryService.getById(entryId);

    expect((listRes.data as { total: number }).total).toBe(100);
    expect(issuesRes.missing_standard).toHaveLength(1);
    expect(issuesRes.missing_layout).toHaveLength(1);
    expect(issuesRes.layout_issues).toHaveLength(1);
    expect(single).toEqual({ id: entryId });

    expect(getSpy).toHaveBeenNthCalledWith(1, "/productivity-entries", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        order_no: "DH001",
        item_code: "66-39600-S3-30",
        created_by_name: "Nguyễn Văn A",
        page: 1,
        per_page: 50,
      },
    });
    expect(getSpy).toHaveBeenNthCalledWith(2, "/productivity-entries/issues", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
      },
      timeout: 120000,
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      3,
      `/productivity-entries/${entryId}`,
    );
  });

  it("creates, partially updates, and deletes without sending created_by_name", async () => {
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: entryId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: entryId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await productivityEntryService.create({
      production_date: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      qty_actual: 100,
      created_by_name: "Should Be Stripped",
    } as never);

    await productivityEntryService.update(entryId, {
      qty_actual: 120,
      created_by_name: "Should Be Stripped",
    } as never);

    await productivityEntryService.remove(entryId);

    expect(postSpy).toHaveBeenCalledWith("/productivity-entries", {
      production_date: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      qty_actual: 100,
    });
    expect(postSpy.mock.calls[0][1]).not.toHaveProperty("created_by_name");

    expect(putSpy).toHaveBeenCalledWith(`/productivity-entries/${entryId}`, {
      qty_actual: 120,
    });
    expect(putSpy.mock.calls[0][1]).not.toHaveProperty("created_by_name");

    expect(deleteSpy).toHaveBeenCalledWith(`/productivity-entries/${entryId}`);
  });

  it("bulkInsert preserves __row and omits created_by_name", async () => {
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({
        data: { ok: true, inserted_count: 1, message: "Import thành công." },
      } as never);

    const res = await productivityEntryService.bulkInsert({
      rows: [
        {
          __row: 2,
          production_date: "2026-12-05",
          workshop_code: "XM1",
          team_code: "D1",
          order_no: "DH001",
          item_code: "66-39600-S3-30",
          qty_actual: 100,
          created_by_name: "Should Be Stripped",
        } as never,
      ],
    });

    expect(res.data.inserted_count).toBe(1);
    expect(postSpy).toHaveBeenCalledWith(
      "/productivity-entries/bulk-insert",
      {
        rows: [
          {
            __row: 2,
            production_date: "2026-12-05",
            workshop_code: "XM1",
            team_code: "D1",
            order_no: "DH001",
            item_code: "66-39600-S3-30",
            qty_actual: 100,
          },
        ],
      },
      { timeout: 60000 },
    );
  });

  it("saveCalcs(id) sends {} and saveCalcsFiltered posts filter body", async () => {
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValueOnce({ data: { ok: true, data: { id: entryId } } } as never)
      .mockResolvedValueOnce({
        data: {
          ok: true,
          updated: 100,
          missing_standard_count: 2,
          missing_layout_count: 3,
        },
      } as never);

    await productivityEntryService.saveCalcs(entryId);
    const filteredRes = await productivityEntryService.saveCalcsFiltered({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
      created_by_name: "Nguyễn Văn A",
    });

    expect(filteredRes.data.updated).toBe(100);
    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      `/productivity-entries/${entryId}/save-calcs`,
      {},
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      "/productivity-entries/save-calcs-filtered",
      {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        created_by_name: "Nguyễn Văn A",
      },
      { timeout: 120000 },
    );
  });

  it("exports productivity entries via GET /productivity-entries/export as blob without pagination", async () => {
    const blob = new Blob(["excel"]);
    const getSpy = vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: blob,
      headers: {
        "content-disposition":
          "attachment; filename*=UTF-8''BaoCaoNangSuat_2026-12-01.xlsx",
      },
    } as never);

    const res = await productivityEntryService.exportExcel({
      date_from: "2026-12-01",
      date_to: "2026-12-08",
      workshop_id: workshopId,
      team_id: teamId,
      order_no: "DH001",
      item_code: "66-39600-S3-30",
      created_by_name: "Nguyễn Văn A",
    });

    expect(res.blob).toBe(blob);
    expect(res.filename).toBe("BaoCaoNangSuat_2026-12-01.xlsx");
    expect(getSpy).toHaveBeenCalledWith("/productivity-entries/export", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-08",
        workshop_id: workshopId,
        team_id: teamId,
        order_no: "DH001",
        item_code: "66-39600-S3-30",
        created_by_name: "Nguyễn Văn A",
      },
      responseType: "blob",
      timeout: 120000,
    });
  });
});
