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
import { errorCodeService } from "@/services/errorCodeService";
import type { ErrorCode } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

export const MaLoiTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const meLoaded = useAuthStore((s) => s.meLoaded);
  const canAdd = meLoaded && hasPermission("ML-ADD");
  const canEdit = meLoaded && hasPermission("ML-EDIT");
  const canDelete = meLoaded && hasPermission("ML-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<ErrorCode[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ErrorCode | null>(null);
  const [form] = Form.useForm<{ code: string; name: string }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await errorCodeService.listAll();
      list.sort((a, b) =>
        String(a.code ?? "").localeCompare(String(b.code ?? ""), "vi", {
          numeric: true,
        }),
      );
      setRows(list);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách mã lỗi",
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
        String(r.code ?? "").toLowerCase().includes(q) ||
        String(r.name ?? "").toLowerCase().includes(q),
    );
  }, [rows, keyword]);

  const openCreate = () => {
    if (!canAdd) {
      message.warning("Bạn không có quyền thêm mã lỗi.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ code: "", name: "" });
    setModalOpen(true);
  };

  const openEdit = (r: ErrorCode) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa mã lỗi.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({ code: r.code, name: r.name });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        code: values.code.trim(),
        name: values.name.trim(),
      };
      setSubmitting(true);
      if (editing) {
        if (!canEdit) return;
        await errorCodeService.update(editing.id, payload);
        notification.success({ message: "Cập nhật mã lỗi thành công" });
      } else {
        if (!canAdd) return;
        await errorCodeService.create(payload);
        notification.success({ message: "Thêm mã lỗi thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu mã lỗi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) {
      message.warning("Bạn không có quyền xoá mã lỗi.");
      return;
    }
    try {
      const beforeCount = filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ).length;
      await errorCodeService.remove(id);
      notification.success({ message: "Đã xoá mã lỗi" });
      await loadData();
      if (beforeCount === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      }
    } catch (err) {
      notification.error({
        message: "Xoá mã lỗi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<ErrorCode> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Mã lỗi", dataIndex: "code", width: 180, align: "center" },
    { title: "Dạng lỗi", dataIndex: "name" },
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
          confirmTitle="Xoá mã lỗi này?"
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
            placeholder="Tìm mã hoặc dạng lỗi..."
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
            Thêm mã lỗi
          </Button>
        )}
      </div>

      <Table<ErrorCode>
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
          showTotal: (t) => `Tổng ${t} mã lỗi`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        title={editing ? "Cập nhật mã lỗi" : "Thêm mã lỗi"}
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
            name="code"
            label="Mã lỗi"
            rules={[{ required: true, message: "Vui lòng nhập mã lỗi" }]}
          >
            <Input placeholder="VD: 01A, 10B..." />
          </Form.Item>
          <Form.Item
            name="name"
            label="Dạng lỗi (tên lỗi)"
            rules={[{ required: true, message: "Vui lòng nhập dạng lỗi" }]}
          >
            <Input placeholder="VD: Nứt, Bề mặt bám bẩn..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
