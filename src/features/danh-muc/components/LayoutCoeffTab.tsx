import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Space,
  Table,
  Tag,
  Typography,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CalculatorOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SyncOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import {
  layoutCoefficientService,
  type GenerateFromSPreviewItem,
  type GenerateFromSPreviewResponse,
} from "@/services/layoutCoefficientService";
import { standardProductAreaService } from "@/services/standardProductAreaService";
import type { LayoutCoefficient } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";
import { canEditLayoutDimensions } from "../utils/layoutCoeffRules";

const { Title, Text } = Typography;

function fmtNum(val: unknown, digits = 4): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("vi-VN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtDim(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return Number(n.toFixed(3)).toLocaleString("vi-VN", {
    maximumFractionDigits: 3,
  });
}

function toNum3OrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Number(n.toFixed(3)) : null;
}

function toDec4OrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Number(n.toFixed(4)) : null;
}

interface LayoutFormValues {
  item_code: string;
  L?: number | null;
  W?: number | null;
  H?: number | null;
  coefficient?: number | null;
}

export const LayoutCoeffTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("HSL-ADD");
  const canEdit = hasPermission("HSL-EDIT");
  const canDelete = hasPermission("HSL-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [rows, setRows] = useState<LayoutCoefficient[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LayoutCoefficient | null>(null);
  const [form] = Form.useForm<LayoutFormValues>();
  const watchedItemCode = Form.useWatch("item_code", form) || "";
  const canEditDims = useMemo(
    () => canEditLayoutDimensions(watchedItemCode),
    [watchedItemCode],
  );

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [applyLoading, setApplyLoading] = useState(false);
  const [previewData, setPreviewData] =
    useState<GenerateFromSPreviewResponse | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [list] = await Promise.all([
        layoutCoefficientService.listAll(),
        standardProductAreaService.listAll().catch(() => []),
      ]);
      list.sort((a, b) =>
        String(a.item_code ?? "").localeCompare(
          String(b.item_code ?? ""),
          "vi",
          { numeric: true },
        ),
      );
      setRows(list);
    } catch (err) {
      notification.error({
        message: "Không thể tải hệ số layout",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.item_code, r.coefficient, r.L, r.W, r.H].some((v) =>
        String(v ?? "").toLowerCase().includes(q),
      ),
    );
  }, [rows, keyword]);

  const openCreate = () => {
    if (!canAdd) {
      message.warning("Bạn không có quyền thêm hệ số layout.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: LayoutCoefficient) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa hệ số layout.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      item_code: r.item_code,
      L: r.L != null ? Number(r.L) : null,
      W: r.W != null ? Number(r.W) : null,
      H: r.H != null ? Number(r.H) : null,
      coefficient: r.coefficient != null ? Number(r.coefficient) : null,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const itemCode = String(values.item_code ?? "").trim().toUpperCase();
      const allowDims = canEditLayoutDimensions(itemCode);

      const payload: Record<string, unknown> = { item_code: itemCode };
      if (allowDims) {
        payload.l = toNum3OrNull(values.L);
        payload.w = toNum3OrNull(values.W);
        payload.h = toNum3OrNull(values.H);
      } else {
        payload.coefficient = toDec4OrNull(values.coefficient);
      }

      setSubmitting(true);
      if (editing) {
        await layoutCoefficientService.update(editing.id, payload);
        notification.success({ message: "Cập nhật hệ số layout thành công" });
      } else {
        await layoutCoefficientService.create(payload);
        notification.success({ message: "Thêm hệ số layout thành công" });
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu hệ số layout thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      await layoutCoefficientService.remove(id);
      notification.success({ message: "Đã xoá hệ số layout" });
      await fetchAll();
    } catch (err) {
      notification.error({
        message: "Xoá hệ số layout thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const handleCalcCoefficient = async () => {
    setActionLoading(true);
    try {
      const res = await layoutCoefficientService.calcCoefficient();
      notification.success({
        message: "Đã tính Diện tích sản phẩm chuẩn",
        description:
          res?.message ||
          (res?.updated != null ? `Đã cập nhật ${res.updated} bản ghi.` : ""),
      });
      await fetchAll();
    } catch (err) {
      notification.error({
        message: "Tính diện tích sản phẩm chuẩn thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRecalculate = async () => {
    setActionLoading(true);
    try {
      const res = await layoutCoefficientService.recalculate({});
      notification.success({
        message: "Đã tính lại hệ số layout",
        description:
          res?.message ||
          (res?.updated != null ? `Đã cập nhật ${res.updated} bản ghi.` : ""),
      });
      await fetchAll();
    } catch (err) {
      notification.error({
        message: "Tính lại hệ số layout thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenPreview = async () => {
    setPreviewLoading(true);
    setPreviewOpen(true);
    try {
      const data = await layoutCoefficientService.generateFromSPreview();
      setPreviewData(data);
    } catch (err) {
      setPreviewOpen(false);
      notification.error({
        message: "Không thể xem trước tạo mã từ bộ S",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleApplyPreview = async () => {
    setApplyLoading(true);
    try {
      const res = await layoutCoefficientService.generateFromSApply();
      const errPart =
        res.errors_count > 0 ? `, ${res.errors_count} lỗi` : "";
      notification.success({
        message: `Áp dụng xong: ${res.created_count} mới, ${res.updated_count} ghi đè${errPart}`,
      });
      setPreviewOpen(false);
      await fetchAll();
    } catch (err) {
      notification.error({
        message: "Áp dụng tạo mã thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setApplyLoading(false);
    }
  };

  const dec4Validator = (label: string) => ({
    validator(_: unknown, value: unknown) {
      if (value === null || value === undefined || value === "") {
        return Promise.reject(new Error(`Vui lòng nhập ${label}`));
      }
      const n = Number(value);
      if (!Number.isFinite(n) || n < 0) {
        return Promise.reject(new Error(`${label} phải >= 0`));
      }
      const parts = String(value).split(".");
      if (parts[1] && parts[1].length > 4) {
        return Promise.reject(new Error(`${label} tối đa 4 chữ số thập phân`));
      }
      return Promise.resolve();
    },
  });

  const columns: ColumnsType<LayoutCoefficient> = [
    {
      title: "STT",
      key: "stt",
      width: 72,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Mã hàng", dataIndex: "item_code", align: "center" },
    {
      title: "Bộ",
      dataIndex: "bundle",
      width: 80,
      align: "center",
      render: (v: unknown) => v ?? "—",
    },
    {
      title: "L (cm)",
      dataIndex: "L",
      align: "right",
      render: (v: unknown) => <span className="tabular-nums">{fmtDim(v)}</span>,
    },
    {
      title: "W (cm)",
      dataIndex: "W",
      align: "right",
      render: (v: unknown) => <span className="tabular-nums">{fmtDim(v)}</span>,
    },
    {
      title: "H (cm)",
      dataIndex: "H",
      align: "right",
      render: (v: unknown) => <span className="tabular-nums">{fmtDim(v)}</span>,
    },
    {
      title: "Diện tích sản phẩm (m²)",
      dataIndex: "coefficient",
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtNum(v, 4)}</span>
      ),
    },
    {
      title: "Hệ số layout",
      dataIndex: "layout_ratio",
      key: "layout_ratio",
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtNum(v, 4)}</span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 130,
      align: "center",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmTitle="Xoá hệ số layout này?"
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record.id)}
        />
      ),
    },
  ];

  const toCreate = previewData?.to_create ?? [];
  const toUpdate = previewData?.to_update ?? [];
  const previewErrors = previewData?.errors ?? [];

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
            placeholder="Tìm mã hàng / hệ số..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 240 }}
          />
          <Button icon={<ReloadOutlined />} onClick={fetchAll} loading={loading}>
            Tải lại
          </Button>
        </Space>

        {canAdd && (
          <Space wrap>
            <Button
              icon={<ThunderboltOutlined />}
              onClick={handleOpenPreview}
              loading={previewLoading}
            >
              Tạo mã theo bộ S (xem trước)
            </Button>
            <Button
              icon={<CalculatorOutlined />}
              onClick={handleCalcCoefficient}
              loading={actionLoading}
            >
              Tính Diện tích sản phẩm chuẩn
            </Button>
            <Button
              icon={<SyncOutlined />}
              onClick={handleRecalculate}
              loading={actionLoading}
            >
              Tính lại hệ số layout
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Thêm hệ số layout
            </Button>
          </Space>
        )}
      </div>

      <Table<LayoutCoefficient>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        scroll={{ x: 1000 }}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (t) => `Tổng ${t} dòng`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <Modal
        title={editing ? "Cập nhật hệ số layout" : "Thêm hệ số layout"}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Huỷ"
        width={600}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="item_code"
            label="Mã hàng"
            rules={[{ required: true, message: "Vui lòng nhập mã hàng" }]}
            extra={
              watchedItemCode
                ? canEditDims
                  ? "Mã thuộc nhóm '0' hoặc 'S1': nhập kích thước L, W, H."
                  : "Mã không thuộc '0' hoặc 'S1': nhập trực tiếp Diện tích sản phẩm (m²)."
                : undefined
            }
          >
            <Input placeholder="VD: 66-84008-01-B2 hoặc 66-84008-S1-..." />
          </Form.Item>

          <Row gutter={12}>
            <Col span={8}>
              <Form.Item
                name="L"
                label="Chiều dài (L)"
                rules={canEditDims ? [dec4Validator("chiều dài L")] : []}
              >
                <InputNumber
                  min={0}
                  step={0.001}
                  precision={3}
                  disabled={!canEditDims}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="W"
                label="Chiều rộng (W)"
                rules={canEditDims ? [dec4Validator("chiều rộng W")] : []}
              >
                <InputNumber
                  min={0}
                  step={0.001}
                  precision={3}
                  disabled={!canEditDims}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="H"
                label="Chiều cao (H)"
                rules={canEditDims ? [dec4Validator("chiều cao H")] : []}
              >
                <InputNumber
                  min={0}
                  step={0.001}
                  precision={3}
                  disabled={!canEditDims}
                  style={{ width: "100%" }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="coefficient"
            label="Diện tích sản phẩm (m²)"
            rules={!canEditDims ? [dec4Validator("diện tích sản phẩm")] : []}
          >
            <InputNumber
              min={0}
              step={0.0001}
              precision={4}
              disabled={canEditDims}
              style={{ width: "100%" }}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Xem trước tạo mã theo bộ S"
        open={previewOpen}
        onOk={handleApplyPreview}
        onCancel={() => setPreviewOpen(false)}
        confirmLoading={applyLoading}
        okText="Áp dụng"
        cancelText="Đóng"
        width={920}
        destroyOnClose
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <Title level={5} style={{ margin: "0 0 8px" }}>
              <Tag color="green">Mới</Tag> Các mã tạo ra từ bộ S (
              {toCreate.length} mới)
            </Title>
            <Table<GenerateFromSPreviewItem>
              rowKey="item_code"
              size="small"
              loading={previewLoading}
              pagination={false}
              dataSource={toCreate}
              columns={[
                { title: "Mã", dataIndex: "item_code" },
                {
                  title: "Diện tích (m²) mới",
                  dataIndex: "new_coefficient",
                  align: "right",
                },
                {
                  title: "Nguồn",
                  dataIndex: "sources",
                  render: (s: string[]) => (s || []).join(", "),
                },
              ]}
            />
          </div>

          <Divider style={{ margin: 0 }} />

          <div>
            <Title level={5} style={{ margin: "0 0 8px" }}>
              <Tag color="blue">Ghi đè</Tag> Các mã sẽ ghi đè sắp tới (
              {toUpdate.length})
            </Title>
            <Table<GenerateFromSPreviewItem>
              rowKey="item_code"
              size="small"
              loading={previewLoading}
              pagination={false}
              dataSource={toUpdate}
              columns={[
                { title: "Mã", dataIndex: "item_code" },
                {
                  title: "Diện tích cũ",
                  dataIndex: "old_coefficient",
                  align: "right",
                },
                {
                  title: "Diện tích mới",
                  dataIndex: "new_coefficient",
                  align: "right",
                },
                {
                  title: "Nguồn",
                  dataIndex: "sources",
                  render: (s: string[]) => (s || []).join(", "),
                },
              ]}
            />
          </div>

          {previewErrors.length > 0 && (
            <>
              <Divider style={{ margin: 0 }} />
              <div>
                <Title level={5} style={{ margin: "0 0 8px", color: "#dc2626" }}>
                  Các mã lỗi ({previewErrors.length})
                </Title>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {previewErrors.map((errMsg, i) => (
                    <li key={i}>
                      <Text type="danger">{errMsg}</Text>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
};
