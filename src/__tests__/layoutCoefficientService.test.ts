import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { layoutCoefficientService } from "@/services/layoutCoefficientService";

describe("layoutCoefficientService (QLSX Version 18 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const layoutId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

  it("calls /layout-coefficients endpoints via qlsxApiClient with uppercase L/W/H and no body for batch calls", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: layoutId, updated: 100 } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: layoutId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await layoutCoefficientService.listAll();
    await layoutCoefficientService.getById(layoutId);

    await layoutCoefficientService.create({
      item_code: " 66-84008-01 ",
      L: 120,
      W: 80,
      H: 50,
      coefficient: null,
    });
    await layoutCoefficientService.update(layoutId, {
      item_code: "66-84008-01",
      L: 120,
      W: 80,
      H: 50,
      coefficient: 0.96,
    });
    await layoutCoefficientService.remove(layoutId);

    await layoutCoefficientService.calcCoefficient();
    await layoutCoefficientService.recalculate();
    await layoutCoefficientService.generateFromSPreview();
    await layoutCoefficientService.generateFromSApply();

    expect(getSpy).toHaveBeenNthCalledWith(1, "/layout-coefficients", {
      params: {},
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      `/layout-coefficients/${layoutId}`,
    );

    expect(postSpy).toHaveBeenNthCalledWith(1, "/layout-coefficients", {
      item_code: "66-84008-01",
      L: 120,
      W: 80,
      H: 50,
      coefficient: null,
    });
    const createdBody = postSpy.mock.calls[0][1] as Record<string, unknown>;
    expect(createdBody).not.toHaveProperty("layout_ratio");

    expect(putSpy).toHaveBeenCalledWith(`/layout-coefficients/${layoutId}`, {
      item_code: "66-84008-01",
      L: 120,
      W: 80,
      H: 50,
      coefficient: 0.96,
    });
    const updatedBody = putSpy.mock.calls[0][1] as Record<string, unknown>;
    expect(updatedBody).not.toHaveProperty("layout_ratio");

    expect(deleteSpy).toHaveBeenCalledWith(`/layout-coefficients/${layoutId}`);

    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      "/layout-coefficients/calc-coefficient",
    );
    expect(postSpy.mock.calls[1]).toHaveLength(1);

    expect(postSpy).toHaveBeenNthCalledWith(
      3,
      "/layout-coefficients/recalculate",
    );
    expect(postSpy.mock.calls[2]).toHaveLength(1);

    expect(postSpy).toHaveBeenNthCalledWith(
      4,
      "/layout-coefficients/generate-from-s-db/preview",
    );
    expect(postSpy.mock.calls[3]).toHaveLength(1);

    expect(postSpy).toHaveBeenNthCalledWith(
      5,
      "/layout-coefficients/generate-from-s-db/apply",
    );
    expect(postSpy.mock.calls[4]).toHaveLength(1);
  });

  it("calls layout import-template, import-excel, and history endpoints", async () => {
    const blob = new Blob(["xlsx"]);
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValueOnce({
        data: blob,
        headers: {
          "content-disposition": 'attachment; filename="template_layout.xlsx"',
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
              id: "lh-1",
              item_code: "66-84008-01",
              action: "update",
              source: "manual",
              performed_by: "Tester",
            },
          ],
        },
      } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValueOnce({
        data: {
          total_rows: 1,
          success_count: 1,
          failed_count: 0,
          errors: [],
        },
      } as never);

    const tpl = await layoutCoefficientService.downloadImportTemplate();
    expect(tpl.filename).toBe("template_layout.xlsx");
    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      "/layout-coefficients/import-template",
      { responseType: "blob", timeout: 60000 },
    );

    const file = new File(["test"], "layout.xlsx");
    const imp = await layoutCoefficientService.importExcel(file);
    expect(imp.success_count).toBe(1);
    expect(postSpy).toHaveBeenCalledWith(
      "/layout-coefficients/import-excel",
      expect.any(FormData),
      { timeout: 120000 },
    );

    const hist = await layoutCoefficientService.getHistory({
      coefficient_id: layoutId,
      page: 1,
      per_page: 20,
    });
    expect(hist.data[0].item_code).toBe("66-84008-01");
    expect(getSpy).toHaveBeenNthCalledWith(2, "/layout-coefficients/history", {
      params: {
        coefficient_id: layoutId,
        page: 1,
        per_page: 20,
      },
      timeout: 60000,
    });
  });
});
