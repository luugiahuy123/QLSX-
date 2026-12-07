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
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  CalculatorOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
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
  type LayoutCoefficientRequest,
} from "@/services/layoutCoefficientService";
import { standardProductAreaService } from "@/services/standardProductAreaService";
import type { LayoutCoefficient } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel, toExportNumber } from "@/utils/exportExcel";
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
  const canView = hasPermission("layout-coefficients.view");
  const canAdd = hasPermission("layout-coefficients.create");
  const canEdit = hasPermission("layout-coefficients.update");
  const canDelete = hasPermission("layout-coefficients.delete");
  const canApplyGenerate = canAdd && canEdit;

  const [loading, setLoading] = useState(false);
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<LayoutCoefficient>();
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
      showToast.error({
        message: "Không thể tải hệ số layout",
        description: extractQlsxMutationError(err),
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
      showToast.warning("Bạn không có quyền thêm hệ số layout.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: LayoutCoefficient) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa hệ số layout.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      item_code: r.item_code,
      L: r.L !== null && r.L !== undefined && r.L !== "" ? Number(r.L) : null,
      W: r.W !== null && r.W !== undefined && r.W !== "" ? Number(r.W) : null,
      H: r.H !== null && r.H !== undefined && r.H !== "" ? Number(r.H) : null,
      coefficient:
        r.coefficient !== null &&
        r.coefficient !== undefined &&
        r.coefficient !== ""
          ? Number(r.coefficient)
          : null,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const itemCode = String(values.item_code ?? "").trim().toUpperCase();
      const allowDims = canEditLayoutDimensions(itemCode);

      const payload: LayoutCoefficientRequest = allowDims
        ? {
            item_code: itemCode,
            L: toNum3OrNull(values.L),
            W: toNum3OrNull(values.W),
            H: toNum3OrNull(values.H),
            coefficient: null,
          }
        : {
            item_code: itemCode,
            L: editing ? toNum3OrNull(editing.L) : null,
            W: editing ? toNum3OrNull(editing.W) : null,
            H: editing ? toNum3OrNull(editing.H) : null,
            coefficient: toDec4OrNull(values.coefficient),
          };

      setSubmitting(true);
      if (editing) {
        await layoutCoefficientService.update(editing.id, payload);
        showToast.success({ message: "Cập nhật hệ số layout thành công" });
      } else {
        await layoutCoefficientService.create(payload);
        showToast.success({ message: "Thêm hệ số layout thành công" });
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu hệ số layout thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) {
      showToast.warning("Bạn không có quyền xoá hệ số layout.");
      return;
    }
    try {
      await layoutCoefficientService.remove(id);
      showToast.success({ message: "Đã xoá hệ số layout" });
      await fetchAll();
    } catch (err) {
      showToast.error({
        message: "Xoá hệ số layout thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleCalcCoefficient = () => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền tính diện tích sản phẩm.");
      return;
    }
    Modal.confirm({
      title: "Xác nhận tính diện tích sản phẩm hàng loạt?",
      content:
        "Hệ thống sẽ tính lại Diện tích sản phẩm cho các mã có kích thước L và W > 0 (không làm thay đổi Hệ số layout).",
      okText: "Thực hiện",
      cancelText: "Huỷ",
      onOk: async () => {
        setActionLoading(true);
        try {
          const res = await layoutCoefficientService.calcCoefficient();
          showToast.success({
            message: "Đã tính Diện tích sản phẩm chuẩn",
            description:
              res?.message ||
              (res?.updated != null
                ? `Đã cập nhật ${res.updated} bản ghi.`
                : ""),
          });
          await fetchAll();
        } catch (err) {
          showToast.error({
            message: "Tính diện tích sản phẩm chuẩn thất bại",
            description: extractQlsxMutationError(err),
          });
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleRecalculate = () => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền tính lại hệ số layout.");
      return;
    }
    Modal.confirm({
      title: "Xác nhận tính lại hệ số layout hàng loạt?",
      content:
        "Hệ thống sẽ tính lại Hệ số layout dựa trên Diện tích sản phẩm chuẩn đang được lựa chọn.",
      okText: "Thực hiện",
      cancelText: "Huỷ",
      onOk: async () => {
        setActionLoading(true);
        try {
          const res = await layoutCoefficientService.recalculate();
          const denomPart =
            res?.denominator_used != null
              ? ` (Diện tích chuẩn: ${fmtNum(res.denominator_used, 4)} m²)`
              : "";
          showToast.success({
            message: "Đã tính lại hệ số layout",
            description: res?.message
              ? `${res.message}${denomPart}`
              : res?.updated != null
                ? `Đã cập nhật ${res.updated} bản ghi.${denomPart}`
                : undefined,
          });
          await fetchAll();
        } catch (err) {
          showToast.error({
            message: "Tính lại hệ số layout thất bại",
            description: extractQlsxMutationError(err),
          });
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleOpenPreview = async () => {
    if (!canView) {
      showToast.warning("Bạn không có quyền xem trước tạo mã từ bộ S.");
      return;
    }
    setPreviewLoading(true);
    setPreviewOpen(true);
    try {
      const data = await layoutCoefficientService.generateFromSPreview();
      setPreviewData(data);
    } catch (err) {
      setPreviewOpen(false);
      showToast.error({
        message: "Không thể xem trước tạo mã từ bộ S",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleApplyPreview = async () => {
    if (!canApplyGenerate) {
      showToast.warning(
        "Cần đồng thời quyền thêm và sửa hệ số layout để áp dụng sinh mã bộ.",
      );
      return;
    }
    setApplyLoading(true);
    try {
      const res = await layoutCoefficientService.generateFromSApply();
      const errPart =
        res.errors_count > 0 ? `, ${res.errors_count} lỗi` : "";
      const appliedPart =
        res.applied != null ? ` (${res.applied} bản ghi)` : "";
      showToast.success({
        message: `Áp dụng xong: ${res.created_count} mới, ${res.updated_count} ghi đè${errPart}${appliedPart}`,
      });
      setPreviewOpen(false);
      await fetchAll();
    } catch (err) {
      showToast.error({
        message: "Áp dụng tạo mã thất bại",
        description: extractQlsxMutationError(err),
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

  const handleExportExcel = () => {
    exportToExcel({
      rows: filtered,
      sheetName: "He so layout",
      fileNamePrefix: "DanhMuc_HeSoLayout",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        { header: "Mã hàng", width: 22, value: (r) => r.item_code },
        { header: "Bộ", width: 10, value: (r) => toExportNumber(r.bundle) },
        { header: "L (cm)", width: 12, value: (r) => toExportNumber(r.L) },
        { header: "W (cm)", width: 12, value: (r) => toExportNumber(r.W) },
        { header: "H (cm)", width: 12, value: (r) => toExportNumber(r.H) },
        {
          header: "Diện tích sản phẩm (m²)",
          width: 24,
          value: (r) => toExportNumber(r.coefficient),
        },
        {
          header: "Hệ số layout",
          width: 16,
          value: (r) => toExportNumber(r.layout_ratio),
        },
      ],
    });
  };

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
      render: (v: unknown) =>
        v === null || v === undefined || v === "" ? "—" : String(v),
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
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
          >
            Xuất Excel
          </Button>
        </Space>

        {(canView || canEdit || canAdd) && (
          <Space wrap>
            {canView && (
              <Button
                icon={<ThunderboltOutlined />}
                onClick={handleOpenPreview}
                loading={previewLoading}
              >
                Tạo mã theo bộ S (xem trước)
              </Button>
            )}
            {canEdit && (
              <>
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
              </>
            )}
            {canAdd && (
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                Thêm hệ số layout
              </Button>
            )}
          </Space>
        )}
      </div>

      <Table<LayoutCoefficient>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        onRow={getRowProps}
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
                  confirm: { title: "Xoá hệ số layout này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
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
        okButtonProps={{
          disabled: !canApplyGenerate || previewLoading,
          title: !canApplyGenerate
            ? "Cần đồng thời quyền CREATE và UPDATE để áp dụng"
            : undefined,
        }}
        cancelText="Đóng"
        width={920}
        destroyOnClose
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {!canApplyGenerate && (
            <Text type="secondary">
              Bạn chỉ có quyền xem trước. Cần đồng thời quyền thêm và sửa để áp
              dụng sinh mã bộ.
            </Text>
          )}
          <div>
            <Title level={5} style={{ margin: "0 0 8px" }}>
              <Tag color="green">Mới</Tag> Mã mới được sinh (
              {previewData?.created_count ?? toCreate.length})
            </Title>
            <Table<GenerateFromSPreviewItem>
              rowKey="item_code"
              size="small"
              loading={previewLoading}
              pagination={false}
              dataSource={toCreate}
              columns={[
                {
                  title: "STT",
                  key: "stt",
                  width: 64,
                  align: "center",
                  render: (_, __, idx) => idx + 1,
                },
                { title: "Mã", dataIndex: "item_code", align: "center" },
                {
                  title: "Diện tích (m²) mới",
                  dataIndex: "new_coefficient",
                  align: "center",
                  render: (v: unknown) => (
                    <span className="tabular-nums">{fmtNum(v, 4)}</span>
                  ),
                },
                {
                  title: "Nguồn",
                  dataIndex: "sources",
                  align: "center",
                  render: (s: string[]) => (s || []).join(", "),
                },
              ]}
            />
          </div>

          <Divider style={{ margin: 0 }} />

          <div>
            <Title level={5} style={{ margin: "0 0 8px" }}>
              <Tag color="blue">Ghi đè</Tag> Mã hiện có nhưng thay đổi diện tích (
              {previewData?.updated_count ?? toUpdate.length})
            </Title>
            <Table<GenerateFromSPreviewItem>
              rowKey="item_code"
              size="small"
              loading={previewLoading}
              pagination={false}
              dataSource={toUpdate}
              columns={[
                {
                  title: "STT",
                  key: "stt",
                  width: 64,
                  align: "center",
                  render: (_, __, idx) => idx + 1,
                },
                { title: "Mã", dataIndex: "item_code", align: "center" },
                {
                  title: "Diện tích cũ",
                  dataIndex: "old_coefficient",
                  align: "center",
                  render: (v: unknown) => (
                    <span className="tabular-nums">{fmtNum(v, 4)}</span>
                  ),
                },
                {
                  title: "Diện tích mới",
                  dataIndex: "new_coefficient",
                  align: "center",
                  render: (v: unknown) => (
                    <span className="tabular-nums">{fmtNum(v, 4)}</span>
                  ),
                },
                {
                  title: "Nguồn",
                  dataIndex: "sources",
                  align: "center",
                  render: (s: string[]) => (s || []).join(", "),
                },
              ]}
            />
          </div>

          <Divider style={{ margin: 0 }} />

          <div>
            <Title level={5} style={{ margin: "0 0 8px", color: "#dc2626" }}>
              <Tag color="red">Lỗi</Tag> Danh sách mã lỗi / thiếu mã thành phần (
              {previewData?.errors_count ?? previewErrors.length})
            </Title>
            {previewErrors.length > 0 ? (
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {previewErrors.map((errMsg, i) => (
                  <li key={i}>
                    <Text type="danger">{errMsg}</Text>
                  </li>
                ))}
              </ul>
            ) : (
              <Text type="secondary">Không có mã lỗi.</Text>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
