import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Space,
  Table,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { stageService } from "@/services/stageService";
import type { Stage } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

export const CongDoanTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("CD-ADD");
  const canEdit = hasPermission("CD-EDIT");
  const canDelete = hasPermission("CD-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<Stage[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Stage | null>(null);
  const [form] = Form.useForm<{ name: string; code: string }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await stageService.listAll();
      list.sort((a, b) =>
        String(a.code ?? "").localeCompare(String(b.code ?? ""), "vi", {
          numeric: true,
        }),
      );
      setRows(list);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách công đoạn",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        String(r.name ?? "").toLowerCase().includes(q) ||
        String(r.code ?? "").toLowerCase().includes(q),
    );
  }, [rows, keyword]);

  const openCreate = () => {
    if (!canAdd) {
      message.warning("Bạn không có quyền thêm công đoạn.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ name: "", code: "" });
    setModalOpen(true);
  };

  const openEdit = (r: Stage) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa công đoạn.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({ name: r.name, code: r.code });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: values.name.trim(),
        code: values.code.trim(),
      };
      setSubmitting(true);
      if (editing) {
        await stageService.update(editing.id, payload);
        notification.success({ message: "Cập nhật công đoạn thành công" });
      } else {
        await stageService.create(payload);
        notification.success({ message: "Thêm công đoạn thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu công đoạn thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      await stageService.remove(id);
      notification.success({ message: "Đã xoá công đoạn" });
      await loadData();
    } catch (err) {
      notification.error({
        message: "Xoá công đoạn thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<Stage> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Tên công đoạn", dataIndex: "name" },
    { title: "Mã công đoạn", dataIndex: "code", width: 180, align: "center" },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmTitle="Xoá công đoạn này?"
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
        style={{ justifyContent: "space-between", marginBottom: 14 }}
      >
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Tìm tên/mã công đoạn..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 260 }}
          />
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Tải lại
          </Button>
        </Space>

        {canAdd && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm công đoạn
          </Button>
        )}
      </div>

      <Table<Stage>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (t) => `Tổng ${t} công đoạn`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        title={editing ? "Cập nhật công đoạn" : "Thêm công đoạn"}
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
            label="Tên công đoạn"
            rules={[{ required: true, message: "Vui lòng nhập tên công đoạn" }]}
          >
            <Input placeholder="Nhập tên công đoạn" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã công đoạn"
            rules={[{ required: true, message: "Vui lòng nhập mã công đoạn" }]}
          >
            <Input placeholder="Nhập mã công đoạn" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
