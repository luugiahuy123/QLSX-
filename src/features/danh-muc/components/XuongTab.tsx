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
import { workshopService } from "@/services/workshopService";
import type { Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel } from "@/utils/exportExcel";

export const XuongTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("workshops.create");
  const canEdit = hasPermission("workshops.update");
  const canDelete = hasPermission("workshops.delete");
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<Workshop>();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<Workshop[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Workshop | null>(null);
  const [form] = Form.useForm<{ name: string; code: string }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await workshopService.listAll();
      list.sort((a, b) =>
        String(a.code ?? "").localeCompare(String(b.code ?? ""), "vi", {
          numeric: true,
        }),
      );
      setRows(list);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách xưởng",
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
        String(r.name ?? "").toLowerCase().includes(q) ||
        String(r.code ?? "").toLowerCase().includes(q),
    );
  }, [rows, keyword]);

  const openCreate = () => {
    if (!canAdd) {
      showToast.warning("Bạn không có quyền thêm xưởng.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ name: "", code: "" });
    setModalOpen(true);
  };

  const openEdit = (r: Workshop) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa xưởng.");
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
        await workshopService.update(editing.id, payload);
        showToast.success({ message: "Cập nhật xưởng thành công" });
      } else {
        await workshopService.create(payload);
        showToast.success({ message: "Thêm xưởng thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu xưởng thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    try {
      const beforeCount = filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ).length;
      await workshopService.remove(id);
      showToast.success({ message: "Đã xoá xưởng" });
      await loadData();
      if (beforeCount === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      }
    } catch (err) {
      showToast.error({
        message: "Xoá xưởng thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows: filtered,
      sheetName: "Xuong",
      fileNamePrefix: "DanhMuc_Xuong",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        { header: "Tên xưởng", width: 30, value: (r) => r.name },
        { header: "Mã xưởng", width: 18, value: (r) => r.code },
      ],
    });
  };

  const columns: ColumnsType<Workshop> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Tên xưởng",
      dataIndex: "name",
      align: "left",
      render: (name: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
      ),
    },
    { title: "Mã xưởng", dataIndex: "code", width: "30%", align: "center" },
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
            placeholder="Tìm tên/mã xưởng..."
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
            Thêm xưởng
          </Button>
        )}
      </div>

      <Table<Workshop>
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
          showTotal: (t) => `Tổng ${t} xưởng`,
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
                  confirm: {
                    title:
                      "Xoá xưởng này? (Không thể xoá xưởng đang có tổ hoặc dữ liệu sản xuất liên quan)",
                  },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
      />

      <Modal
        title={editing ? "Cập nhật xưởng" : "Thêm xưởng"}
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
            label="Tên xưởng"
            rules={[{ required: true, message: "Vui lòng nhập tên xưởng" }]}
          >
            <Input placeholder="Nhập tên xưởng" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã xưởng"
            rules={[{ required: true, message: "Vui lòng nhập mã xưởng" }]}
          >
            <Input placeholder="Nhập mã xưởng" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
