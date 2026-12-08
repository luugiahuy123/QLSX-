import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Modal,
  Row,
  Space,
  Spin,
  Statistic,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CopyOutlined,
  ExclamationCircleOutlined,
  FileExcelOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import * as XLSX from "xlsx";
import {
  productivityEntryService,
  type ProductivityIssueItem,
  type ProductivityIssuesResponse,
  type SaveCalcsFilteredPayload,
} from "@/services/productivityEntryService";
import { extractQlsxMutationError } from "@/utils/errors";
import { showToast } from "@/utils/toast";

export type MissingIssueTabKey =
  | "missing_standard"
  | "missing_layout"
  | "layout_issues";

export interface MissingCoefficientsModalProps {
  open: boolean;
  onCancel: () => void;
  filters?: SaveCalcsFilteredPayload;
  defaultTab?: MissingIssueTabKey;
  onDataLoaded?: (res: ProductivityIssuesResponse) => void;
}

function formatNum(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  return Number.isFinite(n) ? n.toLocaleString("vi-VN") : "—";
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  const ok = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!ok) {
    throw new Error("Trình duyệt không cho phép sao chép vào clipboard.");
  }
}

export const MissingCoefficientsModal: React.FC<
  MissingCoefficientsModalProps
> = ({
  open,
  onCancel,
  filters,
  defaultTab = "missing_standard",
  onDataLoaded,
}) => {
  const [activeTab, setActiveTab] = useState<MissingIssueTabKey>(defaultTab);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ProductivityIssuesResponse | null>(null);

  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const onDataLoadedRef = useRef(onDataLoaded);
  onDataLoadedRef.current = onDataLoaded;
  const filtersKey = useMemo(() => JSON.stringify(filters ?? {}), [filters]);

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await productivityEntryService.getIssues(
        filtersRef.current ?? {},
      );
      setData(res);
      onDataLoadedRef.current?.(res);
    } catch (err) {
      const msg = extractQlsxMutationError(
        err,
        "Không thể kiểm tra danh sách mã hàng thiếu.",
      );
      setError(msg);
      showToast.error({
        message: "Kiểm tra mã hàng thiếu thất bại",
        description: msg,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setActiveTab(defaultTab);
      setKeyword("");
      setCurrentPage(1);
      void loadIssues();
    }
  }, [open, defaultTab, filtersKey, loadIssues]);

  const missingStandard = data?.missing_standard ?? [];
  const missingLayout = data?.missing_layout ?? [];
  const layoutIssues = data?.layout_issues ?? [];

  const activeList = useMemo(() => {
    if (activeTab === "missing_standard") return missingStandard;
    if (activeTab === "missing_layout") return missingLayout;
    return layoutIssues;
  }, [activeTab, missingStandard, missingLayout, layoutIssues]);

  const filteredList = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return activeList;
    return activeList.filter(
      (item) =>
        String(item.item_code ?? "").toLowerCase().includes(q) ||
        String(item.layout_key11 ?? "").toLowerCase().includes(q) ||
        String(item.reason ?? "").toLowerCase().includes(q),
    );
  }, [activeList, keyword]);

  const handleCopyAll = async () => {
    if (filteredList.length === 0) {
      showToast.warning("Không có mã hàng nào để sao chép.");
      return;
    }
    const codes = Array.from(
      new Set(
        filteredList
          .map((item) => String(item.item_code ?? "").trim())
          .filter(Boolean),
      ),
    );
    try {
      await copyTextToClipboard(codes.join("\n"));
      showToast.success(`Đã sao chép ${codes.length} mã hàng vào clipboard.`);
    } catch (err) {
      showToast.error(
        err instanceof Error ? err.message : "Không thể sao chép danh sách.",
      );
    }
  };

  const handleExportExcel = () => {
    if (!data) return;
    const totalCount =
      missingStandard.length + missingLayout.length + layoutIssues.length;
    if (totalCount === 0) {
      showToast.warning("Không có dữ liệu mã hàng thiếu để xuất Excel.");
      return;
    }

    const wb = XLSX.utils.book_new();
    const toSheet = (rows: ProductivityIssueItem[]) =>
      XLSX.utils.json_to_sheet(
        rows.map((r, idx) => ({
          STT: idx + 1,
          "Mã hàng": r.item_code ?? "",
          "Key Layout 11": r.layout_key11 ?? "",
          "Số dòng năng suất": r.row_count ?? "",
          "Nguyên nhân / Ghi chú": r.reason ?? "",
        })),
      );

    XLSX.utils.book_append_sheet(
      wb,
      toSheet(missingStandard),
      "ThieuHeSoChuan",
    );
    XLSX.utils.book_append_sheet(
      wb,
      toSheet(missingLayout),
      "ThieuHeSoLayout",
    );
    XLSX.utils.book_append_sheet(wb, toSheet(layoutIssues), "VanDeLayout");

    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
    XLSX.writeFile(wb, `DanhSachMaHangThieu_${stamp}.xlsx`);
    showToast.success("Đã xuất file Excel danh sách mã hàng thiếu.");
  };

  const columns: ColumnsType<ProductivityIssueItem> = [
    {
      title: "STT",
      key: "stt",
      width: 72,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Mã hàng",
      dataIndex: "item_code",
      key: "item_code",
      align: "left",
      render: (code: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word", fontWeight: 500 }}>
          {code || "—"}
        </span>
      ),
    },
    ...(activeTab !== "missing_standard"
      ? [
          {
            title: "Key Layout (11 ký tự)",
            dataIndex: "layout_key11",
            key: "layout_key11",
            width: 170,
            align: "center" as const,
            render: (v: string | null | undefined) => v || "—",
          },
        ]
      : []),
    {
      title: "Số dòng năng suất",
      dataIndex: "row_count",
      key: "row_count",
      width: 150,
      align: "right",
      render: (v: unknown) => <span className="tabular-nums">{formatNum(v)}</span>,
    },
    {
      title: "Nguyên nhân / Ghi chú",
      dataIndex: "reason",
      key: "reason",
      align: "left",
      render: (v: string | null | undefined) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {v || "—"}
        </span>
      ),
    },
  ];

  return (
    <Modal
      title={
        <Space>
          <ExclamationCircleOutlined style={{ color: "#d97706" }} />
          <span>Kiểm tra danh sách mã hàng thiếu hệ số</span>
        </Space>
      }
      open={open}
      onCancel={onCancel}
      footer={
        <Button onClick={onCancel}>Đóng</Button>
      }
      width="min(1080px, 96vw)"
      styles={{ body: { maxHeight: "78vh", overflowY: "auto" } }}
      destroyOnClose
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Row gutter={[12, 12]}>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Thiếu hệ số chuẩn"
                value={data ? missingStandard.length : 0}
                valueStyle={{
                  color: missingStandard.length > 0 ? "#dc2626" : "#15803d",
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Thiếu hệ số Layout"
                value={data ? missingLayout.length : 0}
                valueStyle={{
                  color: missingLayout.length > 0 ? "#d97706" : "#15803d",
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={8}>
            <Card size="small">
              <Statistic
                title="Vấn đề Layout"
                value={data ? layoutIssues.length : 0}
                valueStyle={{
                  color: layoutIssues.length > 0 ? "#ea580c" : "#15803d",
                  fontVariantNumeric: "tabular-nums",
                }}
              />
            </Card>
          </Col>
        </Row>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Tìm mã hàng trong danh sách..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 260 }}
          />
          <Space wrap>
            <Button
              icon={<CopyOutlined />}
              onClick={handleCopyAll}
              disabled={loading || Boolean(error) || filteredList.length === 0}
            >
              Sao chép danh sách mã
            </Button>
            <Button
              icon={<FileExcelOutlined />}
              onClick={handleExportExcel}
              disabled={
                loading ||
                Boolean(error) ||
                missingStandard.length +
                  missingLayout.length +
                  layoutIssues.length ===
                  0
              }
            >
              Xuất Excel
            </Button>
            <Button
              icon={<ReloadOutlined />}
              onClick={loadIssues}
              loading={loading}
            >
              Làm mới
            </Button>
          </Space>
        </div>

        {loading && !data ? (
          <div style={{ textAlign: "center", padding: "36px 0" }}>
            <Spin tip="Đang kiểm tra danh sách mã hàng thiếu..." />
          </div>
        ) : error ? (
          <Alert
            type="error"
            showIcon
            message="Không thể kiểm tra danh sách mã hàng thiếu"
            description={error}
            action={
              <Button size="small" type="primary" onClick={loadIssues}>
                Thử lại
              </Button>
            }
          />
        ) : (
          <>
            <Tabs
              activeKey={activeTab}
              onChange={(key) => {
                setActiveTab(key as MissingIssueTabKey);
                setCurrentPage(1);
              }}
              items={[
                {
                  key: "missing_standard",
                  label: (
                    <Space size={6}>
                      <span>Thiếu hệ số chuẩn</span>
                      <Badge
                        count={missingStandard.length}
                        showZero
                        overflowCount={999999}
                        color={missingStandard.length > 0 ? "#dc2626" : "#16a34a"}
                      />
                    </Space>
                  ),
                },
                {
                  key: "missing_layout",
                  label: (
                    <Space size={6}>
                      <span>Thiếu hệ số Layout</span>
                      <Badge
                        count={missingLayout.length}
                        showZero
                        overflowCount={999999}
                        color={missingLayout.length > 0 ? "#d97706" : "#16a34a"}
                      />
                    </Space>
                  ),
                },
                {
                  key: "layout_issues",
                  label: (
                    <Space size={6}>
                      <span>Vấn đề Layout</span>
                      <Badge
                        count={layoutIssues.length}
                        showZero
                        overflowCount={999999}
                        color={layoutIssues.length > 0 ? "#ea580c" : "#16a34a"}
                      />
                    </Space>
                  ),
                },
              ]}
            />

            {filteredList.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  keyword.trim()
                    ? "Không tìm thấy mã hàng khớp từ khóa"
                    : "Không có mã hàng thiếu trong mục này"
                }
              />
            ) : (
              <Table<ProductivityIssueItem>
                rowKey={(row, idx) =>
                  `${activeTab}-${row.item_code}-${row.layout_key11 ?? ""}-${idx}`
                }
                size="small"
                bordered
                loading={loading}
                columns={columns}
                dataSource={filteredList}
                scroll={{ x: 680 }}
                pagination={{
                  current: currentPage,
                  pageSize,
                  showSizeChanger: true,
                  pageSizeOptions: ["20", "50", "100", "200"],
                  showTotal: (t) => (
                    <span>
                      Tổng <Tag color="blue">{t}</Tag> mã hàng
                    </span>
                  ),
                  onChange: (p, ps) => {
                    setCurrentPage(ps !== pageSize ? 1 : p);
                    setPageSize(ps);
                  },
                }}
              />
            )}
          </>
        )}
      </div>
    </Modal>
  );
};
