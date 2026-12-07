import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Space,
  Table,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { departmentService } from "@/services/departmentService";
import type { Department } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";

interface DeptFormValues {
  name: string;
  code: string;
  description?: string;
}

export const DepartmentManagementPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<Department>();
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form] = Form.useForm<DeptFormValues>();

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await departmentService.list();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách phòng ban",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.name?.toLowerCase().includes(q) ||
        r.code?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ name: "", code: "", description: "" });
    setModalOpen(true);
  };

  const openEdit = (record: Department) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      code: record.code,
      description: record.description || "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: values.name.trim(),
        code: values.code.trim().toUpperCase(),
        description: values.description?.trim() || "",
      };
      setSubmitting(true);
      if (editing) {
        await departmentService.update(editing.id, payload);
        await loadDepartments();
        showToast.success({ message: "Cập nhật phòng ban thành công" });
      } else {
        const { data } = await departmentService.create(payload);
        const created = data?.department || data;
        if (created?.id) {
          setRows((prev) => [created, ...prev]);
        } else {
          await loadDepartments();
        }
        showToast.success({ message: "Thêm phòng ban thành công" });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu phòng ban thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await departmentService.remove(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
      showToast.success({ message: "Đã xoá phòng ban" });
    } catch (err) {
      showToast.error({
        message: "Xoá phòng ban thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<Department> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      fixed: "left",
      render: (_, __, idx) => (currentPage - 1) * 10 + idx + 1,
    },
    { title: "Tên phòng ban", dataIndex: "name", width: 220 },
    { title: "Mã", dataIndex: "code", width: 130, align: "center" },
    { title: "Mô tả", dataIndex: "description", width: 380 },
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
          placeholder="Tìm tên, mã, mô tả…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          style={{ width: 280 }}
        />
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadDepartments}
            loading={loading}
          >
            Tải lại
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm phòng ban
          </Button>
        </Space>
      </div>

      <Table<Department>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        onRow={getRowProps}
        scroll={{ x: 900 }}
        pagination={{
          current: currentPage,
          pageSize: 10,
          showSizeChanger: false,
          showTotal: (t) => `Tổng ${t} phòng ban`,
          onChange: (p) => setCurrentPage(p),
        }}
      />

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={(record) => [
          {
            key: "edit",
            label: "Chỉnh sửa",
            icon: <EditOutlined style={{ color: "#0e6481" }} />,
            onClick: () => openEdit(record),
          },
          {
            key: "delete",
            label: "Xoá",
            icon: <DeleteOutlined />,
            danger: true,
            dividerBefore: true,
            confirm: { title: "Xoá phòng ban này?" },
            onClick: () => handleDelete(record.id),
          },
        ]}
      />

      <Modal
        title={editing ? "Cập nhật phòng ban" : "Thêm phòng ban"}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="name"
            label="Tên phòng ban"
            rules={[
              { required: true, message: "Vui lòng nhập tên phòng ban" },
              { min: 2, message: "Tối thiểu 2 ký tự" },
            ]}
          >
            <Input placeholder="VD: Phòng Sản Xuất" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã phòng ban"
            rules={[
              { required: true, message: "Vui lòng nhập mã phòng ban" },
              {
                pattern: /^[A-Za-z0-9_-]+$/,
                message: "Chỉ gồm chữ, số, dấu gạch dưới hoặc gạch ngang",
              },
            ]}
          >
            <Input
              placeholder="VD: SX"
              onChange={(e) =>
                form.setFieldValue("code", e.target.value.toUpperCase())
              }
            />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Mô tả phòng ban" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DepartmentManagementPage;
