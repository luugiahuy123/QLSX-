import type { CentralAuthorization } from "@/types/auth";
import type { Role } from "@/types/models";

export const MODULE_LABELS: Record<string, string> = {
  "error-codes": "Mã lỗi",
  workshops: "Xưởng",
  teams: "Tổ",
  stages: "Công đoạn",
  "standard-coefficients": "Hệ số chuẩn",
  "layout-coefficients": "Hệ số layout",
  "standard-daily-productivities": "Năng suất theo nhân công",
  "layout-standard-productivities": "Năng suất chuẩn theo layout",
  "standard-product-areas": "Diện tích chuẩn",
  "productivity-entries": "Dữ liệu năng suất",
  "data-errors": "Dữ liệu lỗi",
  "productivity-reports": "Báo cáo năng suất",
  "error-reports": "Thống kê lỗi",
};

export const ACTION_LABELS: Record<string, string> = {
  view: "Xem",
  create: "Thêm mới",
  update: "Cập nhật",
  delete: "Xóa",
  approve: "Duyệt",
  print: "In",
  export_excel: "Xuất Excel",
};

export const MODULE_ORDER: string[] = [
  "error-codes",
  "workshops",
  "teams",
  "stages",
  "standard-coefficients",
  "layout-coefficients",
  "standard-daily-productivities",
  "layout-standard-productivities",
  "standard-product-areas",
  "productivity-entries",
  "data-errors",
  "productivity-reports",
  "error-reports",
];

export const ACTION_ORDER: string[] = [
  "view",
  "create",
  "update",
  "delete",
  "approve",
  "print",
  "export_excel",
];

export const ROLE_ORDER: string[] = [
  "m-maloi",
  "m-xuong",
  "m-to",
  "m-congdoan",
  "m-hesochuan",
  "m-hesolayout",
  "m-nstn",
  "m-nsctlayout",
  "m-dientichchuan",
  "m-dlns",
  "m-error",
  "m-bcns",
  "m-tkl",
];

const ACTION_TAG_COLORS: Record<string, string> = {
  view: "blue",
  create: "green",
  update: "orange",
  delete: "red",
  approve: "purple",
  print: "geekblue",
  export_excel: "cyan",
};

export function getActionTagColor(actionKey: string): string {
  return ACTION_TAG_COLORS[actionKey.trim().toLowerCase()] ?? "default";
}

export interface PermissionActionItem {
  code: string;
  actionKey: string;
  actionLabel: string;
}

export interface GroupedPermissionModule {
  moduleKey: string;
  moduleLabel: string;
  items: PermissionActionItem[];
}

function findPermissionMeta(
  upperCode: string,
  authorization?: CentralAuthorization | null,
): { moduleName: string; actionName: string; name: string } {
  if (!Array.isArray(authorization?.permissions)) {
    return { moduleName: "", actionName: "", name: "" };
  }
  for (const item of authorization.permissions) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const itemCode = String(obj.code ?? obj.permissionCode ?? "")
      .trim()
      .toUpperCase();
    if (itemCode !== upperCode) continue;

    const moduleName =
      typeof obj.moduleName === "string" ? obj.moduleName.trim() : "";
    const actionName =
      typeof obj.actionName === "string" ? obj.actionName.trim() : "";
    const name = typeof obj.name === "string" ? obj.name.trim() : "";
    return { moduleName, actionName, name };
  }
  return { moduleName: "", actionName: "", name: "" };
}

function findMenuModuleName(
  moduleKey: string,
  authorization?: CentralAuthorization | null,
): string {
  if (!Array.isArray(authorization?.menus)) return "";
  for (const menu of authorization.menus) {
    if (!menu || typeof menu !== "object") continue;
    const m = menu as Record<string, unknown>;
    const mCode = String(m.code ?? "").trim().toLowerCase();
    const mName = typeof m.name === "string" ? m.name.trim() : "";
    if (mCode === moduleKey && mName) {
      return mName;
    }
  }
  return "";
}

/**
 * Chuyển đổi mã permission (vd: DATA-ERRORS.APPROVE) sang tên hiển thị tiếng Việt.
 */
