import { beforeEach, describe, expect, it, vi } from "vitest";
import hrApiClient from "@/services/api/hrApiClient";
import {
  hrProfileService,
  pickHrEmployeeProfile,
} from "@/services/hrProfileService";
import { resolveHrAvatarUrl } from "@/utils/storage";

describe("hrProfileService & HR field allowlist (QLSX Version 12)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("extracts only the 8 allowed HR fields and strips sensitive fields", () => {
    const picked = pickHrEmployeeProfile({
      employeeCode: "VGNV00162",
      fullName: "Nguyễn Văn A",
      companyEmail: "a@vinhgiapottery.com",
      companyId: 2,
      avatarPath: "/uploads/avatars/nv00162.jpg",
      citizenId: "079000000000",
      bankAccount: "123456789",
      salary: 25000000,
      phonePersonal: "0909999999",
      currentAssignment: {
        orgUnitName: "Phòng Sản Xuất",
        jobTitleName: "Kỹ sư",
        jobPositionName: "Tổ trưởng sản xuất",
        salaryGrade: "B3",
      },
    });

    expect(picked).toEqual({
      employeeCode: "VGNV00162",
      fullName: "Nguyễn Văn A",
      companyEmail: "a@vinhgiapottery.com",
      companyId: 2,
      avatarPath: "/uploads/avatars/nv00162.jpg",
      currentAssignment: {
        orgUnitName: "Phòng Sản Xuất",
        jobTitleName: "Kỹ sư",
        jobPositionName: "Tổ trưởng sản xuất",
      },
    });
    expect("citizenId" in (picked as unknown as Record<string, unknown>)).toBe(false);
    expect("salary" in (picked as unknown as Record<string, unknown>)).toBe(false);
    expect(
      "salaryGrade" in
        ((picked?.currentAssignment || {}) as unknown as Record<string, unknown>),
    ).toBe(false);
  });

  it("calls GET /Employees/by-code/{employeeCode} via hrApiClient", async () => {
    const getSpy = vi.spyOn(hrApiClient, "get").mockResolvedValue({
      data: {
        employeeCode: "VGNV00162",
        fullName: "Nguyễn Văn A",
        companyEmail: "a@vinhgiapottery.com",
        companyId: 1,
        avatarPath: null,
        currentAssignment: {
          orgUnitName: "Xưởng 1",
          jobTitleName: "Nhân viên",
          jobPositionName: "Thống kê xưởng",
        },
      },
    } as never);

    const profile = await hrProfileService.getEmployeeByCode(" VGNV00162 ");

    expect(getSpy).toHaveBeenCalledWith("/Employees/by-code/VGNV00162");
    expect(profile?.currentAssignment?.orgUnitName).toBe("Xưởng 1");
  });

  it("resolves HR avatarPath via /gateway/hr or preserves absolute URLs", () => {
    expect(resolveHrAvatarUrl("uploads/a.png")).toBe("/gateway/hr/uploads/a.png");
    expect(resolveHrAvatarUrl("/uploads/a.png")).toBe("/gateway/hr/uploads/a.png");
    expect(resolveHrAvatarUrl("https://cdn.example.com/a.png")).toBe(
      "https://cdn.example.com/a.png",
    );
    expect(resolveHrAvatarUrl(null)).toBe("");
  });
});
