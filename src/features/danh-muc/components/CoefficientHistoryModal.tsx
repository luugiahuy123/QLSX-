import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  DatePicker,
  Descriptions,
  Empty,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  EyeOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import type {
  CoefficientHistoryItem,
  CoefficientHistoryQueryParams,
  CoefficientHistoryResponse,
} from "@/services/coefficientImportHistory";
import { formatVietnamDateTime } from "@/utils/dateTime";
import { extractQlsxMutationError } from "@/utils/errors";

const { RangePicker } = DatePicker;
const { Text } = Typography;

export interface CoefficientHistoryModalProps {
  open: boolean;
  title: string;
  coefficientType: "standard" | "layout";
  lockedCoefficientId?: string;
  lockedItemCode?: string;
  onCancel: () => void;
  fetchHistory: (
    params: CoefficientHistoryQueryParams,
  ) => Promise<CoefficientHistoryResponse>;
}

const ACTION_OPTIONS = [
  { label: "Thêm mới", value: "create" },
  { label: "Chỉnh sửa", value: "update" },
  { label: "Xóa", value: "delete" },
  { label: "Import Excel", value: "import_excel" },
  { label: "Tính toán lại", value: "recalculate" },
  { label: "Sinh mã bộ tự động", value: "generate_from_s" },
];

const SOURCE_OPTIONS = [
  { label: "Thủ công (UI)", value: "manual" },
  { label: "Import Excel", value: "import_excel" },
  { label: "Tính toán hàng loạt", value: "batch_recalculate" },
  { label: "Sinh mã bộ S", value: "generate_from_s" },
  { label: "Hệ thống / API", value: "system" },
];

function getActionMeta(rawAction: string): { label: string; color: string } {
  const key = rawAction.trim().toLowerCase();
  if (key === "create" || key === "created" || key === "insert" || key === "add") {
    return { label: "Thêm mới", color: "green" };
  }
  if (key === "update" || key === "updated" || key === "edit") {
    return { label: "Chỉnh sửa", color: "blue" };
  }
  if (key === "delete" || key === "deleted" || key === "remove") {
    return { label: "Xóa", color: "red" };
  }
  if (key === "import" || key === "import_excel" || key === "import-excel") {
    return { label: "Import Excel", color: "cyan" };
  }
  if (
    key === "recalculate" ||
    key === "calc_coefficient" ||
    key === "calculate" ||
    key === "recalc"
  ) {
    return { label: "Tính toán lại", color: "purple" };
  }
  if (
    key === "generate_from_s" ||
    key === "generate-from-s" ||
    key === "generate" ||
    key === "auto_generate"
  ) {
    return { label: "Sinh mã bộ tự động", color: "geekblue" };
  }
  return { label: rawAction || "—", color: "default" };
}

function getSourceLabel(rawSource?: string | null): string {
  if (!rawSource) return "—";
  const key = rawSource.trim().toLowerCase();
  const map: Record<string, string> = {
    manual: "Thủ công",
    ui: "Giao diện",
    import_excel: "Import Excel",
    "import-excel": "Import Excel",
    excel: "Import Excel",
    recalculate: "Tính toán lại",
    batch_recalculate: "Tính toán lại",
    calc_coefficient: "Tính diện tích chuẩn",
    generate_from_s: "Sinh mã bộ S",
    "generate-from-s": "Sinh mã bộ S",
    system: "Hệ thống",
    api: "API",
  };
  return map[key] ?? rawSource;
}

function getFieldLabel(
  field: string,
  coefficientType: "standard" | "layout",
): string {
  const map: Record<string, string> = {
    item_code: "Mã hàng",
    coefficient:
      coefficientType === "standard"
        ? "Hệ số chuẩn"
        : "Diện tích sản phẩm (m²)",
    L: "Chiều dài (L)",
    l: "Chiều dài (L)",
    W: "Chiều rộng (W)",
    w: "Chiều rộng (W)",
    H: "Chiều cao (H)",
    h: "Chiều cao (H)",
    layout_ratio: "Hệ số Layout",
    bundle: "Bộ (Bundle)",
    standard_area: "Diện tích sản phẩm chuẩn",
    denominator_used: "Diện tích chuẩn áp dụng",
    created_at: "Ngày tạo",
    updated_at: "Ngày cập nhật",
  };
  return map[field] ?? field;
}

