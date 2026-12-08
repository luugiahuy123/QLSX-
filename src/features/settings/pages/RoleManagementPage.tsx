import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  StopOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { rbacService } from "@/services/rbacService";
import type { RbacRoleDto } from "@/types/rbac";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { showToast } from "@/utils/toast";
import { RbacHardDeleteModal } from "../components/RbacHardDeleteModal";

interface RoleFormValues {
  code: string;
  name: string;
}

const QUICK_CREATE_ROLES: Array<{ code: string; name: string }> = [
  { code: "M-MALOI", name: "Mã lỗi" },
  { code: "M-XUONG", name: "Xưởng" },
  { code: "M-TO", name: "Tổ" },
  { code: "M-CONGDOAN", name: "Công đoạn" },
  { code: "M-HESOCHUAN", name: "Hệ số chuẩn" },
  { code: "M-HESOLAYOUT", name: "Hệ số layout" },
  { code: "M-NSTN", name: "Năng suất theo nhân công" },
  { code: "M-NSCTLAYOUT", name: "Năng suất chuẩn theo layout" },
  { code: "M-DIENTICHCHUAN", name: "Diện tích chuẩn" },
  { code: "M-DLNS", name: "Dữ liệu năng suất" },
  { code: "M-ERROR", name: "Dữ liệu lỗi" },
  { code: "M-BCNS", name: "Báo cáo năng suất" },
  { code: "M-TKL", name: "Thống kê lỗi" },
];

function isRoleActive(r: RbacRoleDto): boolean {
  if (r.isActive !== undefined) return r.isActive === true || r.isActive === 1;
  if (r.status !== undefined) return r.status === 1;
  return true;
}

