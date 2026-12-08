import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Grid,
  Select,
  Space,
  Spin,
} from "antd";
import { showToast } from "@/utils/toast";
import { DownloadOutlined, SearchOutlined } from "@ant-design/icons";
import { PieChart as PieChartIcon } from "lucide-react";
import dayjs, { type Dayjs } from "dayjs";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { stageService } from "@/services/stageService";
import { errorCodeService } from "@/services/errorCodeService";
import {
  errorReportService,
  type ItemErrorRateItem,
  type StageErrorRate,
  type TeamCancelledOrderItem,
  type TeamErrorCodeBarData,
  type TeamErrorRateItem,
} from "@/services/errorReportService";
import type { ErrorCode, Stage, Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import {
  extractAxiosErrorMessage,
  extractBlobAxiosErrorMessage,
} from "@/utils/errors";
import { triggerBlobDownload } from "@/utils/fileDownload";
import { validateDateRangeLimit } from "@/utils/requestLimits";
import { PageHeader } from "@/components/common/PageHeader";
import { StageErrorRatePie } from "../components/StageErrorRatePie";
import { TeamErrorCodeBar } from "../components/TeamErrorCodeBar";
import { TeamErrorRatePie } from "../components/TeamErrorRatePie";
import { TeamCancelledOrdersBar } from "../components/TeamCancelledOrdersBar";
import { ItemErrorRateTable } from "../components/ItemErrorRateTable";

const { useBreakpoint } = Grid;

const CHART_OPTIONS = [
  { label: "Tỷ lệ lỗi theo công đoạn", value: "pie" },
  { label: "Top tổ lỗi theo dạng lỗi", value: "bar" },
  { label: "Tỷ lệ lỗi theo tổ", value: "rate" },
  { label: "Tỷ lệ hàng hủy theo tổ", value: "cancel" },
  { label: "Chi tiết theo mã hàng", value: "item" },
];

function formatErrorReportError(err: unknown): {
  message: string;
  description: string;
} {
  const status = (err as { response?: { status?: number } })?.response?.status;
  if (status === 403) {
    return {
      message: "Bạn không có quyền xem báo cáo thống kê lỗi",
      description:
        "Tài khoản cần đồng thời quyền data-errors.view và productivity-entries.view.",
    };
  }
  return {
    message: "Không thể tải báo cáo thống kê lỗi",
    description: extractAxiosErrorMessage(err),
  };
}

export const LayoutErrorReportPage: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canView =
    hasPermission("data-errors.view") &&
    hasPermission("productivity-entries.view");
  const canExport =
    hasPermission("data-errors.export_excel") ||
    hasPermission("error-reports.export_excel");
  const canViewWorkshops = hasPermission("workshops.view");
  const canViewTeams = hasPermission("teams.view");
  const canViewStages = hasPermission("stages.view");
  const canViewErrorCodes = hasPermission("error-codes.view");

  const screens = useBreakpoint();
  const isMobile = screens.md === false;

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);

  const [workshopId, setWorkshopId] = useState<string | undefined>();
  const [dateFrom, setDateFrom] = useState<Dayjs | null>(() =>
    dayjs().startOf("month"),
  );
  const [dateTo, setDateTo] = useState<Dayjs | null>(() =>
    dayjs().endOf("month"),
  );
  const [selectedCharts, setSelectedCharts] = useState<string[]>([
    "pie",
    "bar",
    "rate",
    "cancel",
    "item",
  ]);

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  const [stageReport, setStageReport] = useState<StageErrorRate | null>(null);
  const [teamErrorCodeBar, setTeamErrorCodeBar] =
    useState<TeamErrorCodeBarData | null>(null);
  const [teamErrorRate, setTeamErrorRate] = useState<TeamErrorRateItem[]>([]);
  const [teamCancelledOrders, setTeamCancelledOrders] = useState<
    TeamCancelledOrderItem[]
  >([]);
  const [itemRows, setItemRows] = useState<ItemErrorRateItem[]>([]);

  // Secondary filters for StageErrorRatePie
  const [stageTeamId, setStageTeamId] = useState<string | undefined>();
  const [stageStageIds, setStageStageIds] = useState<string[]>([]);
  const [stageLoading, setStageLoading] = useState(false);

  // Secondary filters for ItemErrorRateTable
  const [itemSearch, setItemSearch] = useState("");
  const [itemTeamId, setItemTeamId] = useState<string | undefined>();
  const [itemStageIds, setItemStageIds] = useState<string[]>([]);
  const [itemErrorCode, setItemErrorCode] = useState<string | undefined>();
  const [itemOnlyHasError, setItemOnlyHasError] = useState(false);
  const [itemLoading, setItemLoading] = useState(false);

  const activeQueryRef = useRef<{
    workshop_id: string;
    date_from: string;
    date_to: string;
  } | null>(null);
  const itemSearchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!canView) return;
    Promise.allSettled([
      canViewWorkshops ? workshopService.listAll() : Promise.resolve([]),
      canViewTeams ? teamService.listAll() : Promise.resolve([]),
      canViewStages ? stageService.listAll() : Promise.resolve([]),
      canViewErrorCodes ? errorCodeService.listAll() : Promise.resolve([]),
    ]).then(([wsRes, tmRes, stRes, ecRes]) => {
      if (wsRes.status === "fulfilled") setWorkshops(wsRes.value);
      if (tmRes.status === "fulfilled") setTeams(tmRes.value);
      if (stRes.status === "fulfilled") setStages(stRes.value);
      if (ecRes.status === "fulfilled") setErrorCodes(ecRes.value);
    });
  }, [
    canView,
    canViewWorkshops,
    canViewTeams,
    canViewStages,
    canViewErrorCodes,
  ]);

  useEffect(() => {
    return () => {
      if (itemSearchTimerRef.current !== null) {
        window.clearTimeout(itemSearchTimerRef.current);
      }
    };
  }, []);

  const scopedTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
  }, [teams, workshopId]);

  const runReport = useCallback(async () => {
    if (!canView) return;
    if (!workshopId) {
      showToast.warning("Vui lòng chọn Xưởng.");
      return;
    }
    if (!dateFrom || !dateTo) {
      showToast.warning("Vui lòng chọn Từ ngày và Đến ngày.");
      return;
    }
    const rangeErr = validateDateRangeLimit(dateFrom, dateTo);
    if (rangeErr) {
      showToast.warning(rangeErr);
      return;
    }
    if (selectedCharts.length === 0) {
      showToast.warning("Vui lòng chọn ít nhất một biểu đồ hiển thị.");
      return;
    }

    const df = dateFrom.format("YYYY-MM-DD");
    const dt = dateTo.format("YYYY-MM-DD");

    setLoading(true);
    try {
      const res = await errorReportService.getReport({
        workshop_id: workshopId,
        date_from: df,
        date_to: dt,
        top_n: isMobile ? 8 : 10,
        max_types: isMobile ? 4 : 6,
      });

      activeQueryRef.current = {
        workshop_id: workshopId,
        date_from: df,
        date_to: dt,
      };
      setStageTeamId(undefined);
      setStageStageIds([]);
      setItemSearch("");
      setItemTeamId(undefined);
      setItemStageIds([]);
      setItemErrorCode(undefined);
      setItemOnlyHasError(false);

      setStageReport(res.stage_error_rate);
      setTeamErrorCodeBar(res.team_error_code_bar);
      setTeamErrorRate(res.team_error_rate);
      setTeamCancelledOrders(res.team_cancelled_orders);
      setItemRows(res.item_error_rates);
      setHasLoaded(true);
    } catch (err) {
      showToast.error(formatErrorReportError(err));
    } finally {
      setLoading(false);
    }
  }, [canView, workshopId, dateFrom, dateTo, selectedCharts, isMobile]);

  const handleExportExcel = useCallback(async () => {
    if (!canView || !canExport || exporting) return;
    if (!workshopId) {
      showToast.warning("Vui lòng chọn Xưởng.");
      return;
    }
    if (!dateFrom || !dateTo) {
      showToast.warning("Vui lòng chọn Từ ngày và Đến ngày.");
      return;
    }
    const rangeErr = validateDateRangeLimit(dateFrom, dateTo);
    if (rangeErr) {
      showToast.warning(rangeErr);
      return;
    }

    setExporting(true);
    try {
      const mergedStageIds =
        itemStageIds.length > 0
          ? itemStageIds
          : stageStageIds.length > 0
            ? stageStageIds
            : undefined;

      const { blob, filename } = await errorReportService.exportExcel({
        workshop_id: workshopId,
        date_from: dateFrom.format("YYYY-MM-DD"),
        date_to: dateTo.format("YYYY-MM-DD"),
        top_n: isMobile ? 8 : 10,
        max_types: isMobile ? 4 : 6,
        team_id: itemTeamId ?? stageTeamId,
        stage_ids: mergedStageIds,
        error_code: itemErrorCode,
        item_code: itemSearch.trim() || undefined,
        only_has_error: itemOnlyHasError || undefined,
      });
      triggerBlobDownload(blob, filename);
      showToast.success("Xuất file Excel thành công.");
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const description = await extractBlobAxiosErrorMessage(
        err,
        status === 403
          ? "Tài khoản cần quyền xuất Excel (data-errors.export_excel hoặc error-reports.export_excel) cùng quyền xem báo cáo."
          : undefined,
      );
      showToast.error({
        message:
          status === 403
            ? "Bạn không có quyền xuất báo cáo thống kê lỗi"
            : "Xuất Excel báo cáo thống kê lỗi thất bại",
        description,
      });
    } finally {
      setExporting(false);
    }
  }, [
    canView,
    canExport,
    exporting,
    workshopId,
    dateFrom,
    dateTo,
    isMobile,
    itemTeamId,
    stageTeamId,
    itemStageIds,
    stageStageIds,
    itemErrorCode,
    itemSearch,
    itemOnlyHasError,
  ]);

  const fetchStageFiltered = useCallback(
    async (nextTeamId: string | undefined, nextStageIds: string[]) => {
      const base = activeQueryRef.current;
      if (!base) return;
      setStageLoading(true);
      try {
        const res = await errorReportService.getReport({
          ...base,
          team_id: nextTeamId,
          stage_ids: nextStageIds,
        });
        setStageReport(res.stage_error_rate);
      } catch (err) {
        showToast.error(formatErrorReportError(err));
      } finally {
        setStageLoading(false);
      }
    },
    [],
  );

  const fetchItemFiltered = useCallback(
    async (filters: {
      qSearch: string;
      teamId?: string;
      stageIds: string[];
      errorCode?: string;
      onlyHasError: boolean;
    }) => {
      const base = activeQueryRef.current;
      if (!base) return;
      setItemLoading(true);
      try {
        const res = await errorReportService.getReport({
          ...base,
          team_id: filters.teamId,
          stage_ids: filters.stageIds,
          error_code: filters.errorCode,
          item_code: filters.qSearch.trim() || undefined,
          only_has_error: filters.onlyHasError,
        });
        setItemRows(res.item_error_rates);
      } catch (err) {
        showToast.error(formatErrorReportError(err));
      } finally {
        setItemLoading(false);
      }
    },
    [],
  );

  if (!canView) {
    return (
      <div className="vg-page-shell">
        <PageHeader
          title="Báo cáo thống kê lỗi (Layout)"
          subtitle="Phân tích tỷ lệ lỗi theo công đoạn, dạng lỗi, tổ, hàng hủy và chi tiết theo mã hàng"
          icon={<PieChartIcon size={20} />}
        />
        <Card className="vg-card">
          <Alert
            type="warning"
            showIcon
            message="Bạn không có quyền xem báo cáo thống kê lỗi (cần đồng thời DATA-ERRORS.VIEW và PRODUCTIVITY-ENTRIES.VIEW)."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Báo cáo thống kê lỗi (Layout)"
        subtitle="Phân tích tỷ lệ lỗi theo công đoạn, dạng lỗi, tổ, hàng hủy và chi tiết theo mã hàng"
        icon={<PieChartIcon size={20} />}
      />

      <Card className="vg-card" size="small">
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <div className="vg-filter-bar">
            <div className="vg-filter-field">
              <span className="vg-filter-label">Xưởng *</span>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn xưởng"
                value={workshopId}
                onChange={(v) => setWorkshopId(v)}
                options={workshops.map((w) => ({
                  label: `${w.name} (${w.code})`,
                  value: w.id,
                }))}
                style={{ width: 220 }}
              />
            </div>
            <div className="vg-filter-field">
              <span className="vg-filter-label">Từ ngày *</span>
              <DatePicker
                format="DD/MM/YYYY"
                value={dateFrom}
                onChange={(v) => setDateFrom(v)}
              />
            </div>
            <div className="vg-filter-field">
              <span className="vg-filter-label">Đến ngày *</span>
              <DatePicker
                format="DD/MM/YYYY"
                value={dateTo}
                onChange={(v) => setDateTo(v)}
              />
            </div>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              loading={loading}
              onClick={runReport}
            >
              Xem báo cáo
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

          <Checkbox.Group
            options={CHART_OPTIONS}
            value={selectedCharts}
            onChange={(vals) => setSelectedCharts(vals as string[])}
          />
        </Space>
      </Card>

      <Spin spinning={loading}>
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          {selectedCharts.includes("pie") && (
            <StageErrorRatePie
              data={stageReport}
              loading={stageLoading}
              stages={stages}
              teams={scopedTeams}
              teamId={stageTeamId}
              stageIds={stageStageIds}
              onTeamChange={(v) => {
                setStageTeamId(v);
                if (hasLoaded) void fetchStageFiltered(v, stageStageIds);
              }}
              onStageIdsChange={(v) => {
                setStageStageIds(v);
                if (hasLoaded) void fetchStageFiltered(stageTeamId, v);
              }}
            />
          )}
          {selectedCharts.includes("bar") && (
            <TeamErrorCodeBar data={teamErrorCodeBar} />
          )}
          {selectedCharts.includes("rate") && (
            <TeamErrorRatePie data={teamErrorRate} />
          )}
          {selectedCharts.includes("cancel") && (
            <TeamCancelledOrdersBar data={teamCancelledOrders} />
          )}
          {selectedCharts.includes("item") && (
            <ItemErrorRateTable
              rows={itemRows}
              loading={itemLoading}
              stages={stages}
              teams={scopedTeams}
              errorCodes={errorCodes}
              qSearch={itemSearch}
              teamId={itemTeamId}
              stageIds={itemStageIds}
              errorCodeFilter={itemErrorCode}
              onlyHasError={itemOnlyHasError}
              onSearchChange={(val) => {
                setItemSearch(val);
                if (!hasLoaded) return;
                if (itemSearchTimerRef.current !== null) {
                  window.clearTimeout(itemSearchTimerRef.current);
                }
                itemSearchTimerRef.current = window.setTimeout(() => {
                  void fetchItemFiltered({
                    qSearch: val,
                    teamId: itemTeamId,
                    stageIds: itemStageIds,
                    errorCode: itemErrorCode,
                    onlyHasError: itemOnlyHasError,
                  });
                }, 350);
              }}
              onTeamChange={(v) => {
                setItemTeamId(v);
                if (hasLoaded) {
                  void fetchItemFiltered({
                    qSearch: itemSearch,
                    teamId: v,
                    stageIds: itemStageIds,
                    errorCode: itemErrorCode,
                    onlyHasError: itemOnlyHasError,
                  });
                }
              }}
              onStageIdsChange={(v) => {
                setItemStageIds(v);
                if (hasLoaded) {
                  void fetchItemFiltered({
                    qSearch: itemSearch,
                    teamId: itemTeamId,
                    stageIds: v,
                    errorCode: itemErrorCode,
                    onlyHasError: itemOnlyHasError,
                  });
                }
              }}
              onErrorCodeChange={(v) => {
                setItemErrorCode(v);
                if (hasLoaded) {
                  void fetchItemFiltered({
                    qSearch: itemSearch,
                    teamId: itemTeamId,
                    stageIds: itemStageIds,
                    errorCode: v,
                    onlyHasError: itemOnlyHasError,
                  });
                }
              }}
              onOnlyHasErrorChange={(checked) => {
                setItemOnlyHasError(checked);
                if (hasLoaded) {
                  void fetchItemFiltered({
                    qSearch: itemSearch,
                    teamId: itemTeamId,
                    stageIds: itemStageIds,
                    errorCode: itemErrorCode,
                    onlyHasError: checked,
                  });
                }
              }}
            />
          )}
        </Space>
      </Spin>
    </div>
  );
};

export default LayoutErrorReportPage;
