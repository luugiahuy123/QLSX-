import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  StopOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { rbacService } from "@/services/rbacService";
import type {
  RbacActionDto,
  RbacModuleDto,
  RbacPermissionDto,
} from "@/types/rbac";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { showToast } from "@/utils/toast";
import { RbacHardDeleteModal } from "../components/RbacHardDeleteModal";

interface ModuleFormValues {
  code: string;
  name: string;
}

interface PermissionFormValues {
  moduleId: string;
  actionId: string;
}

const QUICK_CREATE_MODULES: Array<{ code: string; name: string }> = [
  { code: "error-codes", name: "Mã lỗi" },
  { code: "workshops", name: "Xưởng" },
  { code: "teams", name: "Tổ" },
  { code: "stages", name: "Công đoạn" },
  { code: "standard-coefficients", name: "Hệ số chuẩn" },
  { code: "layout-coefficients", name: "Hệ số layout" },
  { code: "standard-daily-productivities", name: "Năng suất theo nhân công" },
  { code: "layout-standard-productivities", name: "Năng suất chuẩn theo layout" },
  { code: "standard-product-areas", name: "Diện tích chuẩn" },
  { code: "productivity-entries", name: "Dữ liệu năng suất" },
  { code: "data-errors", name: "Dữ liệu lỗi" },
  { code: "productivity-reports", name: "Báo cáo năng suất" },
  { code: "error-reports", name: "Thống kê lỗi" },
];

function isRowActive(row: { isActive?: boolean | number; status?: number }): boolean {
  if (row.isActive !== undefined) {
    return row.isActive === true || row.isActive === 1;
  }
  if (row.status !== undefined) {
    return row.status === 1;
  }
  return true;
}

