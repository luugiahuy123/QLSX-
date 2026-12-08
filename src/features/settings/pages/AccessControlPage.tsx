import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Empty,
  Modal,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  ReloadOutlined,
  SaveOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useSearchParams } from "react-router-dom";
import { rbacService } from "@/services/rbacService";
import type {
  RbacActionDto,
  RbacModuleDto,
  RbacPermissionDto,
  RbacRoleDto,
  RbacRolePermissionDto,
} from "@/types/rbac";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { showToast } from "@/utils/toast";
import { RbacHardDeleteModal } from "../components/RbacHardDeleteModal";

const { Text } = Typography;

const ALL_OPTION_VALUE = "__ALL__";

const CRUD_ACTIONS = ["view", "create", "update", "delete"];
const REPORT_ACTIONS = ["view", "export_excel"];
const VIEW_ONLY = ["view"];

const QUICK_GRANT_PRESETS: Array<{
  roleCode: string;
  moduleCode: string;
  actions: string[] | "ALL";
}> = [
  { roleCode: "M-MALOI", moduleCode: "error-codes", actions: CRUD_ACTIONS },
  { roleCode: "M-XUONG", moduleCode: "workshops", actions: CRUD_ACTIONS },
  { roleCode: "M-TO", moduleCode: "teams", actions: CRUD_ACTIONS },
  { roleCode: "M-TO", moduleCode: "workshops", actions: VIEW_ONLY },
  { roleCode: "M-CONGDOAN", moduleCode: "stages", actions: CRUD_ACTIONS },
  { roleCode: "M-HESOCHUAN", moduleCode: "standard-coefficients", actions: CRUD_ACTIONS },
  { roleCode: "M-HESOLAYOUT", moduleCode: "layout-coefficients", actions: CRUD_ACTIONS },
  { roleCode: "M-HESOLAYOUT", moduleCode: "standard-product-areas", actions: VIEW_ONLY },
  { roleCode: "M-NSTN", moduleCode: "standard-daily-productivities", actions: CRUD_ACTIONS },
  { roleCode: "M-NSTN", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-NSCTLAYOUT", moduleCode: "layout-standard-productivities", actions: CRUD_ACTIONS },
  { roleCode: "M-NSCTLAYOUT", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-DIENTICHCHUAN", moduleCode: "standard-product-areas", actions: CRUD_ACTIONS },
  { roleCode: "M-DLNS", moduleCode: "productivity-entries", actions: CRUD_ACTIONS },
  { roleCode: "M-DLNS", moduleCode: "workshops", actions: VIEW_ONLY },
  { roleCode: "M-DLNS", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-ERROR", moduleCode: "data-errors", actions: CRUD_ACTIONS },
  { roleCode: "M-ERROR", moduleCode: "workshops", actions: VIEW_ONLY },
  { roleCode: "M-ERROR", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-ERROR", moduleCode: "stages", actions: VIEW_ONLY },
  { roleCode: "M-ERROR", moduleCode: "error-codes", actions: VIEW_ONLY },
  { roleCode: "M-BCNS", moduleCode: "productivity-reports", actions: REPORT_ACTIONS },
  { roleCode: "M-BCNS", moduleCode: "workshops", actions: VIEW_ONLY },
  { roleCode: "M-BCNS", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "error-reports", actions: REPORT_ACTIONS },
  { roleCode: "M-TKL", moduleCode: "data-errors", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "productivity-entries", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "workshops", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "teams", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "stages", actions: VIEW_ONLY },
  { roleCode: "M-TKL", moduleCode: "error-codes", actions: VIEW_ONLY },
];

interface SummaryRow {
  rowKey: string;
  roleId: string;
  roleName: string;
  roleCode: string;
  moduleId: string;
  moduleName: string;
  moduleCode: string;
  perms: string[];
  permItems: Array<{ id?: string; label: string }>;
}

export const AccessControlPage: React.FC = () => {
  const isSystemAdmin = useAuthStore((s) =>
    Boolean(s.authorization?.isSystemAdmin || s.authUser?.isSystemAdmin),
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const [hardDeleteRpTarget, setHardDeleteRpTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const initialRoleParam = searchParams.get("roleId");
  const initialRoleId = initialRoleParam?.trim()
    ? initialRoleParam.trim()
    : ALL_OPTION_VALUE;

  const [initLoading, setInitLoading] = useState(false);
  const [roleLoading, setRoleLoading] = useState(false);
  const [modPermsLoading, setModPermsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [quickGranting, setQuickGranting] = useState(false);

  const [roles, setRoles] = useState<RbacRoleDto[]>([]);
  const [modules, setModules] = useState<RbacModuleDto[]>([]);
  const [allActions, setAllActions] = useState<RbacActionDto[]>([]);
  const [allPermissions, setAllPermissions] = useState<RbacPermissionDto[]>([]);

  const [selectedRoleId, setSelectedRoleId] = useState<string | undefined>(
    initialRoleId,
  );
  const [selectedModuleId, setSelectedModuleId] = useState<string | undefined>();

  const [rolePermissions, setRolePermissions] = useState<RbacRolePermissionDto[]>(
    [],
  );
  const [roleModules, setRoleModules] = useState<RbacModuleDto[]>([]);
  const [modulePermissions, setModulePermissions] = useState<
    RbacPermissionDto[]
  >([]);

  const [checkedPermissionIds, setCheckedPermissionIds] = useState<string[]>(
    [],
  );
  const [checkedActionCodes, setCheckedActionCodes] = useState<string[]>([]);
  const [summaryPage, setSummaryPage] = useState(1);

  const isAllRoles = selectedRoleId === ALL_OPTION_VALUE;
  const isAllModules = selectedModuleId === ALL_OPTION_VALUE;

  const loadBaseData = useCallback(async () => {
    setInitLoading(true);
    try {
      const [roleList, moduleList, actionList, permList] = await Promise.all([
        rbacService.getRoles(),
        rbacService.getModules(),
        rbacService.getActions(),
        rbacService.getPermissions(),
      ]);
      setRoles(roleList);
      setModules(moduleList);
      setAllActions(actionList);
      setAllPermissions(permList);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Role và Module",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setInitLoading(false);
    }
  }, []);

  const loadRoleData = useCallback(
    async (roleId: string, currentRoles: RbacRoleDto[]) => {
      setRoleLoading(true);
      try {
        if (roleId === ALL_OPTION_VALUE) {
          if (currentRoles.length === 0) {
            setRolePermissions([]);
            setRoleModules([]);
            return;
          }
          const results = await Promise.all(
            currentRoles.map(async (r) => {
              try {
                const perms = await rbacService.getRolePermissions(r.id);
                return perms.map((p) => ({ ...p, roleId: p.roleId ?? r.id }));
              } catch {
                return [] as RbacRolePermissionDto[];
              }
            }),
          );
          setRolePermissions(results.flat());
          setRoleModules([]);
        } else {
          const [rpList, rmList] = await Promise.all([
            rbacService.getRolePermissions(roleId),
            rbacService.getRoleModules(roleId),
          ]);
          setRolePermissions(rpList);
          setRoleModules(rmList);
        }
      } catch (err) {
        showToast.error({
          message: "Không thể tải quyền hiện tại của Role",
          description: extractAxiosErrorMessage(err),
        });
      } finally {
        setRoleLoading(false);
      }
    },
    [],
  );

  const loadModulePermissions = useCallback(async (moduleId: string) => {
    setModPermsLoading(true);
    try {
      const perms = await rbacService.getPermissions(moduleId);
      setModulePermissions(perms);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Permission của Module",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setModPermsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBaseData();
  }, [loadBaseData]);

  useEffect(() => {
    if (selectedRoleId !== undefined) {
      void loadRoleData(selectedRoleId, roles);
    } else {
      setRolePermissions([]);
      setRoleModules([]);
    }
  }, [selectedRoleId, roles, loadRoleData]);

  useEffect(() => {
    if (selectedModuleId && selectedModuleId !== ALL_OPTION_VALUE) {
      void loadModulePermissions(selectedModuleId);
    } else {
      setModulePermissions([]);
    }
  }, [selectedModuleId, loadModulePermissions]);

  // Đồng bộ các permissionIds đã cấp khi chọn 1 Role + 1 Module cụ thể
  useEffect(() => {
    if (
      selectedRoleId === undefined ||
      selectedRoleId === ALL_OPTION_VALUE ||
      selectedModuleId === undefined ||
      selectedModuleId === ALL_OPTION_VALUE
    ) {
      setCheckedPermissionIds([]);
      return;
    }
    const modulePermIdSet = new Set(modulePermissions.map((p) => p.id));
    const currentChecked = rolePermissions
      .filter((rp) => {
        const rpModId = rp.moduleId ?? rp.permission?.moduleId;
        if (rpModId != null) {
          return String(rpModId) === selectedModuleId;
        }
        return modulePermIdSet.has(rp.permissionId);
      })
      .map((rp) => rp.permissionId);
    setCheckedPermissionIds(Array.from(new Set(currentChecked)));
  }, [selectedRoleId, selectedModuleId, rolePermissions, modulePermissions]);

  const actionCodeById = useMemo(
    () => new Map(allActions.map((a) => [a.id, a.code.trim().toLowerCase()])),
    [allActions],
  );

  const permsByModuleId = useMemo(() => {
    const map = new Map<string, RbacPermissionDto[]>();
    for (const p of allPermissions) {
      const list = map.get(p.moduleId) || [];
      list.push(p);
      map.set(p.moduleId, list);
    }
    return map;
  }, [allPermissions]);

  const handleRoleChange = (nextId?: string) => {
    setSelectedRoleId(nextId);
    setCheckedActionCodes([]);
    if (nextId !== undefined) {
      setSearchParams({ roleId: String(nextId) });
    } else {
      setSearchParams({});
      setSelectedModuleId(undefined);
    }
  };

  const executeBatchSave = async (
    targetRoles: RbacRoleDto[],
    targetModules: RbacModuleDto[],
    useActionCodes: boolean,
  ) => {
    setSaving(true);
    let okCount = 0;
    const errs: string[] = [];
    const total = targetRoles.length * targetModules.length;
    try {
      const selectedCodeSet = new Set(
        checkedActionCodes.map((c) => c.trim().toLowerCase()),
      );

      for (const role of targetRoles) {
        for (const mod of targetModules) {
          let permissionIds: string[];
          if (useActionCodes) {
            const modPerms = permsByModuleId.get(mod.id) || [];
            permissionIds = modPerms
              .filter((p) => {
                const actCode = (
                  p.actionCode ||
                  p.action?.code ||
                  actionCodeById.get(p.actionId) ||
                  ""
                )
                  .trim()
                  .toLowerCase();
                return selectedCodeSet.has(actCode);
              })
              .map((p) => p.id);
          } else {
            permissionIds = checkedPermissionIds;
          }

          try {
            await rbacService.updateRoleModulePermissions(
              role.id,
              mod.id,
              permissionIds,
            );
            okCount += 1;
          } catch (err) {
            errs.push(
              `${role.code}→${mod.code}: ${extractAxiosErrorMessage(err)}`,
            );
          }
        }
      }

      if (selectedRoleId !== undefined) {
        await loadRoleData(selectedRoleId, roles);
      }

      if (errs.length === 0) {
        showToast.success({
          message:
            total === 1
              ? "Cập nhật quyền của Role trên Module thành công"
              : `Đã cập nhật thành công ${okCount}/${total} cặp Role–Module`,
        });
      } else {
        showToast.warning({
          message: `Hoàn tất ${okCount}/${total} cặp Role–Module`,
          description: errs.slice(0, 3).join(" | "),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = () => {
    if (selectedRoleId === undefined || selectedModuleId === undefined) return;

    const targetRoles = isAllRoles
      ? roles
      : roles.filter((r) => r.id === selectedRoleId);
    const targetModules = isAllModules
      ? modules
      : modules.filter((m) => m.id === selectedModuleId);

    if (targetRoles.length === 0 || targetModules.length === 0) {
      showToast.warning({
        message: "Không có Role hoặc Module phù hợp để lưu",
      });
      return;
    }

    if (!isAllRoles && !isAllModules) {
      void executeBatchSave(targetRoles, targetModules, false);
      return;
    }

    const total = targetRoles.length * targetModules.length;
    const scopeLabel =
      isAllRoles && isAllModules
        ? `Tất cả ${targetRoles.length} Role × Tất cả ${targetModules.length} Module (${total} cặp)`
        : isAllRoles
          ? `Tất cả ${targetRoles.length} Role trên Module "${targetModules[0].name}"`
          : `Role "${targetRoles[0].name}" trên Tất cả ${targetModules.length} Module`;

    Modal.confirm({
      title: "Xác nhận áp dụng phân quyền hàng loạt",
      content: (
        <div>
          <p style={{ marginBottom: 6 }}>
            Bạn chuẩn bị thay thế quyền cho phạm vi:{" "}
            <strong>{scopeLabel}</strong>.
          </p>
          <Text type="secondary" style={{ fontSize: 12.5 }}>
            Các quyền trên mỗi cặp Role–Module trong phạm vi sẽ được cập nhật
            theo lựa chọn hiện tại.
          </Text>
        </div>
      ),
      okText: "Xác nhận lưu",
      cancelText: "Huỷ",
      onOk: () => executeBatchSave(targetRoles, targetModules, isAllModules),
    });
  };

  const handleQuickGrantDefaults = async () => {
    setQuickGranting(true);
    try {
      const [latestRoles, latestModules, allPerms, latestActions] =
        await Promise.all([
          rbacService.getRoles(),
          rbacService.getModules(),
          rbacService.getPermissions(),
          rbacService.getActions(),
        ]);

      const roleByCode = new Map(
        latestRoles.map((r) => [r.code.trim().toUpperCase(), r]),
      );
      const moduleByCode = new Map(
        latestModules.map((m) => [m.code.trim().toUpperCase(), m]),
      );
      const actCodeById = new Map(
        latestActions.map((a) => [a.id, a.code.trim().toLowerCase()]),
      );

      const permsMap = new Map<string, RbacPermissionDto[]>();
      for (const p of allPerms) {
        const list = permsMap.get(p.moduleId) || [];
        list.push(p);
        permsMap.set(p.moduleId, list);
      }

      const matchedPlans: Array<{
        role: RbacRoleDto;
        module: RbacModuleDto;
        permissionIds: string[];
        label: string;
      }> = [];
      const missingNotes: string[] = [];

      for (const preset of QUICK_GRANT_PRESETS) {
        const role = roleByCode.get(preset.roleCode.toUpperCase());
        const mod = moduleByCode.get(preset.moduleCode.toUpperCase());
        if (!role || !mod) {
          missingNotes.push(
            `${preset.roleCode}${!role ? " (thiếu Role)" : ""} ↔ ${preset.moduleCode}${!mod ? " (thiếu Module)" : ""}`,
          );
          continue;
        }

        const modPerms = permsMap.get(mod.id) || [];
        const permissionIds =
          preset.actions === "ALL"
            ? modPerms.map((p) => p.id)
            : modPerms
                .filter((p) => {
                  const actCode = (
                    p.actionCode ||
                    p.action?.code ||
                    actCodeById.get(p.actionId) ||
                    ""
                  )
                    .trim()
                    .toLowerCase();
                  return preset.actions.includes(actCode);
                })
                .map((p) => p.id);

        if (permissionIds.length === 0) {
          missingNotes.push(
            `${preset.roleCode} ↔ ${preset.moduleCode} (chưa có Permission phù hợp)`,
          );
          continue;
        }

        matchedPlans.push({
          role,
          module: mod,
          permissionIds,
          label: `${role.code} → ${mod.code} (${permissionIds.length} quyền)`,
        });
      }

      if (matchedPlans.length === 0) {
        showToast.warning({
          message: "Không có cặp Role–Module nào khớp",
          description:
            "Vui lòng tạo đủ Module và Role trước khi phân quyền nhanh.",
        });
        return;
      }

      Modal.confirm({
        title: `Phân quyền nhanh mặc định (${matchedPlans.length}/${QUICK_GRANT_PRESETS.length} cặp)`,
        width: 640,
        okText: "Thực hiện phân quyền",
        cancelText: "Huỷ",
        content: (
          <div>
            <p style={{ marginBottom: 8 }}>
              Sẽ áp dụng quyền cho <strong>{matchedPlans.length}</strong> cặp
              Role ↔ Module:
            </p>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                maxHeight: 220,
                overflowY: "auto",
              }}
            >
              {matchedPlans.map((p) => (
                <Tag color="blue" key={p.label} style={{ margin: 0 }}>
                  {p.label}
                </Tag>
              ))}
            </div>
            {missingNotes.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 12 }}
                message={`Bỏ qua ${missingNotes.length} mục chưa đủ dữ liệu`}
                description={missingNotes.join(" · ")}
              />
            )}
          </div>
        ),
        onOk: async () => {
          setQuickGranting(true);
          let okCount = 0;
          const errs: string[] = [];
          try {
            for (const plan of matchedPlans) {
              try {
                await rbacService.updateRoleModulePermissions(
                  plan.role.id,
                  plan.module.id,
                  plan.permissionIds,
                );
                okCount += 1;
              } catch (err) {
                errs.push(
                  `${plan.role.code}: ${extractAxiosErrorMessage(err)}`,
                );
              }
            }

            if (selectedRoleId !== undefined) {
              await loadRoleData(selectedRoleId, latestRoles);
            }

            if (errs.length === 0) {
              showToast.success({
                message: `Phân quyền nhanh thành công ${okCount}/${matchedPlans.length} cặp Role–Module`,
              });
            } else {
              showToast.warning({
                message: `Hoàn tất ${okCount}/${matchedPlans.length} cặp`,
                description: errs.slice(0, 3).join(" | "),
              });
            }
          } finally {
            setQuickGranting(false);
          }
        },
      });
    } catch (err) {
      showToast.error({
        message: "Không thể chuẩn bị dữ liệu phân quyền nhanh",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setQuickGranting(false);
    }
  };

  const summaryRows = useMemo<SummaryRow[]>(() => {
    const roleMap = new Map(roles.map((r) => [r.id, r]));
    const moduleMap = new Map(modules.map((m) => [m.id, m]));
    const permMap = new Map<string, RbacPermissionDto>();
    for (const p of allPermissions) {
      permMap.set(p.id, p);
    }
    for (const p of modulePermissions) {
      permMap.set(p.id, p);
    }
    const actionMap = new Map<string, RbacActionDto>(
      allActions.map((a) => [a.id, a]),
    );
    const actionByCodeMap = new Map<string, RbacActionDto>(
      allActions.map((a) => [a.code.trim().toLowerCase(), a]),
    );
    const map = new Map<string, SummaryRow>();

    if (!isAllRoles && selectedRoleId !== undefined) {
      const roleObj = roleMap.get(selectedRoleId);
      for (const m of roleModules) {
        if (
          selectedModuleId &&
          selectedModuleId !== ALL_OPTION_VALUE &&
          m.id !== selectedModuleId
        ) {
          continue;
        }
        const key = `${selectedRoleId}-${m.id}`;
        map.set(key, {
          rowKey: key,
          roleId: selectedRoleId,
          roleName: roleObj?.name || `Role #${selectedRoleId}`,
          roleCode: roleObj?.code || "",
          moduleId: m.id,
          moduleName: m.name,
          moduleCode: m.code,
          perms: [],
          permItems: [],
        });
      }
    }

    for (const rp of rolePermissions) {
      const permObj = rp.permission ?? permMap.get(rp.permissionId);
      const rId = rp.roleId ?? (isAllRoles ? "" : selectedRoleId) ?? "";
      const mId =
        rp.moduleId ?? rp.permission?.moduleId ?? permObj?.moduleId ?? "";
      if (!rId || !mId) continue;
      if (
        selectedModuleId &&
        selectedModuleId !== ALL_OPTION_VALUE &&
        mId !== selectedModuleId
      ) {
        continue;
      }

      const key = `${rId}-${mId}`;
      if (!map.has(key)) {
        const rObj = roleMap.get(rId);
        const mObj = moduleMap.get(mId);
        map.set(key, {
          rowKey: key,
          roleId: rId,
          roleName: rObj?.name || `Role #${rId}`,
          roleCode: rObj?.code || "",
          moduleId: mId,
          moduleName: rp.moduleName || mObj?.name || `Module #${mId}`,
          moduleCode: rp.moduleCode || mObj?.code || "",
          perms: [],
          permItems: [],
        });
      }
      const entry = map.get(key)!;
      const actionId =
        rp.actionId ?? permObj?.actionId ?? permObj?.action?.id ?? "";
      const actionObj = actionId ? actionMap.get(actionId) : undefined;
      const actionCode =
        rp.actionCode ||
        permObj?.actionCode ||
        permObj?.action?.code ||
        actionObj?.code ||
        "";
      const actionByCode = actionCode
        ? actionByCodeMap.get(actionCode.trim().toLowerCase())
        : undefined;
      const label =
        rp.actionName ||
        permObj?.actionName ||
        permObj?.action?.name ||
        actionObj?.name ||
        actionByCode?.name ||
        permObj?.name ||
        actionCode ||
        rp.permissionCode ||
        permObj?.permissionCode ||
        permObj?.code ||
        `#${rp.permissionId}`;
      if (!entry.perms.includes(label)) {
        entry.perms.push(label);
        entry.permItems.push({ id: rp.id, label });
      }
    }
    return Array.from(map.values());
  }, [
    isAllRoles,
    selectedRoleId,
    selectedModuleId,
    roles,
    modules,
    roleModules,
    rolePermissions,
    allPermissions,
    allActions,
    modulePermissions,
  ]);

  const summaryColumns: ColumnsType<SummaryRow> = [
    {
      title: "STT",
      key: "stt",
      width: 64,
      align: "center",
      render: (_, __, idx) => (summaryPage - 1) * 20 + idx + 1,
    },
    ...(isAllRoles
      ? [
          {
            title: "Role",
            key: "role",
            width: 210,
            align: "left" as const,
            render: (_: unknown, r: SummaryRow) => (
              <div style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
                <div style={{ fontWeight: 600 }}>{r.roleName}</div>
                {r.roleCode && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {r.roleCode}
                  </Text>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      title: "Module đã cấp",
      key: "module",
      width: 240,
      align: "left",
      render: (_, r) => (
        <div style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          <div style={{ fontWeight: 600 }}>{r.moduleName}</div>
          {r.moduleCode && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.moduleCode}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: "Quyền hiệu lực",
      dataIndex: "perms",
      align: "left",
      render: (_: string[], r) =>
        r.permItems.length > 0 ? (
          <Space wrap size={[4, 4]}>
            {r.permItems.map((item) => (
              <Tag color="blue" key={item.id || item.label} style={{ margin: 0 }}>
                <span>{item.label}</span>
                {isSystemAdmin && item.id && (
                  <Tooltip title="Xóa vĩnh viễn">
                    <DeleteOutlined
                      style={{
                        color: "#dc2626",
                        marginLeft: 6,
                        cursor: "pointer",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHardDeleteRpTarget({
                          id: item.id!,
                          name: `${r.roleCode || r.roleName} → ${r.moduleCode || r.moduleName}: ${item.label}`,
                        });
                      }}
                    />
                  </Tooltip>
                )}
              </Tag>
            ))}
          </Space>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Thao tác",
      key: "ops",
      width: 120,
      align: "center",
      render: (_, r) => (
        <Button
          size="small"
          onClick={() => {
            setSelectedRoleId(r.roleId);
            setSearchParams({ roleId: String(r.roleId) });
            setSelectedModuleId(r.moduleId);
          }}
        >
          Chỉnh sửa
        </Button>
      ),
    },
  ];

  const allModulePermIds = useMemo(
    () => modulePermissions.map((p) => p.id),
    [modulePermissions],
  );
  const allPermsChecked =
    allModulePermIds.length > 0 &&
    allModulePermIds.every((id) => checkedPermissionIds.includes(id));

  const allActionCodeList = useMemo(
    () => allActions.map((a) => a.code.trim().toLowerCase()),
    [allActions],
  );
  const allActionsChecked =
    allActionCodeList.length > 0 &&
    allActionCodeList.every((c) => checkedActionCodes.includes(c));

  const saveButtonLabel =
    isAllRoles && isAllModules
      ? "Lưu cho Tất cả Role & Module"
      : isAllRoles
        ? "Lưu quyền cho Tất cả Role"
        : isAllModules
          ? "Lưu quyền cho Tất cả Module"
          : "Lưu quyền trên Module này";

  return (
    <Spin spinning={initLoading}>
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <Card size="small" style={{ background: "#f8fbfd" }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Space wrap>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                popupMatchSelectWidth={false}
                placeholder="1. Chọn Role…"
                value={selectedRoleId}
                onChange={handleRoleChange}
                style={{ width: 280 }}
                options={[
                  { label: "Tất cả Role", value: ALL_OPTION_VALUE },
                  ...roles.map((r) => ({
                    label: `${r.name} (${r.code})`,
                    value: r.id,
                  })),
                ]}
              />

              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                popupMatchSelectWidth={false}
                placeholder="2. Chọn Module cần phân quyền…"
                value={selectedModuleId}
                disabled={selectedRoleId === undefined}
                onChange={setSelectedModuleId}
                style={{ width: 320 }}
                options={[
                  { label: "Tất cả Module", value: ALL_OPTION_VALUE },
                  ...modules.map((m) => ({
                    label: `${m.name} (${m.code})`,
                    value: m.id,
                  })),
                ]}
              />
            </Space>

            <Space wrap>
              <Button
                icon={<ThunderboltOutlined />}
                onClick={handleQuickGrantDefaults}
                loading={quickGranting}
                disabled={initLoading}
              >
                Phân quyền nhanh mặc định
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={() => {
                  void loadBaseData();
                  if (selectedRoleId !== undefined) {
                    void loadRoleData(selectedRoleId, roles);
                  }
                  if (selectedModuleId && selectedModuleId !== ALL_OPTION_VALUE) {
                    void loadModulePermissions(selectedModuleId);
                  }
                }}
                loading={initLoading || roleLoading || modPermsLoading}
              >
                Tải lại
              </Button>
            </Space>
          </div>
        </Card>

        {selectedRoleId === undefined ? (
          <Card size="small">
            <Empty description="Vui lòng chọn Role (hoặc 'Tất cả Role') và Module (hoặc 'Tất cả Module') để cấu hình quyền." />
          </Card>
        ) : (
          <>
            {selectedModuleId !== undefined ? (
              <Card
                size="small"
                title={
                  isAllModules
                    ? `Chọn Action áp dụng cho ${isAllRoles ? "Tất cả Role" : "Role đang chọn"} trên Tất cả Module`
                    : `Quyền trên Module đang chọn (${isAllRoles ? "Áp dụng cho Tất cả Role" : "Role đang chọn"})`
                }
                extra={
                  <Space>
                    <Checkbox
                      checked={isAllModules ? allActionsChecked : allPermsChecked}
                      indeterminate={
                        isAllModules
                          ? checkedActionCodes.length > 0 && !allActionsChecked
                          : checkedPermissionIds.length > 0 && !allPermsChecked
                      }
                      disabled={
                        isAllModules
                          ? allActionCodeList.length === 0
                          : allModulePermIds.length === 0
                      }
                      onChange={(e) => {
                        if (isAllModules) {
                          setCheckedActionCodes(
                            e.target.checked ? allActionCodeList : [],
                          );
                        } else {
                          setCheckedPermissionIds(
                            e.target.checked ? allModulePermIds : [],
                          );
                        }
                      }}
                    >
                      Chọn tất cả
                    </Checkbox>
                    <Button
                      type="primary"
                      icon={<SaveOutlined />}
                      loading={saving}
                      onClick={handleSavePermissions}
                    >
                      {saveButtonLabel}
                    </Button>
                  </Space>
                }
              >
                <Spin spinning={modPermsLoading || roleLoading}>
                  {isAllModules ? (
                    allActions.length === 0 ? (
                      <Alert
                        type="warning"
                        showIcon
                        message="Chưa tải được danh sách Action từ Backend."
                      />
                    ) : (
                      <Checkbox.Group
                        value={checkedActionCodes}
                        onChange={(vals) =>
                          setCheckedActionCodes(vals.map((v) => String(v)))
                        }
                        style={{ width: "100%" }}
                      >
                        <Row gutter={[12, 12]}>
                          {allActions.map((act) => {
                            const code = act.code.trim().toLowerCase();
                            return (
                              <Col xs={24} sm={12} md={8} key={act.id}>
                                <Checkbox value={code}>
                                  <span style={{ fontWeight: 600 }}>
                                    {act.name}
                                  </span>{" "}
                                  <Tag
                                    color="geekblue"
                                    style={{
                                      marginLeft: 4,
                                      fontFamily: "monospace",
                                    }}
                                  >
                                    {act.code}
                                  </Tag>
                                </Checkbox>
                              </Col>
                            );
                          })}
                        </Row>
                      </Checkbox.Group>
                    )
                  ) : modulePermissions.length === 0 ? (
                    <Alert
                      type="warning"
                      showIcon
                      message="Module này chưa có Permission nào"
                      description="Vào mục 'Module & Quyền' → Tab 'Permission' để tạo Permission cho Module này."
                    />
                  ) : (
                    <Checkbox.Group
                      value={checkedPermissionIds}
                      onChange={(vals) =>
                        setCheckedPermissionIds(vals.map((v) => String(v)))
                      }
                      style={{ width: "100%" }}
                    >
                      <Row gutter={[12, 12]}>
                        {modulePermissions.map((p) => {
                          const code =
                            p.permissionCode ||
                            p.code ||
                            `${p.moduleCode || ""}.${p.actionCode || p.action?.code || ""}`;
                          const label =
                            p.actionName ||
                            p.action?.name ||
                            p.name ||
                            p.actionCode ||
                            `Permission #${p.id}`;
                          return (
                            <Col xs={24} sm={12} md={8} key={p.id}>
                              <Checkbox value={p.id}>
                                <span style={{ fontWeight: 600 }}>{label}</span>{" "}
                                {code && code !== "." && (
                                  <Tag
                                    color="blue"
                                    style={{
                                      marginLeft: 4,
                                      fontFamily: "monospace",
                                    }}
                                  >
                                    {code}
                                  </Tag>
                                )}
                              </Checkbox>
                            </Col>
                          );
                        })}
                      </Row>
                    </Checkbox.Group>
                  )}
                </Spin>
              </Card>
            ) : (
              <Alert
                type="info"
                showIcon
                message="Chọn một Module (hoặc 'Tất cả Module') ở ô số 2, hoặc bấm 'Chỉnh sửa' trong bảng tổng hợp bên dưới."
              />
            )}

            <Card
              size="small"
              title={`Tổng hợp Module & Quyền hiện có (${summaryRows.length} dòng)`}
            >
              <Table
                rowKey="rowKey"
                size="small"
                loading={roleLoading}
                columns={summaryColumns}
                dataSource={summaryRows}
                pagination={
                  summaryRows.length > 20
                    ? {
                        current: summaryPage,
                        pageSize: 20,
                        onChange: (p) => setSummaryPage(p),
                      }
                    : false
                }
              />
            </Card>
          </>
        )}
      </Space>

      <RbacHardDeleteModal
        open={Boolean(hardDeleteRpTarget)}
        targetName={hardDeleteRpTarget?.name || ""}
        supportsCascade={false}
        onExecute={() =>
          rbacService.hardDeleteRolePermission(hardDeleteRpTarget!.id)
        }
        onClose={() => setHardDeleteRpTarget(null)}
        onSuccess={async () => {
          if (selectedRoleId !== undefined) {
            await loadRoleData(selectedRoleId, roles);
          }
        }}
      />
    </Spin>
  );
};

export default AccessControlPage;
