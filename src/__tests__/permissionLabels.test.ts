import { describe, expect, it } from "vitest";
import type { CentralAuthorization } from "@/types/auth";
import {
  dedupeAndSortRoles,
  formatPermissionLabel,
  getActionTagColor,
  groupPermissionsByCategory,
  groupPermissionsByModule,
} from "@/utils/permissionLabels";

const baseAuthz: CentralAuthorization = {
  userId: 1,
  applicationId: 7,
  applicationCode: "QLSX",
  isSystemAdmin: false,
};

describe("formatPermissionLabel", () => {
  it("maps standard QLSX module and action codes (case-insensitive) to Vietnamese names", () => {
    expect(formatPermissionLabel("DATA-ERRORS.APPROVE")).toBe(
      "Dữ liệu lỗi — Duyệt",
    );
    expect(formatPermissionLabel("WORKSHOPS.EXPORT_EXCEL")).toBe(
      "Xưởng — Xuất Excel",
    );
    expect(formatPermissionLabel("standard-daily-productivities.view")).toBe(
      "Năng suất theo nhân công — Xem",
    );
    expect(formatPermissionLabel("LAYOUT-STANDARD-PRODUCTIVITIES.UPDATE")).toBe(
      "Năng suất chuẩn theo layout — Cập nhật",
    );
    expect(formatPermissionLabel("ERROR-CODES.CREATE")).toBe(
      "Mã lỗi — Thêm mới",
    );
    expect(formatPermissionLabel("TEAMS.DELETE")).toBe("Tổ — Xóa");
    expect(formatPermissionLabel("STAGES.PRINT")).toBe("Công đoạn — In");
  });

  it("prefers moduleName/actionName or name from authorization.permissions when provided", () => {
    const authzWithPerms: CentralAuthorization = {
      ...baseAuthz,
      permissions: [
        {
          code: "WORKSHOPS.VIEW",
          moduleName: "Xưởng sản xuất",
          actionName: "Xem danh sách",
        },
        {
          permissionCode: "CUSTOM.ACTION",
          name: "Quyền tùy chỉnh",
        },
      ],
    };

    expect(formatPermissionLabel("WORKSHOPS.VIEW", authzWithPerms)).toBe(
      "Xưởng sản xuất — Xem danh sách",
    );
    expect(formatPermissionLabel("CUSTOM.ACTION", authzWithPerms)).toBe(
      "Quyền tùy chỉnh",
    );
  });

  it("uses authorization.menus module name if available and falls back to raw code for unknown permissions", () => {
    const authzWithMenus: CentralAuthorization = {
      ...baseAuthz,
      menus: [{ code: "custom-mod", name: "Module mới" }],
    };

    expect(formatPermissionLabel("custom-mod.view", authzWithMenus)).toBe(
      "Module mới — Xem",
    );
    expect(formatPermissionLabel("UNKNOWN-MODULE.UNKNOWN")).toBe(
      "UNKNOWN-MODULE.UNKNOWN",
    );
    expect(formatPermissionLabel("")).toBe("");
  });
});

describe("groupPermissionsByModule", () => {
  it("groups permissions by module and sorts both modules and actions in standard order", () => {
    const groups = groupPermissionsByModule([
      "DATA-ERRORS.EXPORT_EXCEL",
      "DATA-ERRORS.VIEW",
      "DATA-ERRORS.APPROVE",
      "ERROR-CODES.DELETE",
      "ERROR-CODES.VIEW",
      "ERROR-CODES.CREATE",
      "WORKSHOPS.UPDATE",
    ]);

    expect(groups.map((g) => g.moduleKey)).toEqual([
      "error-codes",
      "workshops",
      "data-errors",
    ]);
    expect(groups.map((g) => g.moduleLabel)).toEqual([
      "Mã lỗi",
      "Xưởng",
      "Dữ liệu lỗi",
    ]);

    expect(groups[0].items.map((i) => i.actionLabel)).toEqual([
      "Xem",
      "Thêm mới",
      "Xóa",
    ]);
    expect(groups[2].items.map((i) => i.actionLabel)).toEqual([
      "Xem",
      "Duyệt",
      "Xuất Excel",
    ]);
  });

  it("deduplicates case-insensitively and puts permissions without dots into Quyền khác at the end", () => {
    const groups = groupPermissionsByModule([
      "WORKSHOPS.VIEW",
      "workshops.view",
      "SPECIAL_ACCESS",
      "   ",
    ]);

    expect(groups.map((g) => g.moduleKey)).toEqual(["workshops", "__other__"]);
    expect(groups[0].items).toHaveLength(1);
    expect(groups[1]).toEqual({
      moduleKey: "__other__",
      moduleLabel: "Quyền khác",
      items: [
        {
          code: "SPECIAL_ACCESS",
          actionKey: "special_access",
          actionLabel: "SPECIAL_ACCESS",
        },
      ],
    });
  });

  it("returns expected Ant Design tag colors for standard actions", () => {
    expect(getActionTagColor("view")).toBe("blue");
    expect(getActionTagColor("create")).toBe("green");
    expect(getActionTagColor("update")).toBe("orange");
    expect(getActionTagColor("delete")).toBe("red");
    expect(getActionTagColor("approve")).toBe("purple");
    expect(getActionTagColor("print")).toBe("geekblue");
    expect(getActionTagColor("export_excel")).toBe("cyan");
    expect(getActionTagColor("unknown")).toBe("default");
  });
});

describe("dedupeAndSortRoles & groupPermissionsByCategory", () => {
  it("deduplicates roles case-insensitively and sorts by QLSX ROLE_ORDER", () => {
    const sorted = dedupeAndSortRoles([
      { id: "1", code: "m-hesolayout", name: "Hệ số layout" },
      { id: "2", code: "m-to", name: "Tổ" },
      { id: "3", code: "M-TO", name: "Tổ" },
      { id: "4", code: "m-maloi", name: "Mã lỗi" },
      { id: "5", code: "m-custom", name: "Vai trò khác" },
    ]);

    expect(sorted.map((r) => r.code)).toEqual([
      "m-maloi",
      "m-to",
      "m-hesolayout",
      "m-custom",
    ]);
  });

  it("groups modules into business categories and omits empty categories", () => {
    const grouped = groupPermissionsByModule([
      "ERROR-CODES.VIEW",
      "WORKSHOPS.VIEW",
      "DATA-ERRORS.VIEW",
      "PRODUCTIVITY-REPORTS.VIEW",
    ]);
    const categorized = groupPermissionsByCategory(grouped);

    expect(categorized.map((c) => c.categoryLabel)).toEqual([
      "Danh mục",
      "Nhập liệu",
      "Báo cáo & Thống kê",
    ]);
    expect(categorized[0].modules.map((m) => m.moduleKey)).toEqual([
      "error-codes",
      "workshops",
    ]);
    expect(categorized[1].modules.map((m) => m.moduleKey)).toEqual([
      "data-errors",
    ]);
    expect(categorized[2].modules.map((m) => m.moduleKey)).toEqual([
      "productivity-reports",
    ]);

    const onlyDanhMuc = groupPermissionsByCategory(
      groupPermissionsByModule(["WORKSHOPS.VIEW"]),
    );
    expect(onlyDanhMuc).toHaveLength(1);
    expect(onlyDanhMuc[0].categoryKey).toBe("danh-muc");
  });
});