export const MenuPermissionCatalogPage: React.FC = () => {
  const isSystemAdmin = useAuthStore((s) =>
    Boolean(s.authorization?.isSystemAdmin || s.authUser?.isSystemAdmin),
  );
  const [activeTab, setActiveTab] = useState("modules");
  const [hardDeleteTarget, setHardDeleteTarget] = useState<{
    kind: "module" | "permission";
    id: string;
    name: string;
  } | null>(null);

  // --- Modules ---
  const [modulesLoading, setModulesLoading] = useState(false);
  const [modules, setModules] = useState<RbacModuleDto[]>([]);
  const [moduleKeyword, setModuleKeyword] = useState("");
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<RbacModuleDto | null>(null);
  const [moduleSubmitting, setModuleSubmitting] = useState(false);
  const [quickCreating, setQuickCreating] = useState(false);
  const [moduleForm] = Form.useForm<ModuleFormValues>();

  // --- Actions ---
  const [actionsLoading, setActionsLoading] = useState(false);
  const [actions, setActions] = useState<RbacActionDto[]>([]);

  // --- Permissions ---
  const [permsLoading, setPermsLoading] = useState(false);
  const [permissions, setPermissions] = useState<RbacPermissionDto[]>([]);
  const [filterModuleId, setFilterModuleId] = useState<string | undefined>();
  const [permKeyword, setPermKeyword] = useState("");
  const [permModalOpen, setPermModalOpen] = useState(false);
  const [permSubmitting, setPermSubmitting] = useState(false);
  const [permForm] = Form.useForm<PermissionFormValues>();

  const loadModules = useCallback(async () => {
    setModulesLoading(true);
    try {
      setModules(await rbacService.getModules(true));
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Module",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setModulesLoading(false);
    }
  }, []);

  const loadActions = useCallback(async () => {
    setActionsLoading(true);
    try {
      setActions(await rbacService.getActions());
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Action",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setActionsLoading(false);
    }
  }, []);

  const loadPermissions = useCallback(async (moduleId?: string) => {
    setPermsLoading(true);
    try {
      setPermissions(await rbacService.getPermissions(moduleId));
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Permission",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setPermsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadModules(), loadActions()]);
  }, [loadModules, loadActions]);

  useEffect(() => {
    void loadPermissions(filterModuleId);
  }, [filterModuleId, loadPermissions]);

  const moduleMap = useMemo(() => {
    const map = new Map<string, RbacModuleDto>();
    for (const m of modules) map.set(m.id, m);
    return map;
  }, [modules]);

  const actionMap = useMemo(() => {
    const map = new Map<string, RbacActionDto>();
    for (const a of actions) map.set(a.id, a);
    return map;
  }, [actions]);

  const filteredModules = useMemo(() => {
    const q = moduleKeyword.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        (m.code || "").toLowerCase().includes(q) ||
        (m.name || "").toLowerCase().includes(q),
    );
  }, [modules, moduleKeyword]);

  const filteredPermissions = useMemo(() => {
    const q = permKeyword.trim().toLowerCase();
    if (!q) return permissions;
    return permissions.filter((p) => {
      const mod = p.module || moduleMap.get(p.moduleId);
      const act = p.action || actionMap.get(p.actionId);
      const code = (
        p.permissionCode ||
        p.code ||
        `${p.moduleCode || mod?.code || ""}.${p.actionCode || act?.code || ""}`
      ).toLowerCase();
      const mName = (p.moduleName || mod?.name || "").toLowerCase();
      const aName = (p.actionName || act?.name || "").toLowerCase();
      return code.includes(q) || mName.includes(q) || aName.includes(q);
    });
  }, [permissions, permKeyword, moduleMap, actionMap]);

  // --- Module Handlers ---
  const openCreateModule = () => {
    setEditingModule(null);
    moduleForm.setFieldsValue({ code: "", name: "" });
    setModuleModalOpen(true);
  };

  const openEditModule = (record: RbacModuleDto) => {
    setEditingModule(record);
    moduleForm.setFieldsValue({ code: record.code, name: record.name });
    setModuleModalOpen(true);
  };

  const handleSaveModule = async () => {
    try {
      const values = await moduleForm.validateFields();
      setModuleSubmitting(true);
      if (editingModule) {
        await rbacService.updateModule(editingModule.id, values);
        showToast.success({ message: "Cập nhật Module thành công" });
      } else {
        await rbacService.createModule(values);
        showToast.success({
          message: "Thêm Module thành công",
          description: "Backend đã tự động khởi tạo các Permission tương ứng.",
        });
      }
      setModuleModalOpen(false);
      await Promise.all([loadModules(), loadPermissions(filterModuleId)]);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu Module thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setModuleSubmitting(false);
    }
  };

  const handleDeactivateModule = async (id: string) => {
    try {
      await rbacService.deactivateModule(id);
      showToast.success({ message: "Đã ngừng sử dụng Module" });
      await Promise.all([loadModules(), loadPermissions(filterModuleId)]);
    } catch (err) {
      showToast.error({
        message: "Ngừng sử dụng Module thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const handleQuickCreateModules = () => {
    const existingCodes = new Set(
      modules.map((m) => (m.code || "").trim().toUpperCase()).filter(Boolean),
    );
    const missing = QUICK_CREATE_MODULES.filter(
      (item) => !existingCodes.has(item.code.toUpperCase()),
    );

    if (missing.length === 0) {
      showToast.info({
        message: `Đã đủ ${QUICK_CREATE_MODULES.length} Module`,
        description: `Tất cả ${QUICK_CREATE_MODULES.length} Module theo giao diện QLSX đều đã tồn tại.`,
      });
      return;
    }

    const skippedCount = QUICK_CREATE_MODULES.length - missing.length;
    Modal.confirm({
      title: `Tạo nhanh ${missing.length} Module QLSX`,
      content: (
        <div>
          <p style={{ marginBottom: 8 }}>
            Sẽ tạo mới <strong>{missing.length}</strong> Module chưa có
            {skippedCount > 0 ? ` (bỏ qua ${skippedCount} Module đã tồn tại)` : ""}:
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {missing.map((m) => (
              <Tag color="blue" key={m.code} style={{ margin: 0 }}>
                {m.code} — {m.name}
              </Tag>
            ))}
          </div>
        </div>
      ),
      okText: "Tạo ngay",
      cancelText: "Huỷ",
      width: 560,
      onOk: async () => {
        setQuickCreating(true);
        let successCount = 0;
        const failedItems: string[] = [];
        try {
          for (const item of missing) {
            try {
              await rbacService.createModule(item);
              successCount += 1;
            } catch (err) {
              failedItems.push(
                `${item.code}: ${extractAxiosErrorMessage(err)}`,
              );
            }
          }

          await Promise.all([loadModules(), loadPermissions(filterModuleId)]);

          if (failedItems.length === 0) {
            showToast.success({
              message: `Đã tạo thành công ${successCount} Module`,
              description: "Backend đã tự khởi tạo Permission tương ứng.",
            });
          } else {
            showToast.warning({
              message: `Tạo thành công ${successCount}/${missing.length} Module`,
              description: failedItems.slice(0, 3).join(" | "),
            });
          }
        } finally {
          setQuickCreating(false);
        }
      },
    });
  };

  // --- Permission Create Handler ---
  const openCreatePerm = () => {
    permForm.setFieldsValue({
      moduleId: filterModuleId,
      actionId: undefined,
    });
    setPermModalOpen(true);
  };

  const handleCreatePerm = async () => {
    try {
      const values = await permForm.validateFields();
      setPermSubmitting(true);
      await rbacService.createPermission({
        moduleId: values.moduleId,
        actionId: values.actionId,
      });
      showToast.success({ message: "Tạo Permission thành công" });
      setPermModalOpen(false);
      await loadPermissions(filterModuleId);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Tạo Permission thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setPermSubmitting(false);
    }
  };

  const moduleColumns: ColumnsType<RbacModuleDto> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      render: (_, __, idx) => <span className="tabular-nums">{idx + 1}</span>,
    },
    {
      title: "Mã Module",
      dataIndex: "code",
      width: 220,
      align: "center",
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: "Tên Module",
      dataIndex: "name",
      align: "left",
      render: (name: string) => (
        <span style={{ fontWeight: 600, whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
      ),
    },
    {
      title: "Trạng thái",
      key: "status",
      width: 140,
      align: "center",
      render: (_, r) => {
        const active = isRowActive(r);
        return (
          <Tag color={active ? "green" : "default"}>
            {active ? "Đang dùng" : "Ngưng sử dụng"}
          </Tag>
        );
      },
    },
    {
      title: "Thao tác",
      key: "ops",
      width: 150,
      align: "center",
      render: (_, r) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEditModule(r)}
          />
          {isRowActive(r) && (
            <Popconfirm
              title="Ngừng sử dụng Module này?"
              onConfirm={() => handleDeactivateModule(r.id)}
            >
              <Button size="small" danger icon={<StopOutlined />} />
            </Popconfirm>
          )}
          {isSystemAdmin && (
            <Tooltip title="Xóa vĩnh viễn">
              <Button
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  setHardDeleteTarget({
                    kind: "module",
                    id: r.id,
                    name: `${r.name} (${r.code})`,
                  })
                }
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const actionColumns: ColumnsType<RbacActionDto> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      render: (_, __, idx) => <span className="tabular-nums">{idx + 1}</span>,
    },
    {
      title: "Mã Action",
      dataIndex: "code",
      width: 180,
      align: "center",
      render: (code: string) => <Tag color="geekblue">{code}</Tag>,
    },
    {
      title: "Tên Action",
      dataIndex: "name",
      align: "left",
      render: (name: string) => (
        <span style={{ fontWeight: 600, whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
      ),
    },
    {
      title: "Mô tả",
      dataIndex: "description",
      align: "left",
      render: (d?: string | null) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {d || "—"}
        </span>
      ),
    },
  ];

  const permColumns: ColumnsType<RbacPermissionDto> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      render: (_, __, idx) => <span className="tabular-nums">{idx + 1}</span>,
    },
    {
      title: "Mã quyền",
      key: "permCode",
      width: 240,
      align: "center",
      render: (_, p) => {
        const mod = p.module || moduleMap.get(p.moduleId);
        const act = p.action || actionMap.get(p.actionId);
        const code =
          p.permissionCode ||
          p.code ||
          `${p.moduleCode || mod?.code || p.moduleId}.${p.actionCode || act?.code || p.actionId}`;
        return (
          <Tag color="blue" style={{ fontFamily: "monospace" }}>
            {code}
          </Tag>
        );
      },
    },
    {
      title: "Module",
      key: "module",
      align: "left",
      render: (_, p) => {
        const mod = p.module || moduleMap.get(p.moduleId);
        return (
          <div style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
            <div style={{ fontWeight: 600 }}>
              {p.moduleName || mod?.name || `Module #${p.moduleId}`}
            </div>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {p.moduleCode || mod?.code || ""}
            </span>
          </div>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      width: 200,
      align: "left",
      render: (_, p) => {
        const act = p.action || actionMap.get(p.actionId);
        return (
          <div style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
            <div>{p.actionName || act?.name || `Action #${p.actionId}`}</div>
            <span style={{ fontSize: 12, color: "#64748b" }}>
              {p.actionCode || act?.code || ""}
            </span>
          </div>
        );
      },
    },
    ...(isSystemAdmin
      ? [
          {
            title: "Thao tác",
            key: "ops",
            width: 100,
            align: "center" as const,
            render: (_: unknown, p: RbacPermissionDto) => {
              const mod = p.module || moduleMap.get(p.moduleId);
              const act = p.action || actionMap.get(p.actionId);
              const code =
                p.permissionCode ||
                p.code ||
                `${p.moduleCode || mod?.code || p.moduleId}.${p.actionCode || act?.code || p.actionId}`;
              return (
                <Tooltip title="Xóa vĩnh viễn">
                  <Button
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() =>
                      setHardDeleteTarget({
                        kind: "permission",
                        id: p.id,
                        name: code,
                      })
                    }
                  />
                </Tooltip>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "modules",
            label: `Module (${modules.length})`,
            children: (
              <Space direction="vertical" size={14} style={{ width: "100%" }}>
                <Alert
                  type="info"
                  showIcon
                  message="Khi tạo mới Module, Backend QLSX tự động khởi tạo bộ Permission theo các Action chuẩn."
                />

                <div
                  className="vg-filter-bar"
                  style={{
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <Input
                    allowClear
                    prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                    placeholder="Tìm mã hoặc tên Module…"
                    value={moduleKeyword}
                    onChange={(e) => setModuleKeyword(e.target.value)}
                    style={{ width: 280 }}
                  />
                  <Space wrap>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={loadModules}
                      loading={modulesLoading}
                    >
                      Tải lại
                    </Button>
                    <Button
                      icon={<ThunderboltOutlined />}
                      onClick={handleQuickCreateModules}
                      loading={quickCreating}
                      disabled={modulesLoading}
                    >
                      Tạo nhanh {QUICK_CREATE_MODULES.length} Module
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={openCreateModule}
                    >
                      Thêm Module
                    </Button>
                  </Space>
                </div>

                <Table<RbacModuleDto>
                  rowKey="id"
                  size="middle"
                  loading={modulesLoading}
                  columns={moduleColumns}
                  dataSource={filteredModules}
                  scroll={{ x: 760 }}
                  pagination={{ pageSize: 20, showSizeChanger: true }}
                />
              </Space>
            ),
          },
          {
            key: "actions",
            label: `Action (${actions.length})`,
            children: (
              <Space direction="vertical" size={14} style={{ width: "100%" }}>
                <div
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}
                >
                  <span style={{ color: "#475569", fontSize: 13 }}>
                    Danh sách Action được khởi tạo sẵn trong ProdMgrDb (view, create, update, delete, approve, print, export_excel).
                  </span>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={loadActions}
                    loading={actionsLoading}
                  >
                    Tải lại
                  </Button>
                </div>

                <Table<RbacActionDto>
                  rowKey="id"
                  size="middle"
                  loading={actionsLoading}
                  columns={actionColumns}
                  dataSource={actions}
                  scroll={{ x: 640 }}
                  pagination={false}
                />
              </Space>
            ),
          },
          {
            key: "permissions",
            label: `Permission (${permissions.length})`,
            children: (
              <Space direction="vertical" size={14} style={{ width: "100%" }}>
                <div
                  className="vg-filter-bar"
                  style={{
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 10,
                  }}
                >
                  <Space wrap>
                    <Select
                      allowClear
                      showSearch
                      optionFilterProp="label"
                      placeholder="Lọc theo Module"
                      value={filterModuleId}
                      onChange={setFilterModuleId}
                      style={{ width: 260 }}
                      options={modules.map((m) => ({
                        label: `${m.name} (${m.code})`,
                        value: m.id,
                      }))}
                    />
                    <Input
                      allowClear
                      prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
                      placeholder="Tìm mã quyền hoặc tên…"
                      value={permKeyword}
                      onChange={(e) => setPermKeyword(e.target.value)}
                      style={{ width: 260 }}
                    />
                  </Space>
                  <Space>
                    <Button
                      icon={<ReloadOutlined />}
                      onClick={() => loadPermissions(filterModuleId)}
                      loading={permsLoading}
                    >
                      Tải lại
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={openCreatePerm}
                    >
                      Tạo Permission
                    </Button>
                  </Space>
                </div>

                <Table<RbacPermissionDto>
                  rowKey="id"
                  size="middle"
                  loading={permsLoading}
                  columns={permColumns}
                  dataSource={filteredPermissions}
                  scroll={{ x: 760 }}
                  pagination={{
                    pageSize: 20,
                    showSizeChanger: true,
                    pageSizeOptions: [20, 50, 100],
                  }}
                />
              </Space>
            ),
          },
        ]}
      />

      {/* Modal Module */}
      <Modal
        title={editingModule ? "Cập nhật Module" : "Thêm Module mới"}
        open={moduleModalOpen}
        onOk={handleSaveModule}
        onCancel={() => setModuleModalOpen(false)}
        confirmLoading={moduleSubmitting}
        maskClosable={false}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={moduleForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="code"
            label="Mã Module"
            rules={[
              { required: true, message: "Vui lòng nhập mã Module" },
              {
                pattern: /^[A-Za-z0-9_.-]+$/,
                message: "Chỉ gồm chữ, số, _, -, .",
              },
            ]}
          >
            <Input
              placeholder="VD: workshops, teams"
              onBlur={(e) =>
                moduleForm.setFieldValue("code", e.target.value.trim())
              }
            />
          </Form.Item>
          <Form.Item
            name="name"
            label="Tên Module"
            rules={[{ required: true, message: "Vui lòng nhập tên Module" }]}
          >
            <Input placeholder="VD: Dữ liệu năng suất" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal Permission */}
      <Modal
        title="Tạo Permission cho Module"
        open={permModalOpen}
        onOk={handleCreatePerm}
        onCancel={() => setPermModalOpen(false)}
        confirmLoading={permSubmitting}
        maskClosable={false}
        okText="Tạo Permission"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={permForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="moduleId"
            label="Module"
            rules={[{ required: true, message: "Vui lòng chọn Module" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn Module"
              options={modules.map((m) => ({
                label: `${m.name} (${m.code})`,
                value: m.id,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="actionId"
            label="Action"
            rules={[{ required: true, message: "Vui lòng chọn Action" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn Action"
              options={actions.map((a) => ({
                label: `${a.name} (${a.code})`,
                value: a.id,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      <RbacHardDeleteModal
        open={Boolean(hardDeleteTarget)}
        targetName={hardDeleteTarget?.name || ""}
        onExecute={(confirmCascade) =>
          hardDeleteTarget?.kind === "module"
            ? rbacService.hardDeleteModule(hardDeleteTarget.id, confirmCascade)
            : rbacService.hardDeletePermission(
                hardDeleteTarget!.id,
                confirmCascade,
              )
        }
        onClose={() => setHardDeleteTarget(null)}
        onSuccess={async () => {
          if (hardDeleteTarget?.kind === "module") {
            await Promise.all([loadModules(), loadPermissions(filterModuleId)]);
          } else {
            await loadPermissions(filterModuleId);
          }
        }}
      />
    </div>
  );
};

export default MenuPermissionCatalogPage;
