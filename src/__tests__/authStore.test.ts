import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  extractPermissionCodes,
  mapAuthToUser,
  normalizeRoles,
  useAuthStore,
} from "@/stores/authStore";
import { authService } from "@/services/authService";

describe("authStore & CentralAuthorization mapping", () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().logout();
    vi.restoreAllMocks();
  });

  it("normalizes roles from both strings and GUID objects", () => {
    const roleUuid = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";
    expect(
      normalizeRoles([
        "ADMIN",
        { id: roleUuid, roleCode: "PRODUCTION_LEAD", roleName: "Tổ trưởng" },
        { code: "QA", name: "Kiểm tra chất lượng" },
      ]),
    ).toEqual([
      { id: "ADMIN", code: "ADMIN", name: "ADMIN" },
      { id: roleUuid, code: "PRODUCTION_LEAD", name: "Tổ trưởng" },
      { id: "QA", code: "QA", name: "Kiểm tra chất lượng" },
    ]);
  });

  it("extracts permission codes from permissionCodes and permissions", () => {
    const codes = extractPermissionCodes({
      userId: 1,
      applicationId: 7,
      applicationCode: "QLSX",
      isSystemAdmin: false,
      hasFullAccess: false,
      permissionCodes: ["QLSX.PRODUCTIVITY.VIEW", "QLSX.ERROR.VIEW"],
      permissions: [{ permissionCode: "QLSX.REPORT.VIEW" }],
    });
    expect(codes).toEqual([
      "QLSX.PRODUCTIVITY.VIEW",
      "QLSX.ERROR.VIEW",
      "QLSX.REPORT.VIEW",
    ]);
  });

  it("maps AuthUserInfoDto + CentralAuthorization to User without localStorage", () => {
    const roleId = "e83a562b-c917-49f0-8bc2-fc4f63eb8a35";
    const user = mapAuthToUser(
      {
        userId: 42,
        employeeCode: "VG0042",
        displayName: "Nguyễn Văn A",
        email: "a@vinhgiapottery.com",
        isSystemAdmin: false,
      },
      {
        userId: 42,
        applicationId: 7,
        applicationCode: "QLSX",
        isSystemAdmin: false,
        hasFullAccess: false,
        roles: [{ id: roleId, code: "QLSX_USER", name: "Nhân viên QLSX" }],
        permissionCodes: ["QLSX.VIEW"],
      },
    );

    expect(user).toEqual({
      id: 42,
      name: "Nguyễn Văn A",
      full_name: "Nguyễn Văn A",
      msnv: "VG0042",
      email: "a@vinhgiapottery.com",
      is_admin: false,
      roles: [{ id: roleId, code: "QLSX_USER", name: "Nhân viên QLSX" }],
    });
  });

  it("grants full access when hasFullAccess is true without requiring roles or menus", async () => {
    vi.spyOn(authService, "me").mockResolvedValue({
      data: {
        userId: 1,
        displayName: "System Admin",
        email: "admin@vinhgiapottery.com",
        employeeCode: "VGNV00162",
        isSystemAdmin: true,
      },
    } as never);
    vi.spyOn(authService, "testQlsxAuth").mockResolvedValue({
      data: { ok: true },
    } as never);
    vi.spyOn(authService, "getQlsxAuthorization").mockResolvedValue({
      data: {
        userId: 1,
        employeeCode: "VGNV00162",
        applicationId: 7,
        applicationCode: "QLSX",
        isSystemAdmin: true,
        hasFullAccess: true,
        roles: [],
        permissions: [],
        permissionCodes: [],
        menus: [],
      },
    } as never);

    const ok = await useAuthStore.getState().hydrateSession({ force: true });
    expect(ok).toBe(true);

    const state = useAuthStore.getState();
    expect(state.hasFullAccess()).toBe(true);
    expect(state.isAdmin()).toBe(true);
    expect(state.hasPermission("workshops.delete")).toBe(true);
    expect(state.hasPermission("teams.create")).toBe(true);
  });

  it("hydrates session via /Auth/me, /test-auth, and /authorization/me without storing tokens in localStorage", async () => {
    localStorage.setItem("auth_token", "legacy-token");
    localStorage.setItem("auth_user", '{"id":999}');

    const roleId = "b7c8d9e0-1234-4abc-9def-0123456789ab";

    vi.spyOn(authService, "me").mockResolvedValue({
      data: {
        userId: 77,
        displayName: "Trần Thị B",
        email: "b@vinhgiapottery.com",
        employeeCode: "VG0077",
        isSystemAdmin: false,
      },
    } as never);
    vi.spyOn(authService, "testQlsxAuth").mockResolvedValue({
      data: { ok: true },
    } as never);
    vi.spyOn(authService, "getQlsxAuthorization").mockResolvedValue({
      data: {
        userId: 77,
        employeeCode: "VG0077",
        applicationId: 7,
        applicationCode: "QLSX",
        isSystemAdmin: false,
        hasFullAccess: false,
        roles: [{ id: roleId, code: "SUPERVISOR", name: "Giám sát" }],
        permissionCodes: ["workshops.view"],
      },
    } as never);

    const ok = await useAuthStore.getState().hydrateSession({ force: true });
    expect(ok).toBe(true);

    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.hasFullAccess()).toBe(false);
    expect(state.isAdmin()).toBe(false);
    expect(state.user?.name).toBe("Trần Thị B");
    expect(state.hasRole("SUPERVISOR")).toBe(true);
    expect(state.hasPermission("WORKSHOPS.VIEW")).toBe(true);
    expect(state.hasPermission("workshops.delete")).toBe(false);
    expect(localStorage.getItem("auth_token")).toBeNull();
    expect(localStorage.getItem("auth_user")).toBeNull();
  });

  it("matches exact permission codes case-insensitively without false alias matching", async () => {
    vi.spyOn(authService, "me").mockResolvedValue({
      data: {
        userId: 500,
        displayName: "HƯNG NGUYỄN",
        email: "hung@vinhgiapottery.com",
        employeeCode: "VGNV00500",
        isSystemAdmin: false,
      },
    } as never);
    vi.spyOn(authService, "testQlsxAuth").mockResolvedValue({
      data: { ok: true },
    } as never);
    vi.spyOn(authService, "getQlsxAuthorization").mockResolvedValue({
      data: {
        userId: 500,
        employeeCode: "VGNV00500",
        applicationId: 7,
        applicationCode: "QLSX",
        isSystemAdmin: false,
        hasFullAccess: false,
        roles: [{ id: "r1", code: "m-maloi", name: "Mã lỗi" }],
        permissionCodes: [
          "error-codes.view",
          "ERROR-CODES.CREATE",
          "MA_LOI.VIEW",
        ],
      },
    } as never);

    const ok = await useAuthStore.getState().hydrateSession({ force: true });
    expect(ok).toBe(true);

    const state = useAuthStore.getState();
    expect(state.hasPermission("error-codes.view")).toBe(true);
    expect(state.hasPermission("ERROR-CODES.VIEW")).toBe(true);
    expect(state.hasPermission("error-codes.create")).toBe(true);
    expect(state.hasPermission("error-codes.delete")).toBe(false);
    expect(state.hasPermission("workshops.view")).toBe(false);
    expect(state.hasPermission("MA_LOI.VIEW")).toBe(true);
  });
});
