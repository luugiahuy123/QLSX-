import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { productivityReportService } from "@/services/productivityReportService";

describe("productivityReportService (QLSX Version 22A .NET 8)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const workshopId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const teamId = "ffffffff-1111-2222-3333-444444444444";

  it("fetches GET /productivity-reports and normalizes keys & team_label", async () => {
    const getSpy = vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: {
        detail_rows: [
          {
            workshop_id: workshopId,
            workshop_name: "Xi măng 1",
            team_id: teamId,
            team_name: "Đúc 1",
            item_code: "66-39600-S3-30",
            total_qty_actual: 100,
            slsp_nang_suat: 150,
            slsp_nang_suat_note: null,
            slsp_layout: 125,
            slsp_layout_note: null,
          },
        ],
        team_totals: [
          {
            workshop_id: workshopId,
            workshop_name: "Xi măng 1",
            team_id: teamId,
            team_name: "Đúc 1",
            total_qty_actual: 100,
            total_slsp_nang_suat: 150,
            total_slsp_layout: 125,
            item_count: 1,
            missing_nang_suat_count: 0,
            missing_layout_count: 0,
          },
        ],
        team_daily_rows: [
          {
            workshop_id: workshopId,
            workshop_name: "Xi măng 1",
            team_id: teamId,
            team_name: "Đúc 1",
            data_days: 5,
            ns_chuan_ngay: 100,
            ns_chuan_khoang: 500,
            tong_slsp_nang_suat: 150,
            ratio_pct: 30,
          },
        ],
        team_layout_rows: [
          {
            workshop_id: workshopId,
            workshop_name: "Xi măng 1",
            team_id: teamId,
            team_name: "Đúc 1",
            data_days: 5,
            ns_chuan_layout: 80,
            ns_chuan_khoang: 400,
            tong_slsp_layout: 125,
            ratio_pct: 31.25,
          },
        ],
        source_row_count: 1000,
        calculation_basis: "current_coefficients",
      },
    } as never);

    const res = await productivityReportService.getReport({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      item_code: "66-39600",
    });

    expect(getSpy).toHaveBeenCalledWith("/productivity-reports", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        item_code: "66-39600",
      },
    });
    expect(res.detail_rows[0].key).toBe(
      `${workshopId}::${teamId}::66-39600-S3-30`,
    );
    expect(res.team_totals[0].key).toBe(`${workshopId}::${teamId}`);
    expect(res.team_daily_rows[0].team_label).toBe("Xi măng 1 - Đúc 1");
    expect(res.team_layout_rows[0].team_label).toBe("Xi măng 1 - Đúc 1");
    expect(res.source_row_count).toBe(1000);
  });

  it("exports GET /productivity-reports/export as blob and parses Content-Disposition", async () => {
    const mockBlob = new Blob(["xlsx-binary"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const getSpy = vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: mockBlob,
      headers: {
        "content-disposition":
          "attachment; filename=\"fallback.xlsx\"; filename*=UTF-8''Bao_Cao_Nang_Suat_2026-12.xlsx",
      },
    } as never);

    const result = await productivityReportService.exportExcel({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
      workshop_id: workshopId,
      team_id: teamId,
      item_code: "66-39600",
    });

    expect(getSpy).toHaveBeenCalledWith("/productivity-reports/export", {
      params: {
        date_from: "2026-12-01",
        date_to: "2026-12-05",
        workshop_id: workshopId,
        team_id: teamId,
        item_code: "66-39600",
      },
      responseType: "blob",
      timeout: 120000,
    });
    expect(result.blob).toBe(mockBlob);
    expect(result.filename).toBe("Bao_Cao_Nang_Suat_2026-12.xlsx");
  });

  it("uses fallback filename when Content-Disposition header is missing", async () => {
    const mockBlob = new Blob(["xlsx-binary"]);
    vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: mockBlob,
      headers: {},
    } as never);

    const result = await productivityReportService.exportExcel({
      date_from: "2026-12-01",
      date_to: "2026-12-05",
    });

    expect(result.filename).toBe("BaoCaoNangSuat_2026-12-01_2026-12-05.xlsx");
  });
});
