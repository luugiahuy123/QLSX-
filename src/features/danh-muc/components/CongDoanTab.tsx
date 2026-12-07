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
import { stageService } from "@/services/stageService";
import type { Stage } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel } from "@/utils/exportExcel";

export const CongDoanTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("stages.create");
  const canEdit = hasPermission("stages.update");
  const canDelete = hasPermission("stages.delete");
  const { menuState, closeMenu, getRowProps } = useTableContextMenu<Stage>();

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
      showToast.error({
        message: "Không thể tải danh sách công đoạn",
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
      showToast.warning("Bạn không có quyền thêm công đoạn.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ name: "", code: "" });
    setModalOpen(true);
  };

  const openEdit = (r: Stage) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa công đoạn.");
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
        showToast.success({ message: "Cập nhật công đoạn thành công" });
      } else {
        await stageService.create(payload);
        showToast.success({ message: "Thêm công đoạn thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu công đoạn thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) {
      showToast.warning("Bạn không có quyền xoá công đoạn.");
      return;
    }
    try {
      const beforeCount = filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ).length;
      await stageService.remove(id);
      showToast.success({ message: "Đã xoá công đoạn" });
      await loadData();
      if (beforeCount === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      }
    } catch (err) {
      showToast.error({
        message: "Xoá công đoạn thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows: filtered,
      sheetName: "Cong doan",
      fileNamePrefix: "DanhMuc_CongDoan",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        { header: "Tên công đoạn", width: 32, value: (r) => r.name },
        { header: "Mã công đoạn", width: 18, value: (r) => r.code },
      ],
    });
  };

  const columns: ColumnsType<Stage> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Tên công đoạn",
      dataIndex: "name",
      align: "left",
      render: (name: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
      ),
    },
    { title: "Mã công đoạn", dataIndex: "code", width: "30%", align: "center" },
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
        onRow={getRowProps}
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
                  confirm: { title: "Xoá công đoạn này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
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
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập tên công đoạn" },
              { max: 255, message: "Tên công đoạn tối đa 255 ký tự" },
            ]}
          >
            <Input maxLength={255} placeholder="Nhập tên công đoạn" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã công đoạn"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập mã công đoạn" },
              { max: 50, message: "Mã công đoạn tối đa 50 ký tự" },
            ]}
          >
            <Input maxLength={50} placeholder="Nhập mã công đoạn" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
