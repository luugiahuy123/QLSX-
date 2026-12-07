import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient, {
  clearQlsxCsrfToken,
  ensureQlsxCsrfToken,
  qlsxCsrfClient,
} from "@/services/api/qlsxApiClient";
import { rbacService } from "@/services/rbacService";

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
    await rbacService.getActions();
    await rbacService.getPermissions();
    await rbacService.getPermissions(modId);
    await rbacService.getRoles();
    await rbacService.getRolePermissions(roleId);
    await rbacService.getRoleModules(roleId);
    await rbacService.getUsers();
    await rbacService.getUserRoles({ employeeCode: "VGNV00162", roleId });

    expect(getSpy).toHaveBeenNthCalledWith(1, "/rbac/modules");
    expect(getSpy).toHaveBeenNthCalledWith(2, "/rbac/actions");
    expect(getSpy).toHaveBeenNthCalledWith(3, "/rbac/permissions", {
      params: undefined,
    });
    expect(getSpy).toHaveBeenNthCalledWith(4, "/rbac/permissions", {
      params: { moduleId: modId },
    });
    expect(getSpy).toHaveBeenNthCalledWith(5, "/rbac/roles");
    expect(getSpy).toHaveBeenNthCalledWith(6, "/rbac/role-permissions", {
      params: { roleId },
    });
    expect(getSpy).toHaveBeenNthCalledWith(7, `/rbac/roles/${roleId}/modules`);
    expect(getSpy).toHaveBeenNthCalledWith(8, "/rbac/users");
    expect(getSpy).toHaveBeenNthCalledWith(9, "/rbac/user-roles", {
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
});
