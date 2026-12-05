import React, { useCallback, useEffect, useState } from "react";
import {
  Button,
  Form,
  InputNumber,
  Modal,
  Table,
  Tag,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { CheckOutlined, PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { standardProductAreaService } from "@/services/standardProductAreaService";
import type { StandardProductArea } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";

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
  const canAdd = hasPermission("DTC-ADD");
  const canEdit = hasPermission("DTC-EDIT");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<StandardProductArea[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<{ standard_area: number | null }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await standardProductAreaService.listAll();
      setRows(list);
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách diện tích chuẩn",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async () => {
    const values = form.getFieldsValue();
    setSubmitting(true);
    try {
      await standardProductAreaService.create({
        standard_area: Number(values.standard_area ?? 0),
      });
      notification.success({ message: "Đã thêm diện tích chuẩn" });
      form.setFieldsValue({ standard_area: null });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notification.error({
        message: "Thêm diện tích chuẩn thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectDefault = async (rec: StandardProductArea) => {
    try {
      await standardProductAreaService.select(rec.id);
      notification.success({ message: "Đã chọn làm diện tích chuẩn mặc định" });
      await loadData();
    } catch (err) {
      notification.error({
        message: "Chọn mặc định thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<StandardProductArea> = [
    {
      title: "ID",
      dataIndex: "id",
      key: "id",
      width: 80,
      align: "center",
    },
    {
      title: "Diện tích chuẩn",
      dataIndex: "standard_area",
      key: "standard_area",
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatFixed4(v)}</span>
      ),
    },
    {
      title: "Mặc định",
      dataIndex: "is_selected",
      key: "is_selected",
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
      align: "center",
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Cập nhật lúc",
      dataIndex: "updated_at",
      key: "updated_at",
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("HH:mm DD/MM/YYYY") : "—",
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 160,
      align: "center",
      render: (_, record) =>
        canEdit ? (
          <Button
            size="small"
            type={record.is_selected ? "default" : "primary"}
            disabled={Boolean(record.is_selected)}
            onClick={() => handleSelectDefault(record)}
          >
            {record.is_selected ? "Đang mặc định" : "Chọn mặc định"}
          </Button>
        ) : null,
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 14 }}
      >
        <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
          Tải lại
        </Button>
        {canAdd && (
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.setFieldsValue({ standard_area: null });
              setModalOpen(true);
            }}
          >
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
        pagination={false}
      />

      <Modal
        title="Thêm diện tích chuẩn"
        open={modalOpen}
        onOk={handleCreate}
        onCancel={() => setModalOpen(false)}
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
              placeholder="Nhập diện tích chuẩn"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
