import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Space,
  Table,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { roleService } from "@/services/roleService";
import type { Role } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

interface RoleFormValues {
  name: string;
  code: string;
}

export const RoleManagementPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<Role[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [form] = Form.useForm<RoleFormValues>();

  const loadRoles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await roleService.list();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách chức năng",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name?.toLowerCase().includes(q) || r.code?.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ name: "", code: "" });
    setModalOpen(true);
  };

  const openEdit = (record: Role) => {
    setEditing(record);
    form.setFieldsValue({ name: record.name, code: record.code });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
      };
      setSubmitting(true);
      if (editing) {
        await roleService.update(editing.id, payload);
        await loadRoles();
        notification.success({ message: "Cập nhật chức năng thành công" });
      } else {
        const { data } = await roleService.create(payload);
        const created = data?.role || data;
        if (created?.id) {
          setRows((prev) => [created, ...prev]);
        } else {
          await loadRoles();
        }
        notification.success({ message: "Thêm chức năng thành công" });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu chức năng thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await roleService.remove(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
      notification.success({ message: "Đã xoá chức năng" });
    } catch (err) {
      notification.error({
        message: "Xoá chức năng thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<Role> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Tên chức năng", dataIndex: "name", width: 260 },
    { title: "Mã chức năng", dataIndex: "code", width: 200, align: "center" },
    {
      title: "Thao tác",
      key: "action",
      width: 120,
      align: "center",
      render: (_, record) => (
        <TableActionButtons
          confirmTitle="Xoá chức năng này?"
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record.id)}
        />
      ),
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 16 }}
      >
        <Input
          allowClear
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm theo tên, mã chức năng…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          onPressEnter={loadRoles}
          style={{ width: 280 }}
        />
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadRoles}
            loading={loading}
          >
            Tải lại
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm chức năng
          </Button>
        </Space>
      </div>

      <Table<Role>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (t) => `Tổng ${t} chức năng`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        title={editing ? "Cập nhật chức năng" : "Thêm chức năng"}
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
            name="name"
            label="Tên chức năng"
            rules={[
              { required: true, message: "Vui lòng nhập tên chức năng" },
              { min: 2, message: "Tối thiểu 2 ký tự" },
            ]}
          >
            <Input placeholder="VD: Quản lý năng suất" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã chức năng"
            rules={[
              { required: true, message: "Vui lòng nhập mã chức năng" },
              {
                pattern: /^[A-Za-z0-9_-]+$/,
                message: "Chỉ gồm chữ, số, _, -",
              },
            ]}
          >
            <Input
              placeholder="VD: MANAGER_NS"
              onBlur={(e) =>
                form.setFieldValue("code", e.target.value.trim().toUpperCase())
              }
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RoleManagementPage;
