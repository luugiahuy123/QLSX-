import { describe, expect, it } from "vitest";
import {
  buildCoeffMap,
  computeLayoutQtyVerboseByPos,
  getBasePrefixByHyphens,
} from "@/utils/layoutRatioHelper";

describe("layoutRatioHelper", () => {
  const coeffMap = buildCoeffMap([
    { id: "00000000-0000-0000-0000-000000000001", item_code: "66-84008-01", layout_ratio: 0.5 },
    { id: "00000000-0000-0000-0000-000000000002", item_code: "66-84008-02", layout_ratio: 0.75 },
    { id: "00000000-0000-0000-0000-000000000003", item_code: "66-84008-03", layout_ratio: 1.0 },
    { id: "00000000-0000-0000-0000-000000000004", item_code: "66-84008-04", layout_ratio: 1.25 },
    { id: "00000000-0000-0000-0000-000000000005", item_code: "66-84008-S2", layout_ratio: 1.4 },
  ]);

  it("extracts base prefix by first two hyphen segments", () => {
    expect(getBasePrefixByHyphens("66-84008-B2-B2")).toBe("66-84008-");
    expect(getBasePrefixByHyphens("INVALID")).toBe("");
  });

  it("computes direct 01..06 code without rounding", () => {
    const res = computeLayoutQtyVerboseByPos("66-84008-02", 10, coeffMap);
    expect(res.total).toBeCloseTo(7.5);
    expect(res.used).toEqual(["66-84008-02"]);
  });

  it("prioritizes direct S code before falling back to 01..0n", () => {
    const direct = computeLayoutQtyVerboseByPos("66-84008-S2", 10, coeffMap);
    expect(direct.total).toBeCloseTo(14);
    expect(direct.used).toEqual(["66-84008-S2"]);

    const fallback = computeLayoutQtyVerboseByPos("66-84008-S3", 10, coeffMap);
    expect(fallback.total).toBeCloseTo(22.5); // 10*(0.5 + 0.75 + 1.0)
    expect(fallback.used).toEqual([
      "66-84008-01",
      "66-84008-02",
      "66-84008-03",
    ]);
  });

  it("selects descending codes from max for B rule and ascending 01..0n for L/X", () => {
    const bRes = computeLayoutQtyVerboseByPos("66-84008-B2", 10, coeffMap);
    expect(bRes.used).toEqual(["66-84008-04", "66-84008-03"]);
    expect(bRes.total).toBeCloseTo(22.5);

    const lRes = computeLayoutQtyVerboseByPos("66-84008-L2", 10, coeffMap);
    expect(lRes.used).toEqual(["66-84008-01", "66-84008-02"]);
    expect(lRes.total).toBeCloseTo(12.5);
  });

  it("returns null total and warning when required codes are missing", () => {
    const missing = computeLayoutQtyVerboseByPos("66-84008-X5", 10, coeffMap);
    expect(missing.total).toBeNull();
    expect(missing.warn).toBeTruthy();
  });
});
