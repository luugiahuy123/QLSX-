import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient, {
  clearQlsxCsrfToken,
  ensureQlsxCsrfToken,
  qlsxCsrfClient,
} from "@/services/api/qlsxApiClient";
import { rbacService } from "@/services/rbacService";
import { parseRbacCascadeConflict } from "@/features/settings/components/RbacHardDeleteModal";

describe("rbacService & CSRF (QLSX Backend Version 10)", () => {
  beforeEach(() => {
    clearQlsxCsrfToken();
    vi.restoreAllMocks();
  });

  it("calls QLSX /api/rbac/* endpoints for modules, actions, permissions, roles, and users", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const modId = "e83a562b-c917-49f0-8bc2-fc4f63eb8a35";
    const roleId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

    await rbacService.getModules();
    await rbacService.getModules(true);
    await rbacService.getActions();
    await rbacService.getPermissions();
    await rbacService.getPermissions(modId);
    await rbacService.getRoles();
    await rbacService.getRoles(true);
    await rbacService.getRolePermissions(roleId);
    await rbacService.getRoleModules(roleId);
    await rbacService.getUsers();
    await rbacService.getUserRoles({ employeeCode: "VGNV00162", roleId });

    expect(getSpy).toHaveBeenNthCalledWith(1, "/rbac/modules");
    expect(getSpy).toHaveBeenNthCalledWith(2, "/rbac/modules", {
      params: { includeInactive: true },
    });
    expect(getSpy).toHaveBeenNthCalledWith(3, "/rbac/actions");
    expect(getSpy).toHaveBeenNthCalledWith(4, "/rbac/permissions", {
      params: undefined,
    });
    expect(getSpy).toHaveBeenNthCalledWith(5, "/rbac/permissions", {
      params: { moduleId: modId },
    });
    expect(getSpy).toHaveBeenNthCalledWith(6, "/rbac/roles");
    expect(getSpy).toHaveBeenNthCalledWith(7, "/rbac/roles", {
      params: { includeInactive: true },
    });
    expect(getSpy).toHaveBeenNthCalledWith(8, "/rbac/role-permissions", {
      params: { roleId },
    });
    expect(getSpy).toHaveBeenNthCalledWith(9, `/rbac/roles/${roleId}/modules`);
    expect(getSpy).toHaveBeenNthCalledWith(10, "/rbac/users");
    expect(getSpy).toHaveBeenNthCalledWith(11, "/rbac/user-roles", {
      params: { employeeCode: "VGNV00162", roleId },
    });
  });

  it("replaces role permissions on a single module and assigns user roles using employeeCodes and GUIDs", async () => {
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: {} } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: {} } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ data: {} } as never);

    const roleId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";
    const moduleId = "e83a562b-c917-49f0-8bc2-fc4f63eb8a35";
    const permIds = [
      "11111111-1111-4111-8111-111111111111",
      "22222222-2222-4222-8222-222222222222",
    ];
    const userRoleId = "33333333-3333-4333-8333-333333333333";

    await rbacService.updateRoleModulePermissions(roleId, moduleId, permIds);
    expect(putSpy).toHaveBeenCalledWith(
      `/rbac/roles/${roleId}/modules/${moduleId}/permissions`,
      { permissionIds: permIds },
    );

    await rbacService.assignUserRoles({
      employeeCodes: ["VGNV00162"],
      roleId,
      moduleId: null,
      confirmBulkScope: true,
    });
    expect(postSpy).toHaveBeenCalledWith("/rbac/user-roles", {
      employeeCodes: ["VGNV00162"],
      roleId,
      moduleId: null,
      confirmBulkScope: true,
    });

    await rbacService.revokeUserRole(userRoleId);
    expect(deleteSpy).toHaveBeenCalledWith(`/rbac/user-roles/${userRoleId}`);
  });

  it("fetches and caches CSRF token from GET /authorization/csrf", async () => {
    const csrfSpy = vi
      .spyOn(qlsxCsrfClient, "get")
      .mockResolvedValue({
        data: { token: "csrf-token-123", headerName: "X-CSRF-TOKEN" },
      } as never);

    const first = await ensureQlsxCsrfToken();
    const second = await ensureQlsxCsrfToken();

    expect(first).toEqual({
      token: "csrf-token-123",
      headerName: "X-CSRF-TOKEN",
    });
    expect(second).toEqual(first);
    expect(csrfSpy).toHaveBeenCalledTimes(1);
    expect(csrfSpy).toHaveBeenCalledWith("/authorization/csrf");
  });

  it("calls hard-delete endpoints without confirmCascade by default and with confirmCascade=true on confirm", async () => {
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ data: {} } as never);

    await rbacService.hardDeleteModule("mod-1");
    await rbacService.hardDeleteModule("mod-1", true);
    await rbacService.hardDeletePermission("perm-1");
    await rbacService.hardDeletePermission("perm-1", true);
    await rbacService.hardDeleteRole("role-1");
    await rbacService.hardDeleteRole("role-1", true);
    await rbacService.hardDeleteRolePermission("rp-1");

    expect(deleteSpy).toHaveBeenNthCalledWith(1, "/rbac/modules/mod-1/hard-delete", undefined);
    expect(deleteSpy).toHaveBeenNthCalledWith(2, "/rbac/modules/mod-1/hard-delete", { params: { confirmCascade: true } });
    expect(deleteSpy).toHaveBeenNthCalledWith(3, "/rbac/permissions/perm-1/hard-delete", undefined);
    expect(deleteSpy).toHaveBeenNthCalledWith(4, "/rbac/permissions/perm-1/hard-delete", { params: { confirmCascade: true } });
    expect(deleteSpy).toHaveBeenNthCalledWith(5, "/rbac/roles/role-1/hard-delete", undefined);
    expect(deleteSpy).toHaveBeenNthCalledWith(6, "/rbac/roles/role-1/hard-delete", { params: { confirmCascade: true } });
    expect(deleteSpy).toHaveBeenNthCalledWith(7, "/rbac/role-permissions/rp-1/hard-delete");
  });

  it("parses HTTP 409 RBAC_DELETE_CONFIRM_REQUIRED with affected counts", () => {
    const err = new AxiosError(
      "Conflict",
      "ERR_BAD_REQUEST",
      undefined,
      undefined,
      {
        status: 409,
        statusText: "Conflict",
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: {
          code: "RBAC_DELETE_CONFIRM_REQUIRED",
          message: "Role đang được gán cho người dùng và quyền.",
          counts: {
            rolePermissions: 5,
            userRoles: 3,
          },
        },
      },
    );

    const parsed = parseRbacCascadeConflict(err);
    expect(parsed).toEqual({
      message: "Role đang được gán cho người dùng và quyền.",
      counts: [
        { key: "rolePermissions", label: "Phân quyền Role", count: 5 },
        { key: "userRoles", label: "Gán Role cho người dùng", count: 3 },
      ],
    });
  });
});
