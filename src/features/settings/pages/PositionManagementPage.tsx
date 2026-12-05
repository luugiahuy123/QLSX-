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
import { positionService } from "@/services/positionService";
import type { Position } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

export const PositionManagementPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<Position[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Position | null>(null);
  const [form] = Form.useForm<{ name: string }>();

  const loadPositions = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await positionService.list();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách chức vụ",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPositions();
  }, [loadPositions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.name?.toLowerCase().includes(q));
  }, [rows, search]);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ name: "" });
    setModalOpen(true);
  };

  const openEdit = (record: Position) => {
    setEditing(record);
    form.setFieldsValue({ name: record.name });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = { name: values.name.trim() };
      setSubmitting(true);
      if (editing) {
        await positionService.update(editing.id, payload);
        await loadPositions();
        notification.success({ message: "Cập nhật chức vụ thành công" });
      } else {
        const { data } = await positionService.create(payload);
        const created = data?.position || data;
        if (created?.id) {
          setRows((prev) => [created, ...prev]);
        } else {
          await loadPositions();
        }
        notification.success({ message: "Thêm chức vụ thành công" });
      }
      setModalOpen(false);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu chức vụ thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await positionService.remove(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
      notification.success({ message: "Đã xoá chức vụ" });
    } catch (err) {
      notification.error({
        message: "Xoá chức vụ thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<Position> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      fixed: "left",
      render: (_, __, idx) => (currentPage - 1) * 10 + idx + 1,
    },
    { title: "Tên chức vụ", dataIndex: "name", width: 320 },
    {
      title: "Thao tác",
      key: "action",
      width: 110,
      align: "center",
      fixed: "right",
      render: (_, record) => (
        <TableActionButtons
          confirmTitle="Xoá chức vụ này?"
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
          placeholder="Tìm theo tên chức vụ…"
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
            onClick={loadPositions}
            loading={loading}
          >
            Tải lại
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm chức vụ
          </Button>
        </Space>
      </div>

      <Table<Position>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: 600 }}
        pagination={{
          current: currentPage,
          pageSize: 10,
          showSizeChanger: false,
          showTotal: (t) => `Tổng ${t} chức vụ`,
          onChange: (p) => setCurrentPage(p),
        }}
      />

      <Modal
        title={editing ? "Cập nhật chức vụ" : "Thêm chức vụ"}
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
            label="Tên chức vụ"
            rules={[
              { required: true, message: "Vui lòng nhập tên chức vụ" },
              { min: 2, message: "Tối thiểu 2 ký tự" },
            ]}
          >
            <Input placeholder="VD: Tổ trưởng" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default PositionManagementPage;