export const RoleManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const isSystemAdmin = useAuthStore((s) =>
    Boolean(s.authorization?.isSystemAdmin || s.authUser?.isSystemAdmin),
  );
  const [loading, setLoading] = useState(false);
  const [hardDeleteRoleTarget, setHardDeleteRoleTarget] =
    useState<RbacRoleDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [quickCreating, setQuickCreating] = useState(false);
  const [rows, setRows] = useState<RbacRoleDto[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RbacRoleDto | null>(null);
  const [form] = Form.useForm<RoleFormValues>();

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await rbacService.getRoles(true));
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách Role",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.code || "").toLowerCase().includes(q),
    );
  }, [rows, search]);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ code: "", name: "" });
    setModalOpen(true);
  };

  const openEdit = (record: RbacRoleDto) => {
    setEditing(record);
    form.setFieldsValue({ code: record.code, name: record.name });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      if (editing) {
        await rbacService.updateRole(editing.id, values);
        showToast.success({ message: "Cập nhật Role thành công" });
      } else {
        await rbacService.createRole(values);
        showToast.success({ message: "Thêm Role thành công" });
      }
      setModalOpen(false);
      await loadRoles();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu Role thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeactivate = async (id: string) => {
    try {
      await rbacService.deactivateRole(id);
      showToast.success({ message: "Đã ngừng sử dụng Role" });
      await loadRoles();
    } catch (err) {
      showToast.error({
        message: "Ngừng sử dụng Role thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const handleQuickCreateRoles = () => {
    const existingCodes = new Set(
      rows.map((r) => (r.code || "").trim().toUpperCase()).filter(Boolean),
    );
    const missing = QUICK_CREATE_ROLES.filter(
      (item) => !existingCodes.has(item.code.toUpperCase()),
    );

    if (missing.length === 0) {
      showToast.info({
        message: "Đã đủ 13 Role",
        description: "Tất cả 13 Role mặc định đều đã tồn tại.",
      });
      return;
    }

    const skippedCount = QUICK_CREATE_ROLES.length - missing.length;
    Modal.confirm({
      title: `Tạo nhanh ${missing.length} Role QLSX`,
      content: (
        <div>
          <p style={{ marginBottom: 8 }}>
            Sẽ tạo mới <strong>{missing.length}</strong> Role chưa có
            {skippedCount > 0 ? ` (bỏ qua ${skippedCount} Role đã tồn tại)` : ""}:
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {missing.map((r) => (
              <Tag color="blue" key={r.code} style={{ margin: 0 }}>
                {r.code} — {r.name}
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
              await rbacService.createRole(item);
              successCount += 1;
            } catch (err) {
              failedItems.push(
                `${item.code}: ${extractAxiosErrorMessage(err)}`,
              );
            }
          }

          await loadRoles();

          if (failedItems.length === 0) {
            showToast.success({
              message: `Đã tạo thành công ${successCount} Role`,
            });
          } else {
            showToast.warning({
              message: `Tạo thành công ${successCount}/${missing.length} Role`,
              description: failedItems.slice(0, 3).join(" | "),
            });
          }
        } finally {
          setQuickCreating(false);
        }
      },
    });
  };

  const columns: ColumnsType<RbacRoleDto> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      render: (_, __, idx) => (
        <span className="tabular-nums">
          {(currentPage - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: "Mã Role",
      dataIndex: "code",
      width: 220,
      align: "center",
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: "Tên Role",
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
        const active = isRoleActive(r);
        return (
          <Tag color={active ? "green" : "default"}>
            {active ? "Đang dùng" : "Ngưng sử dụng"}
          </Tag>
        );
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 240,
      align: "center",
      render: (_, r) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<SafetyCertificateOutlined />}
            onClick={() => navigate(`/settings/access-control?roleId=${r.id}`)}
          >
            Phân quyền
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => openEdit(r)}
          />
          {isRoleActive(r) && (
            <Popconfirm
              title="Ngừng sử dụng Role này?"
              onConfirm={() => handleDeactivate(r.id)}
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
                onClick={() => setHardDeleteRoleTarget(r)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <Input
          allowClear
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm theo mã hoặc tên Role…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          style={{ width: 300 }}
        />
        <Space wrap>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadRoles}
            loading={loading}
          >
            Tải lại
          </Button>
          <Button
            icon={<ThunderboltOutlined />}
            onClick={handleQuickCreateRoles}
            loading={quickCreating}
            disabled={loading}
          >
            Tạo nhanh {QUICK_CREATE_ROLES.length} Role
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm Role
          </Button>
        </Space>
      </div>

      <Table<RbacRoleDto>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: 780 }}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: [20, 50, 100],
          showTotal: (t) => `Tổng ${t} Role`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        title={editing ? "Cập nhật Role" : "Thêm Role mới"}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        maskClosable={false}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="code"
            label="Mã Role"
            rules={[
              { required: true, message: "Vui lòng nhập mã Role" },
              {
                pattern: /^[A-Za-z0-9_.-]+$/,
                message: "Chỉ gồm chữ, số, _, -, .",
              },
            ]}
          >
            <Input
              placeholder="VD: QLSX_SUPERVISOR"
              onBlur={(e) =>
                form.setFieldValue("code", e.target.value.trim().toUpperCase())
              }
            />
          </Form.Item>
          <Form.Item
            name="name"
            label="Tên Role"
            rules={[
              { required: true, message: "Vui lòng nhập tên Role" },
              { min: 2, message: "Tối thiểu 2 ký tự" },
            ]}
          >
            <Input placeholder="VD: Giám sát sản xuất" />
          </Form.Item>
        </Form>
      </Modal>

      <RbacHardDeleteModal
        open={Boolean(hardDeleteRoleTarget)}
        targetName={
          hardDeleteRoleTarget
            ? `${hardDeleteRoleTarget.name} (${hardDeleteRoleTarget.code})`
            : ""
        }
        onExecute={(confirmCascade) =>
          rbacService.hardDeleteRole(hardDeleteRoleTarget!.id, confirmCascade)
        }
        onClose={() => setHardDeleteRoleTarget(null)}
        onSuccess={loadRoles}
      />
    </div>
  );
};

export default RoleManagementPage;