export function formatPermissionLabel(
  code: string,
  authorization?: CentralAuthorization | null,
): string {
  const trimmed = String(code ?? "").trim();
  if (!trimmed) return "";

  const upper = trimmed.toUpperCase();
  const meta = findPermissionMeta(upper, authorization);
  if (meta.moduleName && meta.actionName) {
    return `${meta.moduleName} — ${meta.actionName}`;
  }
  if (meta.name && meta.name.toUpperCase() !== upper) {
    return meta.name;
  }

  const lastDot = trimmed.lastIndexOf(".");
  if (lastDot > 0 && lastDot < trimmed.length - 1) {
    const rawModule = trimmed.slice(0, lastDot).trim();
    const rawAction = trimmed.slice(lastDot + 1).trim();
    const moduleKey = rawModule.toLowerCase();
    const actionKey = rawAction.toLowerCase();

    const moduleName =
      findMenuModuleName(moduleKey, authorization) || MODULE_LABELS[moduleKey];
    const actionName = ACTION_LABELS[actionKey];
    if (moduleName && actionName) {
      return `${moduleName} — ${actionName}`;
    }
    if (moduleName) {
      return `${moduleName} — ${rawAction}`;
    }
  }

  return trimmed;
}

/**
 * Gom nhóm và sắp xếp danh sách mã permission theo chức năng (module) và hành động (action).
 */
export function groupPermissionsByModule(
  codes: string[],
  authorization?: CentralAuthorization | null,
): GroupedPermissionModule[] {
  const seen = new Set<string>();
  const groups = new Map<string, GroupedPermissionModule>();

  for (const rawCode of codes) {
    const trimmed = String(rawCode ?? "").trim();
    if (!trimmed) continue;

    const upper = trimmed.toUpperCase();
    if (seen.has(upper)) continue;
    seen.add(upper);

    const meta = findPermissionMeta(upper, authorization);
    const lastDot = trimmed.lastIndexOf(".");

    let moduleKey: string;
    let moduleLabel: string;
    let actionKey: string;
    let actionLabel: string;

    if (lastDot > 0 && lastDot < trimmed.length - 1) {
      const rawModule = trimmed.slice(0, lastDot).trim();
      const rawAction = trimmed.slice(lastDot + 1).trim();
      moduleKey = rawModule.toLowerCase();
      actionKey = rawAction.toLowerCase();

      moduleLabel =
        meta.moduleName ||
        findMenuModuleName(moduleKey, authorization) ||
        MODULE_LABELS[moduleKey] ||
        rawModule;

      actionLabel =
        meta.actionName ||
        ACTION_LABELS[actionKey] ||
        (meta.name && meta.name.toUpperCase() !== upper ? meta.name : rawAction);
    } else {
      moduleKey = "__other__";
      moduleLabel = "Quyền khác";
      actionKey = trimmed.toLowerCase();
      actionLabel =
        meta.name && meta.name.toUpperCase() !== upper ? meta.name : trimmed;
    }

    let group = groups.get(moduleKey);
    if (!group) {
      group = {
        moduleKey,
        moduleLabel,
        items: [],
      };
      groups.set(moduleKey, group);
    }

    group.items.push({
      code: trimmed,
      actionKey,
      actionLabel,
    });
  }

  const moduleOrderIndex = new Map<string, number>(
    MODULE_ORDER.map((m, idx) => [m, idx]),
  );
  const actionOrderIndex = new Map<string, number>(
    ACTION_ORDER.map((a, idx) => [a, idx]),
  );

  const result = Array.from(groups.values());
  for (const group of result) {
    group.items.sort((a, b) => {
      const ia = actionOrderIndex.get(a.actionKey);
      const ib = actionOrderIndex.get(b.actionKey);
      if (ia !== undefined && ib !== undefined) return ia - ib;
      if (ia !== undefined) return -1;
      if (ib !== undefined) return 1;
      return a.actionLabel.localeCompare(b.actionLabel, "vi");
    });
  }

  result.sort((a, b) => {
    if (a.moduleKey === "__other__" && b.moduleKey !== "__other__") return 1;
    if (b.moduleKey === "__other__" && a.moduleKey !== "__other__") return -1;
    const ia = moduleOrderIndex.get(a.moduleKey);
    const ib = moduleOrderIndex.get(b.moduleKey);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return a.moduleLabel.localeCompare(b.moduleLabel, "vi");
  });

  return result;
}

