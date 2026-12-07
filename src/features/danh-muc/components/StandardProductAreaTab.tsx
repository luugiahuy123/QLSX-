import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Form,
  InputNumber,
  Modal,
  Space,
  Switch,
  Table,
  Tag,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  CheckOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { standardProductAreaService } from "@/services/standardProductAreaService";
import type { StandardProductArea } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import {
  TableContextMenu,
  type ContextMenuActionItem,
} from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel, toExportNumber } from "@/utils/exportExcel";

function formatFixed4(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("vi-VN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export const StandardProductAreaTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<StandardProductArea>();
  const canAdd = hasPermission("standard-product-areas.create");
  const canEdit = hasPermission("standard-product-areas.update");
  const canDelete = hasPermission("standard-product-areas.delete");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<StandardProductArea[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StandardProductArea | null>(null);
  const [form] = Form.useForm<{
    standard_area: number | null;
    is_selected: boolean;
  }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await standardProductAreaService.listAll();
      setRows(list);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách diện tích chuẩn",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    if (!canAdd) {
      showToast.warning("Bạn không có quyền thêm diện tích chuẩn.");
      return;
    }
    setEditing(null);
    form.setFieldsValue({ standard_area: null, is_selected: false });
    setModalOpen(true);
  };

  const openEdit = (rec: StandardProductArea) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa diện tích chuẩn.");
      return;
    }
    setEditing(rec);
    form.setFieldsValue({
      standard_area:
        rec.standard_area !== null &&
        rec.standard_area !== undefined &&
        rec.standard_area !== ""
          ? Number(rec.standard_area)
          : null,
      is_selected: Boolean(rec.is_selected),
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = form.getFieldsValue();
    const standardArea =
      values.standard_area === null || values.standard_area === undefined
        ? null
        : Number(values.standard_area);
    const isSelected = Boolean(values.is_selected);

    setSubmitting(true);
    try {
      if (editing) {
        await standardProductAreaService.update(editing.id, {
          standard_area: standardArea,
          is_selected: isSelected,
        });
        showToast.success({ message: "Cập nhật diện tích chuẩn thành công" });
      } else {
        await standardProductAreaService.create({
          standard_area: standardArea,
          is_selected: isSelected,
        });
        showToast.success({ message: "Đã thêm diện tích chuẩn" });
      }
      form.setFieldsValue({ standard_area: null, is_selected: false });
      setEditing(null);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast.error({
        message: editing
          ? "Cập nhật diện tích chuẩn thất bại"
          : "Thêm diện tích chuẩn thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectDefault = async (rec: StandardProductArea) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền chọn diện tích chuẩn mặc định.");
      return;
    }
    try {
      await standardProductAreaService.select(rec.id);
      showToast.success({ message: "Đã chọn làm diện tích chuẩn mặc định" });
      await loadData();
    } catch (err) {
      showToast.error({
        message: "Chọn mặc định thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleDelete = (rec: StandardProductArea) => {
    if (!canDelete) {
      showToast.warning("Bạn không có quyền xoá diện tích chuẩn.");
      return;
    }
    Modal.confirm({
      title: "Xoá diện tích chuẩn?",
      icon: <ExclamationCircleOutlined />,
      content: `Diện tích chuẩn ${formatFixed4(rec.standard_area)} m² sẽ bị xoá khỏi hệ thống.`,
      okText: "Xoá",
      okType: "danger",
      cancelText: "Huỷ",
      onOk: async () => {
        try {
          await standardProductAreaService.remove(rec.id);
          showToast.success({ message: "Đã xoá diện tích chuẩn" });
          await loadData();
        } catch (err) {
          showToast.error({
            message: "Xoá diện tích chuẩn thất bại",
            description: extractQlsxMutationError(err),
          });
        }
      },
    });
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows,
      sheetName: "Dien tich chuan",
      fileNamePrefix: "DanhMuc_DienTichChuan",
      columns: [
        { header: "STT", width: 8, value: (_r, idx) => idx + 1 },
        {
          header: "Diện tích chuẩn (m²)",
          width: 22,
          value: (r) => toExportNumber(r.standard_area),
        },
        {
          header: "Mặc định",
          width: 14,
          value: (r) => (r.is_selected ? "Mặc định" : ""),
        },
        {
          header: "Cập nhật bởi",
          width: 24,
          value: (r) => r.updated_by || "",
        },
        {
          header: "Cập nhật lúc",
          width: 18,
          value: (r) =>
            r.updated_at ? dayjs(r.updated_at).format("HH:mm DD/MM/YYYY") : "",
        },
      ],
    });
  };

  const columns: ColumnsType<StandardProductArea> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_v, _r, idx) => idx + 1,
    },
    {
      title: "Diện tích chuẩn",
      dataIndex: "standard_area",
      key: "standard_area",
      width: "26%",
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatFixed4(v)}</span>
      ),
    },
    {
      title: "Mặc định",
      dataIndex: "is_selected",
      key: "is_selected",
      width: "18%",
      align: "center",
      render: (v: unknown) =>
        v ? (
          <Tag color="green" icon={<CheckOutlined />}>
            Mặc định
          </Tag>
        ) : (
          "—"
        ),
    },
    {
      title: "Cập nhật bởi",
      dataIndex: "updated_by",
      key: "updated_by",
      width: "28%",
      align: "left",
      onCell: () => ({
        style: { whiteSpace: "normal", wordBreak: "break-word" },
      }),
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Cập nhật lúc",
      dataIndex: "updated_at",
      key: "updated_at",
      width: "22%",
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("HH:mm DD/MM/YYYY") : "—",
    },
  ];

  const buildContextMenuItems = (
    record: StandardProductArea,
  ): ContextMenuActionItem[] => {
    const items: ContextMenuActionItem[] = [];
    if (canEdit) {
      items.push({
        key: "select-default",
        label: record.is_selected ? "Đang mặc định" : "Chọn làm mặc định",
        icon: (
          <CheckOutlined
            style={{
              color: record.is_selected ? "#16a34a" : "#0e6481",
            }}
          />
        ),
        disabled: Boolean(record.is_selected),
        onClick: () => handleSelectDefault(record),
      });
      items.push({
        key: "edit",
        label: "Sửa",
        icon: <EditOutlined style={{ color: "#0e6481" }} />,
        onClick: () => openEdit(record),
      });
    }
    if (canDelete) {
      items.push({
        key: "delete",
        label: "Xoá",
        icon: <DeleteOutlined />,
        danger: true,
        onClick: () => handleDelete(record),
      });
    }
    return items;
  };

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 14 }}
      >
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Tải lại
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={rows.length === 0}
          >
            Xuất Excel
          </Button>
        </Space>
        {canAdd && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm
          </Button>
        )}
      </div>

      <Table<StandardProductArea>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        onRow={getRowProps}
        pagination={false}
      />

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={buildContextMenuItems}
      />

      <Modal
        title={editing ? "Cập nhật diện tích chuẩn" : "Thêm diện tích chuẩn"}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
        }}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="standard_area" label="Diện tích chuẩn (m²)">
            <InputNumber
              precision={4}
              step={0.0001}
              style={{ width: "100%" }}
              placeholder="Nhập diện tích chuẩn (có thể để trống)"
            />
          </Form.Item>
          <Form.Item
            name="is_selected"
            label="Đặt làm diện tích chuẩn mặc định"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
