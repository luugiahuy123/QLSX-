import { describe, expect, it } from "vitest";
import {
  computeLayoutQtyRounded,
  computeStandardQty,
} from "@/features/productivity/utils/productivityCalc";
import {
  calculateErrorQtyConverted,
  extractBundleCode,
} from "@/features/data-error/utils/bundleConversion";
import { canEditLayoutDimensions } from "@/features/danh-muc/utils/layoutCoeffRules";

describe("productivityCalc & bundleConversion & layoutCoeffRules", () => {
  it("rounds standard qty to nearest integer", () => {
    expect(computeStandardQty(10, 0.254)).toBe(3);
    expect(computeStandardQty(10, 0.256)).toBe(3);
    expect(computeStandardQty(10, undefined)).toBeNull();
  });

  it("applies Math.max(1, Math.round(product)) for positive layout output", () => {
    expect(computeLayoutQtyRounded(1, 0.12).value).toBe(1);
    expect(computeLayoutQtyRounded(10, 0.24).value).toBe(2);
    expect(computeLayoutQtyRounded(0, 0.5).value).toBe(0);
    expect(computeLayoutQtyRounded(10, undefined)).toEqual({
      value: null,
      reason: "Thiếu hệ số layout",
    });
  });

  it("extracts bundle code and converts error qty to 4 decimals", () => {
    expect(extractBundleCode("66-84008-S3-AA")).toBe("S3");
    expect(extractBundleCode("66-84008-X6")).toBe("X6");
    expect(calculateErrorQtyConverted(5, "66-84008-X6")).toBe(20);
    expect(calculateErrorQtyConverted(1.23456, "66-84008-S2-AA")).toBe(2.4691);
  });

  it("allows editing dimensions only when char 10 is '0' or chars 10-11 are 'S1'", () => {
    expect(canEditLayoutDimensions("66-84008-01")).toBe(true);
    expect(canEditLayoutDimensions("66-84008-s1")).toBe(true);
    expect(canEditLayoutDimensions("66-84008-S2")).toBe(false);
    expect(canEditLayoutDimensions("66-84008-B2")).toBe(false);
    expect(canEditLayoutDimensions("SHORT")).toBe(false);
  });
});
