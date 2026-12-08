import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  Table,
  Typography,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  DownloadOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { BarChart3 } from "lucide-react";
import type { Dayjs } from "dayjs";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import {
  productivityReportService,
  type ProductivityReportQueryParams,
} from "@/services/productivityReportService";
import type { Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import {
  extractBlobAxiosErrorMessage,
  extractQlsxMutationError,
} from "@/utils/errors";
import { triggerBlobDownload } from "@/utils/fileDownload";
import { validateDateRangeLimit } from "@/utils/requestLimits";
import { PageHeader } from "@/components/common/PageHeader";
import type {
  ProductivityReportRow,
  TeamDailySummaryRow,
  TeamLayoutSummaryRow,
  TeamTotalsRow,
} from "../utils/reportAggregators";
import { TeamTotalsTable } from "../components/TeamTotalsTable";
import { TeamKpiComboDonutCard } from "../components/TeamKpiComboDonutCard";

const { RangePicker } = DatePicker;
const { Text } = Typography;

function formatInt(num: unknown): string {
  const n = Number(num);
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("vi-VN");
}

export const ProductivityReportPage: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canView = hasPermission("productivity-reports.view");
  const canExport = hasPermission("productivity-reports.export_excel");
  const canViewWorkshops = hasPermission("workshops.view");
  const canViewTeams = hasPermission("teams.view");

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [workshopId, setWorkshopId] = useState<string | undefined>();
  const [teamId, setTeamId] = useState<string | undefined>();
  const [searchItem, setSearchItem] = useState("");

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [detailRows, setDetailRows] = useState<ProductivityReportRow[]>([]);
  const [teamTotalsRows, setTeamTotalsRows] = useState<TeamTotalsRow[]>([]);
  const [teamDailyRows, setTeamDailyRows] = useState<TeamDailySummaryRow[]>([]);
  const [teamLayoutRows, setTeamLayoutRows] = useState<TeamLayoutSummaryRow[]>(
    [],
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (!canView) return;
    Promise.allSettled([
      canViewWorkshops ? workshopService.listAll() : Promise.resolve([]),
      canViewTeams ? teamService.listAll() : Promise.resolve([]),
    ]).then(([wsRes, tmRes]) => {
      if (wsRes.status === "fulfilled") setWorkshops(wsRes.value);
      if (tmRes.status === "fulfilled") setTeams(tmRes.value);
    });
  }, [canView, canViewWorkshops, canViewTeams]);

  const filteredTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
  }, [teams, workshopId]);

  const buildReport = useCallback(async () => {
    if (!canView) return;
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      showToast.warning("Vui lòng chọn khoảng ngày cần xem báo cáo.");
      return;
    }

    let [dFrom, dTo] = dateRange;
    if (dFrom.isAfter(dTo)) {
      [dFrom, dTo] = [dTo, dFrom];
      setDateRange([dFrom, dTo]);
    }
    const rangeErr = validateDateRangeLimit(dFrom, dTo);
    if (rangeErr) {
      showToast.warning(rangeErr);
      return;
    }

    setLoading(true);
    try {
      const params: ProductivityReportQueryParams = {
        date_from: dFrom.format("YYYY-MM-DD"),
        date_to: dTo.format("YYYY-MM-DD"),
      };
      if (workshopId !== undefined) params.workshop_id = workshopId;
      if (teamId !== undefined) params.team_id = teamId;
      if (searchItem.trim()) params.item_code = searchItem.trim();

      const res = await productivityReportService.getReport(params);
      setDetailRows(res.detail_rows);
      setTeamTotalsRows(res.team_totals);
      setTeamDailyRows(res.team_daily_rows);
      setTeamLayoutRows(res.team_layout_rows);
      setCurrentPage(1);
    } catch (err) {
      showToast.error({
        message: "Không thể tải báo cáo năng suất",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, [canView, dateRange, workshopId, teamId, searchItem]);

  const handleExportExcel = useCallback(async () => {
    if (!canView || !canExport || exporting) return;
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      showToast.warning("Vui lòng chọn khoảng ngày cần xuất báo cáo.");
      return;
    }

    let [dFrom, dTo] = dateRange;
    if (dFrom.isAfter(dTo)) {
      [dFrom, dTo] = [dTo, dFrom];
      setDateRange([dFrom, dTo]);
    }
    const rangeErr = validateDateRangeLimit(dFrom, dTo);
    if (rangeErr) {
      showToast.warning(rangeErr);
      return;
    }

    setExporting(true);
    try {
      const params: ProductivityReportQueryParams = {
        date_from: dFrom.format("YYYY-MM-DD"),
        date_to: dTo.format("YYYY-MM-DD"),
      };
      if (workshopId !== undefined) params.workshop_id = workshopId;
      if (teamId !== undefined) params.team_id = teamId;
      if (searchItem.trim()) params.item_code = searchItem.trim();

      const { blob, filename } =
        await productivityReportService.exportExcel(params);
      triggerBlobDownload(blob, filename);
      showToast.success("Xuất file Excel thành công.");
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const description = await extractBlobAxiosErrorMessage(
        err,
        status === 403
          ? "Tài khoản cần quyền productivity-reports.export_excel."
          : undefined,
      );
      showToast.error({
        message:
          status === 403
            ? "Bạn không có quyền xuất báo cáo năng suất"
            : "Xuất Excel báo cáo năng suất thất bại",
        description,
      });
    } finally {
      setExporting(false);
    }
  }, [canView, canExport, exporting, dateRange, workshopId, teamId, searchItem]);

  const columns: ColumnsType<ProductivityReportRow> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Xưởng", dataIndex: "workshop_name", width: 150 },
    { title: "Tổ", dataIndex: "team_name", width: 160 },
    { title: "Mã hàng", dataIndex: "item_code", width: 180 },
    {
      title: "SL thực tế (bộ)",
      dataIndex: "total_qty_actual",
      width: 140,
      align: "right",
      render: (v: number) => (
        <span className="tabular-nums">{formatInt(v)}</span>
      ),
    },
    {
      title: "SLSP theo năng suất",
      dataIndex: "slsp_nang_suat",
      width: 210,
      align: "right",
      render: (v: number | null, r) =>
        v != null ? (
          <span className="tabular-nums">{formatInt(v)}</span>
        ) : (
          <Text type="danger" style={{ fontSize: 12 }}>
            {r.slsp_nang_suat_note || "—"}
          </Text>
        ),
    },
    {
      title: "SLSP theo layout",
      dataIndex: "slsp_layout",
      width: 210,
      align: "right",
      render: (v: number | null, r) =>
        v != null ? (
          <span className="tabular-nums">{formatInt(v)}</span>
        ) : (
          <Text type="danger" style={{ fontSize: 12 }}>
            {r.slsp_layout_note || "—"}
          </Text>
        ),
    },
  ];

  if (!canView) {
    return (
      <div className="vg-page-shell">
        <PageHeader
          title="Báo cáo năng suất"
          subtitle="Tổng hợp sản lượng theo mã hàng, theo tổ và so sánh KPI năng suất / layout"
          icon={<BarChart3 size={20} />}
        />
        <Card className="vg-card">
          <Alert
            type="warning"
            showIcon
            message="Bạn không có quyền xem báo cáo năng suất (PRODUCTIVITY-REPORTS.VIEW)."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Báo cáo năng suất"
        subtitle="Tổng hợp sản lượng theo mã hàng, theo tổ và so sánh KPI năng suất / layout"
        icon={<BarChart3 size={20} />}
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
                setCurrentPage(1);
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
                setCurrentPage(1);
              }}
              options={filteredTeams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Mã hàng</span>
            <Input
              allowClear
              maxLength={100}
              placeholder="Tìm mã hàng..."
              value={searchItem}
              onChange={(e) => {
                setSearchItem(e.target.value);
                setCurrentPage(1);
              }}
              style={{ width: 180 }}
            />
          </div>
          <Button
            type="primary"
            icon={<SearchOutlined />}
            loading={loading}
            onClick={buildReport}
          >
            Xem
          </Button>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={buildReport}
          >
            Tải lại
          </Button>
          {canExport && (
            <Button
              icon={<DownloadOutlined />}
              loading={exporting}
              disabled={exporting}
              onClick={handleExportExcel}
            >
              Xuất Excel
            </Button>
          )}
        </div>
      </Card>

      <Card
        title="Chi tiết sản lượng theo Xưởng / Tổ / Mã hàng"
        size="small"
        className="vg-card"
      >
        <Table<ProductivityReportRow>
          rowKey="key"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={detailRows}
          scroll={{ x: 1050 }}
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
      </Card>

      <TeamTotalsTable rows={teamTotalsRows} loading={loading} />

      <TeamKpiComboDonutCard
        title="So sánh Tổng SLSP Năng suất với KPI chuẩn/ngày"
        totalSeriesLabel="Tổng SLSP"
        kpiSeriesLabel="KPI chuẩn (khoảng)"
        collapseAllZeroToPlaceholder={true}
        rows={teamDailyRows.map((r) => ({
          key: r.key,
          workshop_id: r.workshop_id,
          workshop_name: r.workshop_name,
          team_id: r.team_id,
          team_name: r.team_name,
          team_label: r.team_label,
          total: r.tong_slsp_nang_suat,
          kpi: r.ns_chuan_ngay,
          kpi_period: r.ns_chuan_khoang,
          ratio_pct: r.ratio_pct ?? null,
        }))}
      />

      <TeamKpiComboDonutCard
        title="So sánh Tổng SLSP Layout với KPI Layout"
        totalSeriesLabel="Tổng SLSP layout"
        kpiSeriesLabel="KPI layout (khoảng)"
        collapseAllZeroToPlaceholder={false}
        rows={teamLayoutRows.map((r) => ({
          key: r.key,
          workshop_id: r.workshop_id,
          workshop_name: r.workshop_name,
          team_id: r.team_id,
          team_name: r.team_name,
          team_label: r.team_label,
          total: r.tong_slsp_layout,
          kpi: r.ns_chuan_layout,
          kpi_period: r.ns_chuan_khoang,
          ratio_pct: r.ratio_pct ?? null,
        }))}
      />
    </div>
  );
};

export default ProductivityReportPage;
