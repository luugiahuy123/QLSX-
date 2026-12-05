import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { moduleService } from "@/services/moduleService";
import { permissionService } from "@/services/permissionService";
import type { RolePermissionRecord, UserModule } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";
import { PermissionAssignModal } from "../components/PermissionAssignModal";

interface GroupedRolePermRow {
  key: string;
  role_id: number;
  role_name: string;
  module_id: number;
  module_name: string;
  action_names: string[];
  permission_ids: number[];
}

function shapeRolePermissions(
  data: RolePermissionRecord[],
): GroupedRolePermRow[] {
  const map = new Map<string, GroupedRolePermRow>();
  for (const item of data) {
    const modId = item.permission?.module_id;
    if (!modId) continue;
    const key = `${item.role_id}-${modId}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        role_id: item.role_id,
        role_name: item.role?.name || `Role #${item.role_id}`,
        module_id: modId,
        module_name: item.permission?.module?.name || `Module #${modId}`,
        action_names: [],
        permission_ids: [],
      });
    }
    const group = map.get(key)!;
    const actionLabel =
      item.permission?.action?.name ||
      item.permission?.action?.code ||
      `#${item.permission_id}`;
    if (!group.action_names.includes(actionLabel)) {
      group.action_names.push(actionLabel);
    }
    if (!group.permission_ids.includes(item.permission_id)) {
      group.permission_ids.push(item.permission_id);
    }
  }
  return Array.from(map.values());
}