export interface PermissionCategoryGroup {
  categoryKey: "danh-muc" | "nhap-lieu" | "bao-cao" | "khac";
  categoryLabel: string;
  modules: GroupedPermissionModule[];
}

const CATEGORY_DEFS: Array<{
  key: PermissionCategoryGroup["categoryKey"];
  label: string;
  moduleKeys: string[];
}> = [
  {
    key: "danh-muc",
    label: "Danh mục",
    moduleKeys: [
      "error-codes",
      "workshops",
      "teams",
      "stages",
      "standard-coefficients",
      "layout-coefficients",
      "standard-daily-productivities",
      "layout-standard-productivities",
      "standard-product-areas",
    ],
  },
  {
    key: "nhap-lieu",
    label: "Nhập liệu",
    moduleKeys: ["productivity-entries", "data-errors"],
  },
  {
    key: "bao-cao",
    label: "Báo cáo & Thống kê",
    moduleKeys: ["productivity-reports", "error-reports"],
  },
];

/**
 * Loại bỏ vai trò trùng lặp (theo mã hoặc tên, không phân biệt hoa thường) và sắp xếp theo thứ tự nghiệp vụ QLSX.
 */
export function dedupeAndSortRoles(roles: Role[]): Role[] {
  const seen = new Set<string>();
  const unique: Role[] = [];

  for (const role of roles) {
    const codeKey = String(role.code ?? "").trim().toLowerCase();
    const nameKey = String(role.name ?? "").trim().toLowerCase();
    const key = codeKey || nameKey;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(role);
  }

  const roleOrderIndex = new Map<string, number>(
    ROLE_ORDER.map((r, idx) => [r, idx]),
  );

  return unique.sort((a, b) => {
    const ka = String(a.code ?? "").trim().toLowerCase();
    const kb = String(b.code ?? "").trim().toLowerCase();
    const ia = roleOrderIndex.get(ka);
    const ib = roleOrderIndex.get(kb);
    if (ia !== undefined && ib !== undefined) return ia - ib;
    if (ia !== undefined) return -1;
    if (ib !== undefined) return 1;
    return String(a.name || a.code || "").localeCompare(
      String(b.name || b.code || ""),
      "vi",
    );
  });
}

/**
 * Gom nhóm các chức năng quyền theo phân hệ nghiệp vụ (Danh mục, Nhập liệu, Báo cáo & Thống kê, Khác).
 */
export function groupPermissionsByCategory(
  groups: GroupedPermissionModule[],
): PermissionCategoryGroup[] {
  const keyToCategory = new Map<string, PermissionCategoryGroup["categoryKey"]>();
  for (const def of CATEGORY_DEFS) {
    for (const mKey of def.moduleKeys) {
      keyToCategory.set(mKey, def.key);
    }
  }

  const buckets = new Map<
    PermissionCategoryGroup["categoryKey"],
    GroupedPermissionModule[]
  >([
    ["danh-muc", []],
    ["nhap-lieu", []],
    ["bao-cao", []],
    ["khac", []],
  ]);

  for (const group of groups) {
    const catKey = keyToCategory.get(group.moduleKey) ?? "khac";
    buckets.get(catKey)?.push(group);
  }

  const result: PermissionCategoryGroup[] = [];
  for (const def of CATEGORY_DEFS) {
    const mods = buckets.get(def.key) ?? [];
    if (mods.length > 0) {
      result.push({
        categoryKey: def.key,
        categoryLabel: def.label,
        modules: mods,
      });
    }
  }

  const otherMods = buckets.get("khac") ?? [];
  if (otherMods.length > 0) {
    result.push({
      categoryKey: "khac",
      categoryLabel: "Khác",
      modules: otherMods,
    });
  }

  return result;
}
