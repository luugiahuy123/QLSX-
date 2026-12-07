import { describe, expect, it } from "vitest";
import {
  allocateQuantity,
  getActualQty,
  getErrorQty,
} from "@/features/reports/utils/reportQuantityUtils";
import {
  aggregateItemErrorRates,
  aggregateStageErrorRate,
  aggregateTeamCancelledOrders,
  buildDataDaysMap,
  buildTeamDailyRows,
  buildTeamTotalsRows,
  computeTeamRateRows,
  groupProductivityByWTT,
} from "@/features/reports/utils/reportAggregators";
import type { DataErrorRecord, ProductivityEntry, Stage, Team, Workshop } from "@/types/models";

describe("reportQuantityUtils & reportAggregators", () => {
  it("prioritizes converted quantities even when 0", () => {
    expect(getActualQty({ qty_actual_converted: 0, qty_actual: 50 })).toBe(0);
    expect(getActualQty({ qty_actual: 50 })).toBe(50);
    expect(getErrorQty({ error_qty_converted: 0, error_qty: 12 })).toBe(0);
    expect(getErrorQty({ error_qty: 12 })).toBe(12);
  });

  it("allocates quantities equally without floating-point drift", () => {
    const shares = allocateQuantity(10, ["A", "B", "C"]);
    const sum = shares.reduce((s, x) => s + x.qty, 0);
    expect(sum).toBeCloseTo(10, 12);
    expect(shares.length).toBe(3);
  });

  it("keeps full error qty per unique stage without splitting in StageErrorRatePie", () => {
    const stages: Stage[] = [
      { id: "st-1", name: "Tạo hình", code: "TH" },
      { id: "st-2", name: "Nung", code: "NUNG" },
    ];
    const entries: ProductivityEntry[] = [
      {
        id: "e-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "ORD1",
        item_code: "66-84008-01",
        qty_actual: 100,
        qty_actual_converted: 100,
      },
    ];
    const errors: DataErrorRecord[] = [
      {
        id: "err-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "ORD1",
        item_code: "66-84008-01",
        error_qty: 10,
        error_qty_converted: 10,
        error_code_1: "E1",
        error_stage_1: "TH",
        error_code_2: "E2",
        error_stage_2: "NUNG",
      },
    ];

    const res = aggregateStageErrorRate(errors, entries, stages);
    expect(res.totalActual).toBe(100);
    expect(res.totalErrors).toBe(20); // 10 in TH + 10 in NUNG
    expect(res.slices.find((s) => s.name === "Tạo hình")?.value).toBe(10);
    expect(res.slices.find((s) => s.name === "Nung")?.value).toBe(10);
  });

  it("caps item error rate at 100% while preserving full errors count", () => {
    const entries: ProductivityEntry[] = [
      {
        id: "e-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "ORD1",
        item_code: "ITEM-A",
        qty_actual: 10,
        qty_actual_converted: 10,
      },
    ];
    const errors: DataErrorRecord[] = [
      {
        id: "err-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "ORD1",
        item_code: "ITEM-A",
        error_qty: 25,
        error_qty_converted: 25,
        error_code_1: "E1",
        error_stage_1: "TH",
      },
    ];
    const rows = aggregateItemErrorRates(errors, entries, [], []);
    expect(rows[0].errors).toBe(25);
    expect(rows[0].rate).toBe(100);
  });

  it("includes 0-error teams in computeTeamRateRows and 0%-scrap teams in cancelled bar", () => {
    const teams: Team[] = [
      { id: "tm-1", name: "Tổ 1", code: "T1", workshop_id: "ws-1" },
      { id: "tm-2", name: "Tổ 2", code: "T2", workshop_id: "ws-1" },
    ];
    const entries: ProductivityEntry[] = [
      {
        id: "e-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-1",
        order_no: "O1",
        item_code: "I1",
        qty_actual: 100,
        qty_actual_converted: 100,
      },
      {
        id: "e-2",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-2",
        order_no: "O2",
        item_code: "I2",
        qty_actual: 100,
        qty_actual_converted: 100,
      },
    ];
    const errors: DataErrorRecord[] = [
      {
        id: "err-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-1",
        order_no: "O1",
        item_code: "I1",
        error_qty: 10,
        error_qty_converted: 10,
        is_scrapped: true,
      },
    ];

    const rates = computeTeamRateRows(errors, entries, teams);
    expect(rates).toHaveLength(2);
    expect(rates.find((r) => r.team_id === "tm-2")?.value).toBe(0);

    const cancelled = aggregateTeamCancelledOrders(errors, entries, teams);
    expect(cancelled).toHaveLength(2);
    expect(cancelled.find((r) => r.team_id === "tm-2")?.value).toBe(0);
  });

  it("aggregates productivity report per-entry before summing and computes daily KPI ratio", () => {
    const workshops: Workshop[] = [{ id: "ws-1", name: "Xưởng A", code: "XA" }];
    const teams: Team[] = [{ id: "tm-10", name: "Tổ 1", code: "T1", workshop_id: "ws-1" }];
    const entries: ProductivityEntry[] = [
      {
        id: "e-1",
        production_date: "2026-05-01",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "O1",
        item_code: "66-84008-01",
        qty_actual: 1,
      },
      {
        id: "e-2",
        production_date: "2026-05-02",
        workshop_id: "ws-1",
        team_id: "tm-10",
        order_no: "O2",
        item_code: "66-84008-01",
        qty_actual: 1,
      },
    ];
    const stdMap = new Map([["66-84008-01", 1.4]]); // 1*1.4 -> 1 per entry, sum = 2 (not round(2*1.4)=3!)
    const layoutMap = new Map([["66-84008-01", 0.2]]); // max(1, round(0.2)) = 1 per entry, sum = 2

    const rows = groupProductivityByWTT(
      entries,
      workshops,
      teams,
      stdMap,
      layoutMap,
    );
    expect(rows[0].slsp_nang_suat).toBe(2);
    expect(rows[0].slsp_layout).toBe(2);

    const daysMap = buildDataDaysMap(entries);
    expect(daysMap.get("ws-1::tm-10")).toBe(2);

    const totals = buildTeamTotalsRows(rows);
    const daily = buildTeamDailyRows(totals, daysMap, new Map([["tm-10", 5]]));
    expect(daily[0].ns_chuan_khoang).toBe(10);
    expect(daily[0].ratio_pct).toBeCloseTo(20);
  });
});
