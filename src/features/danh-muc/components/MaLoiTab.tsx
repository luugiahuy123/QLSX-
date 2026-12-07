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
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { errorCodeService } from "@/services/errorCodeService";
import type { ErrorCode } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel } from "@/utils/exportExcel";

export const MaLoiTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("error-codes.create");
  const canEdit = hasPermission("error-codes.update");
  const canDelete = hasPermission("error-codes.delete");
  const { menuState, closeMenu, getRowProps } = useTableContextMenu<ErrorCode>();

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
      showToast.error({
        message: "Không thể tải danh sách mã lỗi",
        description: extractQlsxMutationError(err),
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
      showToast.warning("Bạn không có quyền thêm mã lỗi.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ code: "", name: "" });
    setModalOpen(true);
  };

  const openEdit = (r: ErrorCode) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa mã lỗi.");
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
        showToast.success({ message: "Cập nhật mã lỗi thành công" });
      } else {
        if (!canAdd) return;
        await errorCodeService.create(payload);
        showToast.success({ message: "Thêm mã lỗi thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu mã lỗi thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) {
      showToast.warning("Bạn không có quyền xoá mã lỗi.");
      return;
    }
    try {
      const beforeCount = filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ).length;
      await errorCodeService.remove(id);
      showToast.success({ message: "Đã xoá mã lỗi" });
      await loadData();
      if (beforeCount === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      }
    } catch (err) {
      showToast.error({
        message: "Xoá mã lỗi thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows: filtered,
      sheetName: "Ma loi",
      fileNamePrefix: "DanhMuc_MaLoi",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        { header: "Mã lỗi", width: 16, value: (r) => r.code },
        { header: "Dạng lỗi", width: 34, value: (r) => r.name },
      ],
    });
  };

  const columns: ColumnsType<ErrorCode> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Mã lỗi", dataIndex: "code", width: "30%", align: "center" },
    {
      title: "Dạng lỗi",
      dataIndex: "name",
      align: "left",
      render: (name: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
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
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
          >
            Xuất Excel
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
        onRow={getRowProps}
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

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={(record) => [
          ...(canEdit
            ? [
                {
                  key: "edit",
                  label: "Chỉnh sửa",
                  icon: <EditOutlined style={{ color: "#0e6481" }} />,
                  onClick: () => openEdit(record),
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  key: "delete",
                  label: "Xoá",
                  icon: <DeleteOutlined />,
                  danger: true,
                  dividerBefore: canEdit,
                  confirm: { title: "Xoá mã lỗi này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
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
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập mã lỗi" },
              { max: 50, message: "Mã lỗi tối đa 50 ký tự" },
            ]}
          >
            <Input maxLength={50} placeholder="VD: 01A, 10B..." />
          </Form.Item>
          <Form.Item
            name="name"
            label="Dạng lỗi (tên lỗi)"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập dạng lỗi" },
              { max: 255, message: "Dạng lỗi tối đa 255 ký tự" },
            ]}
          >
            <Input maxLength={255} placeholder="VD: Nứt, Bề mặt bám bẩn..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
