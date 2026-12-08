import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { standardCoefficientService } from "@/services/standardCoefficientService";

describe("standardCoefficientService (QLSX Version 16 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const stdId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

  it("calls /standard-coefficients endpoints via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: stdId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: stdId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await standardCoefficientService.listAll();
    await standardCoefficientService.getById(stdId);
    await standardCoefficientService.create({
      item_code: " SP001 ",
      coefficient: 1.25,
    });
    await standardCoefficientService.update(stdId, {
      item_code: "SP001",
      coefficient: 1.375,
    });
    await standardCoefficientService.update(stdId, { coefficient: 2.5 });
    await standardCoefficientService.remove(stdId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/standard-coefficients", {
      params: {},
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      `/standard-coefficients/${stdId}`,
    );
    expect(postSpy).toHaveBeenCalledWith("/standard-coefficients", {
      item_code: "SP001",
      coefficient: 1.25,
    });
    expect(putSpy).toHaveBeenNthCalledWith(
      1,
      `/standard-coefficients/${stdId}`,
      {
        item_code: "SP001",
        coefficient: 1.375,
      },
    );
    expect(putSpy).toHaveBeenNthCalledWith(
      2,
      `/standard-coefficients/${stdId}`,
      {
        coefficient: 2.5,
      },
    );
    expect(deleteSpy).toHaveBeenCalledWith(`/standard-coefficients/${stdId}`);
  });

  it("calls import-template, import-excel, and history endpoints", async () => {
    const blob = new Blob(["xlsx"]);
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValueOnce({
        data: blob,
        headers: {
          "content-disposition": 'attachment; filename="template_std.xlsx"',
        },
      } as never)
      .mockResolvedValueOnce({
        data: {
          current_page: 1,
          per_page: 20,
          total: 1,
          last_page: 1,
          data: [
            {
              id: "h-1",
              item_code: "SP001",
              action: "import_excel",
              source: "import_excel",
              performed_by: "Tester",
              performed_at: "2026-12-08T08:00:00Z",
              excel_row: 2,
            },
          ],
        },
      } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValueOnce({
        data: {
          total_rows: 2,
          success_count: 1,
          failed_count: 1,
          errors: [{ row_number: 3, item_code: "SP002", reason: "Trùng mã" }],
        },
      } as never);

    const tpl = await standardCoefficientService.downloadImportTemplate();
    expect(tpl.filename).toBe("template_std.xlsx");
    expect(tpl.blob).toBe(blob);
    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      "/standard-coefficients/import-template",
      { responseType: "blob", timeout: 60000 },
    );

    const file = new File(["test"], "std.xlsx", {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const imp = await standardCoefficientService.importExcel(file);
    expect(imp.total_rows).toBe(2);
    expect(imp.success_count).toBe(1);
    expect(imp.failed_count).toBe(1);
    expect(imp.errors).toEqual([
      { row_number: 3, item_code: "SP002", reason: "Trùng mã" },
    ]);
    expect(postSpy).toHaveBeenCalledWith(
      "/standard-coefficients/import-excel",
      expect.any(FormData),
      { timeout: 120000 },
    );

    const hist = await standardCoefficientService.getHistory({
      item_code: "SP001",
      action: "import_excel",
      page: 1,
      per_page: 20,
    });
    expect(hist.total).toBe(1);
    expect(hist.data[0].item_code).toBe("SP001");
    expect(getSpy).toHaveBeenNthCalledWith(2, "/standard-coefficients/history", {
      params: {
        item_code: "SP001",
        action: "import_excel",
        page: 1,
        per_page: 20,
      },
      timeout: 60000,
    });
  });
});
