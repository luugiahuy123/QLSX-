import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { errorReportService } from "@/services/errorReportService";

describe("errorReportService (QLSX .NET 8)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const workshopId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
  const teamId = "ffffffff-1111-2222-3333-444444444444";
  const stage1 = "11111111-1111-1111-1111-111111111111";
  const stage2 = "22222222-2222-2222-2222-222222222222";

  it("fetches GET /error-reports with comma-joined stage_ids and preserves null rates", async () => {
    const getSpy = vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: {
        stage_error_rate: {
          total_errors: 120,
          total_actual: 0,
          overall_rate: null,
          slices: [
            { name: "Đúc", errors: 80, actual: 0, value: null },
          ],
          issues: [],
        },
        team_error_code_bar: {
          teams: ["Đúc 1"],
          series: [{ name: "Nứt mẻ", data: [1.5] }],
        },
        team_error_rate: [
          {
            team_id: teamId,
            name: "Đúc 1",
            actual: 0,
            errors: 50,
            value: null,
          },
        ],
        team_cancelled_orders: [
          {
            team_id: teamId,
            name: "Đúc 1",
            scrap: 20,
            actual: 2000,
            value: 1.0,
          },
        ],
        item_error_rates: [
          {
            item_code: "66-39600-S3-30",
            actual: 0,
            errors: 25,
            rate: null,
            top_teams: [{ team_id: teamId, team_name: "Đúc 1", qty: 20, pct: null }],
            top_pairs: [{ stage: "Đúc", code: "L01", qty: 15, pct: 60 }],
            teams: null,
            pairs: [],
          },
        ],
      },
    } as never);

    const res = await errorReportService.getReport({
      workshop_id: workshopId,
      date_from: "2026-12-01",
      date_to: "2026-12-07",
      team_id: teamId,
      stage_ids: [stage1, stage2],
      error_code: "L01",
      item_code: "66-39600",
      only_has_error: true,
      top_n: 10,
      max_types: 6,
    });

    expect(getSpy).toHaveBeenCalledWith("/error-reports", {
      params: {
        workshop_id: workshopId,
        date_from: "2026-12-01",
        date_to: "2026-12-07",
        team_id: teamId,
        stage_ids: `${stage1},${stage2}`,
        error_code: "L01",
        item_code: "66-39600",
        only_has_error: true,
        top_n: 10,
        max_types: 6,
      },
    });

    expect(res.stage_error_rate.overall_rate).toBeNull();
    expect(res.stage_error_rate.slices[0].value).toBeNull();
    expect(res.team_error_rate[0].value).toBeNull();
    expect(res.team_cancelled_orders[0].value).toBe(1.0);
    expect(res.item_error_rates[0].rate).toBeNull();
    expect(res.item_error_rates[0].top_teams[0].pct).toBeNull();
    expect(res.item_error_rates[0].teams).toEqual([]);
  });

  it("exports GET /error-reports/export as blob with full query params and filename", async () => {
    const mockBlob = new Blob(["xlsx-binary"], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const getSpy = vi.spyOn(qlsxApiClient, "get").mockResolvedValue({
      data: mockBlob,
      headers: {
        "Content-Disposition": 'attachment; filename="BaoCaoThongKeLoi.xlsx"',
      },
    } as never);

    const result = await errorReportService.exportExcel({
      workshop_id: workshopId,
      date_from: "2026-12-01",
      date_to: "2026-12-07",
      team_id: teamId,
      stage_ids: [stage1, stage2],
      error_code: "L01",
      item_code: "66-39600",
      only_has_error: true,
      top_n: 10,
      max_types: 6,
    });

    expect(getSpy).toHaveBeenCalledWith("/error-reports/export", {
      params: {
        workshop_id: workshopId,
        date_from: "2026-12-01",
        date_to: "2026-12-07",
        team_id: teamId,
        stage_ids: `${stage1},${stage2}`,
        error_code: "L01",
        item_code: "66-39600",
        only_has_error: true,
        top_n: 10,
        max_types: 6,
      },
      responseType: "blob",
      timeout: 120000,
    });
    expect(result.blob).toBe(mockBlob);
    expect(result.filename).toBe("BaoCaoThongKeLoi.xlsx");
  });
});