export const AccessControlPage: React.FC = () => {
  const [modulesLoading, setModulesLoading] = useState(false);
  const [modules, setModules] = useState<UserModule[]>([]);
  const [moduleKeyword, setModuleKeyword] = useState("");
  const [modulePage, setModulePage] = useState(1);
  const [modulePageSize, setModulePageSize] = useState(10);

  const [modModalOpen, setModModalOpen] = useState(false);
  const [editingMod, setEditingMod] = useState<UserModule | null>(null);
  const [modSubmitting, setModSubmitting] = useState(false);
  const [modForm] = Form.useForm<{
    name: string;
    code: string;
    description?: string;
  }>();

  const [rpLoading, setRpLoading] = useState(false);
  const [rpRows, setRpRows] = useState<GroupedRolePermRow[]>([]);
  const [permOpen, setPermOpen] = useState(false);
  const [permInitRole, setPermInitRole] = useState<number | null>(null);
  const [permInitMod, setPermInitMod] = useState<number | null>(null);

  const loadModules = useCallback(async () => {
    setModulesLoading(true);
    try {
      const { data } = await moduleService.list();
      setModules(Array.isArray(data) ? data : []);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách module",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setModulesLoading(false);
    }
  }, []);

  const loadRolePerms = useCallback(async () => {
    setRpLoading(true);
    try {
      const { data } = await permissionService.rolePermissions();
      setRpRows(shapeRolePermissions(Array.isArray(data) ? data : []));
    } catch (err) {
      notification.error({
        message: "Không thể tải bảng phân quyền",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setRpLoading(false);
    }
  }, []);

  useEffect(() => {
    loadModules();
    loadRolePerms();
  }, [loadModules, loadRolePerms]);

  const filteredModules = useMemo(() => {
    const q = moduleKeyword.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) || m.code?.toLowerCase().includes(q),
    );
  }, [modules, moduleKeyword]);

  const openCreateMod = () => {
    setEditingMod(null);
    modForm.setFieldsValue({ name: "", code: "", description: "" });
    setModModalOpen(true);
  };

  const openEditMod = (m: UserModule) => {
    setEditingMod(m);
    modForm.setFieldsValue({
      name: m.name,
      code: m.code,
      description: m.description || "",
    });
    setModModalOpen(true);
  };

  const submitMod = async () => {
    try {
      const values = await modForm.validateFields();
      const payload = {
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        description: values.description?.trim() || "",
      };
      setModSubmitting(true);
      if (editingMod) {
        await moduleService.update(editingMod.id, payload);
        notification.success({ message: "Cập nhật module thành công" });
      } else {
        await moduleService.create(payload);
        notification.success({ message: "Thêm module thành công" });
      }
      setModModalOpen(false);
      await Promise.all([loadModules(), loadRolePerms()]);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu module thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setModSubmitting(false);
    }
  };

  const deleteMod = async (id: number) => {
    try {
      await moduleService.remove(id);
      notification.success({ message: "Đã xoá module" });
      await Promise.all([loadModules(), loadRolePerms()]);
    } catch (err) {
      notification.error({
        message: "Xoá module thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const clearRoleModulePerms = async (rec: GroupedRolePermRow) => {
    try {
      await permissionService.updateRolePermission(
        rec.role_id,
        rec.module_id,
        [],
      );
      notification.success({ message: "Đã xoá quyền của vai trò trên module" });
      await loadRolePerms();
    } catch (err) {
      notification.error({
        message: "Xoá quyền thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const moduleColumns: ColumnsType<UserModule> = [
    { title: "Tên module", dataIndex: "name" },
    { title: "Mã (code)", dataIndex: "code", width: 220, align: "center" },
    {
      title: "Thao tác",
      key: "action",
      width: 110,
      align: "center",
      render: (_, m) => (
        <TableActionButtons
          confirmTitle="Xoá module này?"
          onEdit={() => openEditMod(m)}
          onDelete={() => deleteMod(m.id)}
        />
      ),
    },
  ];

  const rpColumns: ColumnsType<GroupedRolePermRow> = [
    { title: "Vai trò", dataIndex: "role_name", width: 200 },
    { title: "Module", dataIndex: "module_name", width: 240 },
    {
      title: "Quyền",
      dataIndex: "action_names",
      render: (names: string[]) => (
        <Space wrap size={[4, 4]}>
          {names.map((n) => (
            <Tag color="blue" key={n}>
              {n}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: "Hành động",
      key: "action",
      width: 110,
      align: "center",
      render: (_, rec) => (
        <Space size={4}>
          <Tooltip title="Chỉnh sửa quyền">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined style={{ color: "#0e6481" }} />}
              onClick={() => {
                setPermInitRole(rec.role_id);
                setPermInitMod(rec.module_id);
                setPermOpen(true);
              }}
            />
          </Tooltip>
          <Popconfirm
            title="Xoá toàn bộ quyền của vai trò trên module này?"
            okText="Xoá"
            cancelText="Huỷ"
            okButtonProps={{ danger: true }}
            onConfirm={() => clearRoleModulePerms(rec)}
          >
            <Tooltip title="Xoá quyền">
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={20} style={{ width: "100%" }}>
      <Card
        title="Danh sách module"
        size="small"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateMod}>
            Thêm module
          </Button>
        }
      >
        <div
          className="vg-filter-bar"
          style={{ justifyContent: "space-between", marginBottom: 12 }}
        >
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Tìm tên/mã module…"
            value={moduleKeyword}
            onChange={(e) => {
              setModuleKeyword(e.target.value);
              setModulePage(1);
            }}
            style={{ width: 260 }}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={loadModules}
            loading={modulesLoading}
          >
            Tải lại
          </Button>
        </div>

        <Table<UserModule>
          rowKey="id"
          size="small"
          loading={modulesLoading}
          columns={moduleColumns}
          dataSource={filteredModules}
          pagination={{
            current: modulePage,
            pageSize: modulePageSize,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (t) => `Tổng ${t} module`,
            onChange: (p, ps) => {
              setModulePage(p);
              setModulePageSize(ps);
            },
          }}
        />
      </Card>

      <Card
        title="Vai trò & Phân quyền"
        size="small"
        extra={
          <Space>
            <Button
              icon={<ReloadOutlined />}
              onClick={loadRolePerms}
              loading={rpLoading}
            >
              Tải lại
            </Button>
            <Button
              type="primary"
              icon={<SafetyOutlined />}
              onClick={() => {
                setPermInitRole(null);
                setPermInitMod(null);
                setPermOpen(true);
              }}
            >
              Gán quyền
            </Button>
          </Space>
        }
      >
        <Table<GroupedRolePermRow>
          rowKey="key"
          size="small"
          loading={rpLoading}
          columns={rpColumns}
          dataSource={rpRows}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Modal
        title={editingMod ? "Cập nhật module" : "Thêm module"}
        open={modModalOpen}
        onOk={submitMod}
        onCancel={() => setModModalOpen(false)}
        confirmLoading={modSubmitting}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={modForm} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="name"
            label="Tên module"
            rules={[
              { required: true, message: "Vui lòng nhập tên module" },
              { min: 2, message: "Tối thiểu 2 ký tự" },
            ]}
          >
            <Input placeholder="VD: Dữ liệu năng suất" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã module (code)"
            rules={[
              { required: true, message: "Vui lòng nhập mã module" },
              {
                pattern: /^[A-Za-z0-9_-]+$/,
                message: "Chỉ gồm chữ, số, _, -",
              },
            ]}
          >
            <Input
              placeholder="VD: DLNS-VIEW"
              onChange={(e) =>
                modForm.setFieldValue("code", e.target.value.toUpperCase())
              }
            />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={2} placeholder="Mô tả module" />
          </Form.Item>
        </Form>
      </Modal>

      <PermissionAssignModal
        open={permOpen}
        initialRoleId={permInitRole}
        initialModuleId={permInitMod}
        onClose={() => setPermOpen(false)}
        onDone={loadRolePerms}
      />
    </Space>
  );
};

export default AccessControlPage;
