import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  Space,
  Table,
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
  UploadOutlined,
} from "@ant-design/icons";
import { LineChart } from "lucide-react";
import dayjs, { type Dayjs } from "dayjs";
import * as XLSX from "xlsx";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import {
  productivityEntryService,
  type ProductivityEntryQueryParams,
  type SaveCalcsFilteredPayload,
} from "@/services/productivityEntryService";
import type { ProductivityEntry, Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import {
  ProductivityIssuesPanel,
  type ProductivityIssueRow,
} from "../components/ProductivityIssuesPanel";
import { ProductivityModal } from "../components/ProductivityModal";
import { ImportExcelModal } from "../components/ImportExcelModal";

const { RangePicker } = DatePicker;

function fmtInt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("vi-VN");
}

function toRoundedOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

export const ProductivityPage: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canView = hasPermission("productivity-entries.view");
  const canAdd = hasPermission("productivity-entries.create");
  const canEdit = hasPermission("productivity-entries.update");
  const canDelete = hasPermission("productivity-entries.delete");
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<ProductivityEntry>();

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(() => [
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [workshopId, setWorkshopId] = useState<string | undefined>();
  const [teamId, setTeamId] = useState<string | undefined>();
  const [orderNo, setOrderNo] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [createdByName, setCreatedByName] = useState("");

  const [entries, setEntries] = useState<ProductivityEntry[]>([]);
  const [stdMissingList, setStdMissingList] = useState<ProductivityIssueRow[]>(
    [],
  );
  const [layoutIssueList, setLayoutIssueList] = useState<ProductivityIssueRow[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [savingFiltered, setSavingFiltered] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductivityEntry | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const hasMountedRef = useRef(false);

  const workshopMap = useMemo(
    () => new Map(workshops.map((w) => [String(w.id), w])),
    [workshops],
  );
  const teamMap = useMemo(
    () => new Map(teams.map((t) => [String(t.id), t])),
    [teams],
  );

  const buildFilterParams = useCallback((): SaveCalcsFilteredPayload => {
    const params: SaveCalcsFilteredPayload = {};
    if (dateRange && dateRange[0] && dateRange[1]) {
      params.date_from = dateRange[0].format("YYYY-MM-DD");
      params.date_to = dateRange[1].format("YYYY-MM-DD");
    }
    if (workshopId !== undefined) params.workshop_id = workshopId;
    if (teamId !== undefined) params.team_id = teamId;
    if (orderNo.trim()) params.order_no = orderNo.trim();
    if (itemCode.trim()) params.item_code = itemCode.trim();
    if (createdByName.trim()) params.created_by_name = createdByName.trim();
    return params;
  }, [dateRange, workshopId, teamId, orderNo, itemCode, createdByName]);

  const loadMasterData = useCallback(async () => {
    const [wsList, teamList] = await Promise.all([
      workshopService.listAll(),
      teamService.listAll(),
    ]);
    setWorkshops(wsList);
    setTeams(teamList);
  }, []);

  const fetchEntries = useCallback(
    async (targetPage = currentPage, targetSize = pageSize) => {
      if (!canView) return;
      setLoading(true);
      try {
        const filters = buildFilterParams();
        const queryParams: ProductivityEntryQueryParams = {
          ...filters,
          page: targetPage,
          per_page: targetSize,
        };

        const [listRes, issuesRes] = await Promise.all([
          productivityEntryService.list(queryParams),
          productivityEntryService
            .getIssues(filters)
            .catch(() => ({ missing_standard: [], layout_issues: [] })),
        ]);

        const payload = listRes.data;
        if (Array.isArray(payload)) {
          setEntries(payload);
          setTotal(payload.length);
          setCurrentPage(targetPage);
        } else {
          const list = Array.isArray(payload?.data) ? payload.data : [];
          const totalVal = Number(
            payload?.total ?? payload?.meta?.total ?? list.length,
          );
          const currentVal = Number(
            payload?.current_page ?? payload?.meta?.current_page ?? targetPage,
          );
          const lastVal = Number(
            payload?.last_page ??
              payload?.meta?.last_page ??
              Math.max(1, Math.ceil(totalVal / Math.max(1, targetSize))),
          );

          if (list.length === 0 && totalVal > 0 && currentVal > lastVal) {
            await fetchEntries(lastVal, targetSize);
            return;
          }

          setEntries(list);
          setTotal(totalVal);
          setCurrentPage(currentVal);
        }

        setStdMissingList(issuesRes.missing_standard);
        setLayoutIssueList(issuesRes.layout_issues);
      } catch (err) {
        showToast.error({
          message: "Không thể tải dữ liệu năng suất",
          description: extractQlsxMutationError(err),
        });
      } finally {
        setLoading(false);
      }
    },
    [canView, currentPage, pageSize, buildFilterParams],
  );

  useEffect(() => {
    if (!canView) return;
    loadMasterData()
      .then(() => fetchEntries(1, pageSize))
      .catch((err) => {
        showToast.error({
          message: "Không thể tải dữ liệu danh mục",
          description: extractQlsxMutationError(err),
        });
      })
      .finally(() => {
        hasMountedRef.current = true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView]);

  useEffect(() => {
    if (!canView || !hasMountedRef.current) return;
    const timer = window.setTimeout(() => {
      fetchEntries(1, pageSize);
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, dateRange, workshopId, teamId, orderNo, itemCode, createdByName]);

  const filteredTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
  }, [teams, workshopId]);

  const handleSaveOneCalcs = async (row: ProductivityEntry) => {
    try {
      await productivityEntryService.saveCalcs(row.id);
      showToast.success({ message: "Đã tính & lưu dòng dữ liệu" });
      await fetchEntries(currentPage, pageSize);
    } catch (err) {
      showToast.error({
        message: "Lưu tính toán thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const saveAllEnabled = Boolean(dateRange && dateRange[0] && dateRange[1]);

  const handleSaveAllCalcs = async () => {
    if (!saveAllEnabled || total === 0) return;
    setSavingFiltered(true);
    try {
      const { data } = await productivityEntryService.saveCalcsFiltered(
        buildFilterParams(),
      );
      const updated = data?.updated ?? 0;
      const missingStd = data?.missing_standard_count ?? 0;
      const missingLayout = data?.missing_layout_count ?? 0;
      const extraNote =
        missingStd > 0 || missingLayout > 0
          ? ` (Thiếu HS chuẩn: ${missingStd}, thiếu HS layout: ${missingLayout})`
          : "";
      showToast.success({
        message: `Đã tính & lưu ${updated} dòng theo bộ lọc${extraNote}`,
      });
      await fetchEntries(currentPage, pageSize);
    } catch (err) {
      showToast.error({
        message: "Lưu hàng loạt thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSavingFiltered(false);
    }
  };

  const handleModalSubmit = async (payload: {
    production_date: string;
    workshop_id: string;
    team_id: string;
    order_no: string;
    item_code: string;
    qty_actual: number;
  }) => {
    setSubmitting(true);
    try {
      if (editing) {
        await productivityEntryService.update(editing.id, payload);
        showToast.success({ message: "Cập nhật năng suất thành công" });
      } else {
        await productivityEntryService.create(payload);
        showToast.success({ message: "Thêm dữ liệu năng suất thành công" });
      }
      setModalOpen(false);
      await fetchEntries(editing ? currentPage : 1, pageSize);
    } catch (err) {
      showToast.error({
        message: "Lưu dữ liệu thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await productivityEntryService.remove(id);
      showToast.success({ message: "Đã xoá bản ghi năng suất" });
      await fetchEntries(currentPage, pageSize);
    } catch (err) {
      showToast.error({
        message: "Xoá bản ghi thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleExportExcel = () => {
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      showToast.warning("Vui lòng chọn khoảng ngày trước khi xuất Excel.");
      return;
    }

    const fromYmd = dateRange[0].format("YYYYMMDD");
    const toYmd = dateRange[1].format("YYYYMMDD");
    const wSuffix = workshopId !== undefined ? `-W${workshopId}` : "";
    const tSuffix = teamId !== undefined ? `-T${teamId}` : "";
    const baseName = `Nang_suat_${fromYmd}_to_${toYmd}${wSuffix}${tSuffix}`;

    const exportRows = entries.map((r) => {
      const wsName =
        r.workshop?.name || workshopMap.get(String(r.workshop_id))?.name || "";
      const tmName = r.team?.name || teamMap.get(String(r.team_id))?.name || "";
      return {
        ID: r.id,
        Ngày: r.production_date
          ? dayjs(r.production_date).format("YYYY-MM-DD")
          : "",
        Xưởng: wsName,
        Tổ: tmName,
        "Đơn hàng": r.order_no || "",
        "Mã hàng": r.item_code || "",
        "SL thực tế": Number(r.qty_actual ?? 0),
        "SL quy đổi bộ → cái": toRoundedOrNull(r.qty_actual_converted),
        "SL theo SP chuẩn": toRoundedOrNull(r.qty_standard_product),
        "SL theo SP Layout (hiển thị)": toRoundedOrNull(r.qty_layout_output),
        "Người tạo": r.created_by_name || "",
        "Ngày tạo": r.created_at
          ? dayjs(r.created_at).format("YYYY-MM-DD HH:mm:ss")
          : "",
      };
    });

    try {
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Nang_suat");
      XLSX.writeFile(wb, `${baseName}.xlsx`);
    } catch {
      const headers = Object.keys(exportRows[0] || {});
      const csvLines = [
        headers.join(","),
        ...exportRows.map((row) =>
          headers
            .map((h) =>
              `"${String((row as Record<string, unknown>)[h] ?? "").replace(/"/g, '""')}"`,
            )
            .join(","),
        ),
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseName}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const columns: ColumnsType<ProductivityEntry> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Ngày",
      dataIndex: "production_date",
      width: 110,
      align: "center",
      render: (v: string) => (v ? dayjs(v).format("DD/MM/YYYY") : "—"),
    },
    {
      title: "Xưởng",
      key: "workshop",
      width: 140,
      render: (_, r) =>
        r.workshop?.name || workshopMap.get(String(r.workshop_id))?.name || "—",
    },
    {
      title: "Tổ",
      key: "team",
      width: 150,
      render: (_, r) =>
        r.team?.name || teamMap.get(String(r.team_id))?.name || "—",
    },
    { title: "Đơn hàng", dataIndex: "order_no", width: 130, align: "center" },
    { title: "Mã hàng", dataIndex: "item_code", width: 170 },
    {
      title: "SL thực tế",
      dataIndex: "qty_actual",
      width: 110,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL quy đổi bộ → cái",
      dataIndex: "qty_actual_converted",
      width: 150,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL theo SP chuẩn",
      dataIndex: "qty_standard_product",
      width: 140,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL theo SP Layout",
      dataIndex: "qty_layout_output",
      width: 140,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "Người tạo",
      dataIndex: "created_by_name",
      width: 140,
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Ngày tạo",
      dataIndex: "created_at",
      width: 145,
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "—",
    },
  ];

  if (!canView) {
    return (
      <div className="vg-page-shell">
        <PageHeader
          title="Dữ liệu năng suất"
          subtitle="Theo dõi sản lượng thực tế, quy đổi sản phẩm chuẩn và layout theo tổ sản xuất"
          icon={<LineChart size={20} />}
        />
        <Card className="vg-card">
          <Alert
            type="warning"
            showIcon
            message="Bạn không có quyền xem dữ liệu năng suất (PRODUCTIVITY-ENTRIES.VIEW)."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Dữ liệu năng suất"
        subtitle="Theo dõi sản lượng thực tế, quy đổi sản phẩm chuẩn và layout theo tổ sản xuất"
        icon={<LineChart size={20} />}
        actions={
          <Space wrap>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportExcel}
              disabled={!saveAllEnabled || entries.length === 0}
            >
              Xuất Excel
            </Button>
            {canEdit && (
              <Button
                icon={<CalculatorOutlined />}
                onClick={handleSaveAllCalcs}
                disabled={!saveAllEnabled || total === 0 || savingFiltered}
                loading={savingFiltered}
              >
                Lưu tính toán hàng loạt
              </Button>
            )}
            {canAdd && (
              <>
                <Button
                  icon={<UploadOutlined />}
                  onClick={() => setImportOpen(true)}
                >
                  Import Excel
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditing(null);
                    setModalOpen(true);
                  }}
                >
                  Thêm mới
                </Button>
              </>
            )}
          </Space>
        }
      />

      <Card className="vg-card" size="small">
        <div className="vg-filter-bar">
          <div className="vg-filter-field">
            <span className="vg-filter-label">Khoảng ngày</span>
            <RangePicker
              format="DD/MM/YYYY"
              value={dateRange}
              onChange={(vals) =>
                setDateRange(
                  vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null,
                )
              }
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Xưởng</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tất cả xưởng"
              value={workshopId}
              onChange={(wid) => {
                setWorkshopId(wid);
                if (wid !== undefined && teamId !== undefined) {
                  const t = teams.find((x) => String(x.id) === String(teamId));
                  if (t && String(t.workshop_id) !== String(wid)) {
                    setTeamId(undefined);
                  }
                }
              }}
              options={workshops.map((w) => ({
                label: `${w.name} (${w.code})`,
                value: w.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Tổ</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tất cả tổ"
              value={teamId}
              onChange={(tid) => {
                setTeamId(tid);
                if (tid !== undefined) {
                  const t = teams.find((x) => String(x.id) === String(tid));
                  if (t?.workshop_id) setWorkshopId(t.workshop_id);
                }
              }}
              options={filteredTeams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Đơn hàng</span>
            <Input
              allowClear
              placeholder="Tìm đơn hàng"
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Mã hàng</span>
            <Input
              allowClear
              placeholder="Tìm mã hàng"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              style={{ width: 160 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Người tạo</span>
            <Input
              allowClear
              placeholder="Tìm người tạo"
              value={createdByName}
              onChange={(e) => setCreatedByName(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => fetchEntries(currentPage, pageSize)}
            loading={loading}
          >
            Tải lại
          </Button>
        </div>
      </Card>

      <ProductivityIssuesPanel
        stdMissingList={stdMissingList}
        layoutIssueList={layoutIssueList}
      />

      <Card className="vg-card" styles={{ body: { padding: 12 } }}>
        <Table<ProductivityEntry>
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={entries}
          onRow={getRowProps}
          scroll={{ x: 1650 }}
          pagination={{
            current: currentPage,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ["20", "50", "100", "200", "500"],
            showTotal: (t) => `Tổng ${t} bản ghi`,
            onChange: (p, ps) => {
              const resolvedPage = ps !== pageSize ? 1 : p;
              setPageSize(ps);
              fetchEntries(resolvedPage, ps);
            },
          }}
        />
      </Card>

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={(record) => [
          ...(canEdit
            ? [
                {
                  key: "compute",
                  label: "Tính & Lưu tính toán",
                  icon: <CalculatorOutlined style={{ color: "#2563eb" }} />,
                  onClick: () => handleSaveOneCalcs(record),
                },
                {
                  key: "edit",
                  label: "Chỉnh sửa",
                  icon: <EditOutlined style={{ color: "#0e6481" }} />,
                  onClick: () => {
                    setEditing(record);
                    setModalOpen(true);
                  },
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
                  confirm: { title: "Xoá dòng năng suất này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
      />

      <ProductivityModal
        open={modalOpen}
        editing={editing}
        workshops={workshops}
        teams={teams}
        submitting={submitting}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />

      <ImportExcelModal
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        onSuccess={() => {
          setImportOpen(false);
          fetchEntries(1, pageSize);
        }}
      />
    </div>
  );
};

export default ProductivityPage;