function formatComparisonValue(field: string, val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (field === "created_at" || field === "updated_at") {
    return formatVietnamDateTime(val);
  }
  if (typeof val === "boolean") return val ? "Có" : "Không";
  if (typeof val === "number") {
    return Number.isInteger(val)
      ? String(val)
      : Number(val.toFixed(4)).toString();
  }
  if (typeof val === "object") {
    if (Array.isArray(val)) return val.join(", ") || "—";
    return Object.entries(val as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${String(v ?? "—")}`)
      .join("; ");
  }
  return String(val);
}

interface ComparisonRow {
  field: string;
  label: string;
  beforeText: string;
  afterText: string;
  changed: boolean;
}

export const CoefficientHistoryModal: React.FC<CoefficientHistoryModalProps> = ({
  open,
  title,
  coefficientType,
  lockedCoefficientId,
  lockedItemCode,
  onCancel,
  fetchHistory,
}) => {
  const isSingleItem = Boolean(lockedCoefficientId || lockedItemCode);

  const [itemCodeFilter, setItemCodeFilter] = useState("");
  const [actorFilter, setActorFilter] = useState("");
  const [actionFilter, setActionFilter] = useState<string | undefined>();
  const [sourceFilter, setSourceFilter] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<CoefficientHistoryItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);

  const [detailItem, setDetailItem] = useState<CoefficientHistoryItem | null>(
    null,
  );

  const loadHistory = useCallback(
    async (targetPage = currentPage, targetSize = pageSize) => {
      if (!open) return;
      setLoading(true);
      setError(null);
      try {
        const params: CoefficientHistoryQueryParams = {
          page: targetPage,
          per_page: targetSize,
        };
        if (lockedCoefficientId) {
          params.coefficient_id = lockedCoefficientId;
        }
        const effectiveItemCode = lockedItemCode || itemCodeFilter.trim();
        if (effectiveItemCode && !lockedCoefficientId) {
          params.item_code = effectiveItemCode;
        }
        if (actionFilter) params.action = actionFilter;
        if (sourceFilter?.trim()) params.source = sourceFilter.trim();
        if (dateRange?.[0] && dateRange?.[1]) {
          params.date_from = dateRange[0].startOf("day").toISOString();
          params.date_to = dateRange[1].endOf("day").toISOString();
        }

        const res = await fetchHistory(params);
        setRows(res.data);
        setTotal(res.total);
        setCurrentPage(res.current_page);
        setPageSize(res.per_page);
      } catch (err) {
        const msg = extractQlsxMutationError(
          err,
          "Không thể tải lịch sử thay đổi.",
        );
        setError(msg);
      } finally {
        setLoading(false);
      }
    },
    [
      open,
      currentPage,
      pageSize,
      lockedCoefficientId,
      lockedItemCode,
      itemCodeFilter,
      actionFilter,
      sourceFilter,
      dateRange,
      fetchHistory,
    ],
  );

  useEffect(() => {
    if (open) {
      setItemCodeFilter(lockedItemCode ?? "");
      setActorFilter("");
      setActionFilter(undefined);
      setSourceFilter(undefined);
      setDateRange(null);
      setCurrentPage(1);
      setDetailItem(null);
    }
  }, [open, lockedCoefficientId, lockedItemCode]);

  useEffect(() => {
    if (open) {
      void loadHistory(1, pageSize);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lockedCoefficientId, lockedItemCode]);

  const displayedRows = useMemo(() => {
    const q = actorFilter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      String(r.performed_by ?? "").toLowerCase().includes(q),
    );
  }, [rows, actorFilter]);

  const comparisonRows = useMemo((): ComparisonRow[] => {
    if (!detailItem) return [];
    const before = detailItem.before_values ?? {};
    const after = detailItem.after_values ?? {};
    const changedSet = new Set(
      (detailItem.changed_fields ?? []).map((f) => f.trim()),
    );
    const keys = Array.from(
      new Set([...Object.keys(before), ...Object.keys(after)]),
    ).filter((k) => k !== "id");

    return keys.map((field) => {
      const beforeText = formatComparisonValue(field, before[field]);
      const afterText = formatComparisonValue(field, after[field]);
      const changed =
        changedSet.has(field) || beforeText !== afterText;
      return {
        field,
        label: getFieldLabel(field, coefficientType),
        beforeText,
        afterText,
        changed,
      };
    });
  }, [detailItem, coefficientType]);

  const handleResetFilters = () => {
    setItemCodeFilter(lockedItemCode ?? "");
    setActorFilter("");
    setActionFilter(undefined);
    setSourceFilter(undefined);
    setDateRange(null);
    setCurrentPage(1);
    window.setTimeout(() => {
      void loadHistory(1, pageSize);
    }, 0);
  };

  const columns: ColumnsType<CoefficientHistoryItem> = [
    {
      title: "STT",
      key: "stt",
      width: 64,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Mã hàng",
      dataIndex: "item_code",
      key: "item_code",
      align: "left",
      render: (code: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {code || "—"}
        </span>
      ),
    },
    {
      title: "Hành động",
      dataIndex: "action",
      key: "action",
      width: 155,
      align: "center",
      render: (action: string) => {
        const meta = getActionMeta(action);
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: "Nguồn thao tác",
      dataIndex: "source",
      key: "source",
      width: 150,
      align: "center",
      render: (src: string | null) => getSourceLabel(src),
    },
    {
      title: "Người thực hiện",
      dataIndex: "performed_by",
      key: "performed_by",
      width: 160,
      align: "left",
      render: (actor: string | null) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {actor || "Hệ thống"}
        </span>
      ),
    },
    {
      title: "Thời gian",
      dataIndex: "performed_at",
      key: "performed_at",
      width: 175,
      align: "center",
      render: (dt: string | null) => (
        <span className="tabular-nums">{formatVietnamDateTime(dt)}</span>
      ),
    },
    {
      title: "Chi tiết",
      key: "detail",
      width: 100,
      align: "center",
      render: (_, record) => (
        <Button
          size="small"
          icon={<EyeOutlined />}
          onClick={() => setDetailItem(record)}
        >
          Xem
        </Button>
      ),
    },
  ];

  return (
    <>
      <Modal
        title={
          <Space>
            <HistoryOutlined style={{ color: "#0e6481" }} />
            <span>{title}</span>
          </Space>
        }
        open={open}
        onCancel={onCancel}
        footer={
          <Button onClick={onCancel}>Đóng</Button>
        }
        width="min(1120px, 96vw)"
        styles={{ body: { maxHeight: "78vh", overflowY: "auto" } }}
        destroyOnClose
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              padding: "10px 12px",
              background: "#f8fafc",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
            }}
          >
            <Input
              allowClear
              disabled={isSingleItem}
              prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
              placeholder="Tìm mã hàng..."
              value={itemCodeFilter}
              onChange={(e) => setItemCodeFilter(e.target.value)}
              onPressEnter={() => loadHistory(1, pageSize)}
              style={{ width: 170 }}
            />
            <Input
              allowClear
              placeholder="Người thực hiện (trang hiện tại)..."
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              style={{ width: 210 }}
            />
            <Select
              allowClear
              placeholder="Loại hành động"
              value={actionFilter}
              onChange={(val) => setActionFilter(val)}
              options={ACTION_OPTIONS}
              style={{ width: 170 }}
            />
            <Select
              allowClear
              placeholder="Nguồn thao tác"
              value={sourceFilter}
              onChange={(val) => setSourceFilter(val)}
              options={SOURCE_OPTIONS}
              style={{ width: 170 }}
            />
            <RangePicker
              format="DD/MM/YYYY"
              placeholder={["Từ ngày", "Đến ngày"]}
              value={dateRange}
              onChange={(vals) =>
                setDateRange(
                  vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null,
                )
              }
            />
            <Button
              type="primary"
              icon={<SearchOutlined />}
              onClick={() => loadHistory(1, pageSize)}
              loading={loading}
            >
              Lọc
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={handleResetFilters}
              disabled={loading}
            >
              Đặt lại
            </Button>
          </div>

          {error && (
            <Alert
              type="error"
              showIcon
              message="Không thể tải lịch sử thay đổi"
              description={error}
              action={
                <Button size="small" onClick={() => loadHistory(currentPage, pageSize)}>
                  Thử lại
                </Button>
              }
            />
          )}

          <Table<CoefficientHistoryItem>
            rowKey="id"
            size="middle"
            bordered
            loading={loading}
            columns={columns}
            dataSource={displayedRows}
            scroll={{ x: 900 }}
            locale={{
              emptyText: (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Chưa có lịch sử thay đổi phù hợp"
                />
              ),
            }}
            pagination={{
              current: currentPage,
              pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: ["10", "20", "50", "100"],
              showTotal: (t) => `Tổng ${t} bản ghi lịch sử`,
              onChange: (p, ps) => {
                const targetPage = ps !== pageSize ? 1 : p;
                void loadHistory(targetPage, ps);
              },
            }}
          />
        </div>
      </Modal>

      <Modal
        title={
          <Space>
            <EyeOutlined style={{ color: "#0e6481" }} />
            <span>
              Chi tiết lịch sử{detailItem?.item_code ? ` — ${detailItem.item_code}` : ""}
            </span>
          </Space>
        }
        open={Boolean(detailItem)}
        onCancel={() => setDetailItem(null)}
        footer={
          <Button onClick={() => setDetailItem(null)}>Đóng</Button>
        }
        width="min(780px, 95vw)"
        styles={{ body: { maxHeight: "75vh", overflowY: "auto" } }}
        destroyOnClose
      >
        {detailItem && (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Descriptions size="small" bordered column={{ xs: 1, sm: 2 }}>
              <Descriptions.Item label="Mã hàng">
                <Text strong>{detailItem.item_code || "—"}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Hành động">
                <Tag color={getActionMeta(detailItem.action).color}>
                  {getActionMeta(detailItem.action).label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Người thực hiện">
                {detailItem.performed_by || "Hệ thống"}
              </Descriptions.Item>
              <Descriptions.Item label="Thời gian thực hiện">
                <span className="tabular-nums">
                  {formatVietnamDateTime(detailItem.performed_at)}
                </span>
              </Descriptions.Item>
              <Descriptions.Item label="Nguồn thao tác">
                {getSourceLabel(detailItem.source)}
              </Descriptions.Item>
              {detailItem.excel_row != null && (
                <Descriptions.Item label="Dòng Excel">
                  Dòng {detailItem.excel_row}
                </Descriptions.Item>
              )}
              {detailItem.import_batch_id && (
                <Descriptions.Item label="Mã đợt import" span={2}>
                  <Text code>{detailItem.import_batch_id}</Text>
                </Descriptions.Item>
              )}
              {detailItem.note && (
                <Descriptions.Item label="Ghi chú" span={2}>
                  {detailItem.note}
                </Descriptions.Item>
              )}
            </Descriptions>

            <div>
              <Text strong style={{ display: "block", marginBottom: 8 }}>
                Bảng so sánh giá trị trước và sau thay đổi
              </Text>
              {comparisonRows.length > 0 ? (
                <Table<ComparisonRow>
                  rowKey="field"
                  size="small"
                  bordered
                  pagination={false}
                  dataSource={comparisonRows}
                  onRow={(record) => ({
                    style: record.changed
                      ? { backgroundColor: "#fefce8" }
                      : undefined,
                  })}
                  columns={[
                    {
                      title: "Trường dữ liệu",
                      dataIndex: "label",
                      key: "label",
                      width: 210,
                      render: (label: string, r) => (
                        <Space size={6}>
                          <span style={{ fontWeight: r.changed ? 600 : 400 }}>
                            {label}
                          </span>
                          {r.changed && <Tag color="gold">Thay đổi</Tag>}
                        </Space>
                      ),
                    },
                    {
                      title: "Giá trị trước",
                      dataIndex: "beforeText",
                      key: "beforeText",
                      render: (val: string) => (
                        <span
                          style={{
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                            color: "#64748b",
                          }}
                        >
                          {val}
                        </span>
                      ),
                    },
                    {
                      title: "Giá trị sau",
                      dataIndex: "afterText",
                      key: "afterText",
                      render: (val: string, r) => (
                        <span
                          style={{
                            whiteSpace: "normal",
                            wordBreak: "break-word",
                            fontWeight: r.changed ? 600 : 400,
                            color: r.changed ? "#0f172a" : undefined,
                          }}
                        >
                          {val}
                        </span>
                      ),
                    },
                  ]}
                />
              ) : (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có dữ liệu chi tiết trường thay đổi"
                />
              )}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
