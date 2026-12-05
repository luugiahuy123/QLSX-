import { describe, expect, it } from "vitest";
import { isRulePresent, validateItemCodeRule } from "@/utils/itemRuleHelper";

describe("itemRuleHelper", () => {
  it("rejects codes shorter than 11 characters", () => {
    const res = validateItemCodeRule("66-84008-0");
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain("11");
  });

  it("accepts 01..06 for group 0 and rejects 00 or 07", () => {
    for (let i = 1; i <= 6; i++) {
      expect(isRulePresent(`66-84008-0${i}-AA`)).toBe(true);
    }
    expect(isRulePresent("66-84008-00-AA")).toBe(false);
    expect(isRulePresent("66-84008-07-AA")).toBe(false);
  });

  it("validates S1..S6, L2..L5, B2..B5, X1..X6, F1 strictly", () => {
    expect(isRulePresent("66-84008-S1")).toBe(true);
    expect(isRulePresent("66-84008-S6")).toBe(true);
    expect(isRulePresent("66-84008-L2")).toBe(true);
    expect(isRulePresent("66-84008-L1")).toBe(false);
    expect(isRulePresent("66-84008-L6")).toBe(false);
    expect(isRulePresent("66-84008-B3")).toBe(true);
    expect(isRulePresent("66-84008-B1")).toBe(false);
    expect(isRulePresent("66-84008-B6")).toBe(false);
    expect(isRulePresent("66-84008-X6")).toBe(true);
    expect(isRulePresent("66-84008-F1")).toBe(true);
    expect(isRulePresent("66-84008-F2")).toBe(false);
    expect(isRulePresent("66-84008-Z1")).toBe(false);
  });
});
