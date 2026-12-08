import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Row,
  Select,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Database,
  Factory,
  Layers,
  LineChart,
  PieChart as PieChartIcon,
  RefreshCw,
  Settings,
} from "lucide-react";
import dayjs, { type Dayjs } from "dayjs";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { validateDateRangeLimit } from "@/utils/requestLimits";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { stageService } from "@/services/stageService";
import { standardCoefficientService } from "@/services/standardCoefficientService";
import { layoutCoefficientService } from "@/services/layoutCoefficientService";
import { productivityEntryService } from "@/services/productivityEntryService";
import { dataErrorService } from "@/services/dataErrorService";
import type {
  DataErrorRecord,
  ProductivityEntry,
  Stage,
  Team,
  Workshop,
} from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { showToast } from "@/utils/toast";
import {
  DonutCenterLabel,
  ModernTooltip,
  VgChartGradients,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import {
  AXIS_TICK_STYLE,
  CHART_PALETTE,
  GRID_PROPS,
  LEGEND_STYLE,
} from "@/components/charts/chartTheme";
import {
  toCode,
  toLayoutKey,
} from "@/features/productivity/utils/productivityCalc";
import {
  aggregateItemErrorRates,
  aggregateStageErrorRate,
  buildTeamTotalsRows,
  computeTeamRateRows,
  groupProductivityByWTT,
  toFiniteNumber,
  type ItemErrorRateRow,
} from "@/features/reports/utils/reportAggregators";
import {
  formatQty,
  getActualQty,
  getErrorQty,
} from "@/features/reports/utils/reportQuantityUtils";
import "./HomePage.css";

const { RangePicker } = DatePicker;
const { Title, Text } = Typography;

const DANH_MUC_VIEW_PERMS = [
  "error-codes.view",
  "workshops.view",
  "teams.view",
  "stages.view",
  "standard-coefficients.view",
  "layout-coefficients.view",
  "standard-daily-productivities.view",
  "layout-standard-productivities.view",
  "standard-product-areas.view",
];

function isForbiddenError(err: unknown): boolean {
  return (err as { response?: { status?: number } })?.response?.status === 403;
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = useAuthStore((s) => s.hasFullAccess());
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const authorization = useAuthStore((s) => s.authorization);

  const canViewWorkshops = hasPermission("workshops.view");
  const canViewTeams = hasPermission("teams.view");
  const canViewStages = hasPermission("stages.view");
  const canViewStdCoeff = hasPermission("standard-coefficients.view");
  const canViewLayoutCoeff = hasPermission("layout-coefficients.view");
  const canViewEntries = hasPermission("productivity-entries.view");
  const canViewErrors = hasPermission("data-errors.view");
  const canViewProductivityReport = hasPermission("productivity-reports.view");
  const canViewErrorReport = canViewErrors && canViewEntries;
  const canViewAnyDanhMuc = useMemo(
    () => isAdmin || DANH_MUC_VIEW_PERMS.some((p) => hasPermission(p)),
    [isAdmin, hasPermission, authorization],
  );

  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs]>(() => [
    dayjs().startOf("month"),
    dayjs(),
  ]);
  const [workshopId, setWorkshopId] = useState<string | undefined>();

  const [masterLoaded, setMasterLoaded] = useState(false);
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [stdCoeffMap, setStdCoeffMap] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [layoutRatioMap, setLayoutRatioMap] = useState<Map<string, number>>(
    () => new Map(),
  );

  const [loading, setLoading] = useState(false);
  const [entries, setEntries] = useState<ProductivityEntry[]>([]);
  const [errors, setErrors] = useState<DataErrorRecord[]>([]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      canViewWorkshops ? workshopService.listAll() : Promise.resolve([]),
      canViewTeams ? teamService.listAll() : Promise.resolve([]),
      canViewStages ? stageService.listAll() : Promise.resolve([]),
      canViewStdCoeff
        ? standardCoefficientService.listAll()
        : Promise.resolve([]),
      canViewLayoutCoeff
        ? layoutCoefficientService.listAll()
        : Promise.resolve([]),
    ]).then((results) => {
      if (!active) return;

      const [wsRes, tmRes, stRes, stdRes, layRes] = results;

      if (wsRes.status === "fulfilled") setWorkshops(wsRes.value);
      if (tmRes.status === "fulfilled") setTeams(tmRes.value);
      if (stRes.status === "fulfilled") setStages(stRes.value);

      if (stdRes.status === "fulfilled") {
        const nextStd = new Map<string, number>();
        for (const r of stdRes.value) {
          const c = toCode(r.item_code);
          const v = toFiniteNumber(r.coefficient);
          if (c && v !== null) nextStd.set(c, v);
        }
        setStdCoeffMap(nextStd);
      }

      if (layRes.status === "fulfilled") {
        const nextLay = new Map<string, number>();
        for (const r of layRes.value) {
          const k = toLayoutKey(r.item_code);
          const v = toFiniteNumber(r.layout_ratio);
          if (k && v !== null) nextLay.set(k, v);
        }
        setLayoutRatioMap(nextLay);
      }

      const firstNon403 = results.find(
        (r): r is PromiseRejectedResult =>
          r.status === "rejected" && !isForbiddenError(r.reason),
      );
      if (firstNon403) {
        showToast.error({
          message: "Không thể tải danh mục tổng hợp",
          description: extractAxiosErrorMessage(firstNon403.reason),
        });
      }

      setMasterLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [
    canViewWorkshops,
    canViewTeams,
    canViewStages,
    canViewStdCoeff,
    canViewLayoutCoeff,
  ]);

  const loadDashboardData = useCallback(async () => {
    if (!dateRange?.[0] || !dateRange?.[1]) return;
    if (!canViewEntries && !canViewErrors) {
      setEntries([]);
      setErrors([]);
      return;
    }

    const rangeErr = validateDateRangeLimit(dateRange[0], dateRange[1]);
    if (rangeErr) {
      showToast.warning(rangeErr);
      return;
    }

    setLoading(true);
    try {
      const df = dateRange[0].format("YYYY-MM-DD");
      const dt = dateRange[1].format("YYYY-MM-DD");
      const baseParams: Record<string, unknown> = {
        date_from: df,
        date_to: dt,
        _ts: Date.now(),
      };
      if (workshopId !== undefined) baseParams.workshop_id = workshopId;

      const [entryRes, errorRes] = await Promise.allSettled([
        canViewEntries
          ? productivityEntryService.listAll(baseParams)
          : Promise.resolve([]),
        canViewErrors
          ? dataErrorService.listAll({ ...baseParams, per_page: 500 })
          : Promise.resolve([]),
      ]);

      if (entryRes.status === "fulfilled") setEntries(entryRes.value);
      if (errorRes.status === "fulfilled") setErrors(errorRes.value);

      const firstNon403 = [entryRes, errorRes].find(
        (r): r is PromiseRejectedResult =>
          r.status === "rejected" && !isForbiddenError(r.reason),
      );
      if (firstNon403) {
        showToast.error({
          message: "Không thể tải dữ liệu trang chủ",
          description: extractAxiosErrorMessage(firstNon403.reason),
        });
      }
    } finally {
      setLoading(false);
    }
  }, [dateRange, workshopId, canViewEntries, canViewErrors]);

  useEffect(() => {
    if (masterLoaded) {
      loadDashboardData();
    }
  }, [masterLoaded, loadDashboardData]);

  const scopedTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
  }, [teams, workshopId]);

  const reportRows = useMemo(
    () =>
      groupProductivityByWTT(
        entries,
        workshops,
        teams,
        stdCoeffMap,
        layoutRatioMap,
      ),
    [entries, workshops, teams, stdCoeffMap, layoutRatioMap],
  );

  const teamTotals = useMemo(
    () => buildTeamTotalsRows(reportRows),
    [reportRows],
  );

  const kpiSummary = useMemo(() => {
    let totalActual = 0;
    let totalSlspNs = 0;
    let totalSlspLayout = 0;
    let missingStd = 0;
    let missingLayout = 0;

    for (const r of teamTotals) {
      totalActual += r.total_qty_actual;
      totalSlspNs += r.total_slsp_nang_suat;
      totalSlspLayout += r.total_slsp_layout;
      missingStd += r.missing_nang_suat_count;
      missingLayout += r.missing_layout_count;
    }

    const totalActualConverted = entries.reduce(
      (sum, e) => sum + getActualQty(e as unknown as Record<string, unknown>),
      0,
    );
    const totalErrorConverted = errors.reduce(
      (sum, e) => sum + getErrorQty(e as unknown as Record<string, unknown>),
      0,
    );
    const errorRatePct =
      totalActualConverted > 0
        ? (totalErrorConverted / totalActualConverted) * 100
        : 0;

    return {
      totalActual,
      totalSlspNs,
      totalSlspLayout,
      missingStd,
      missingLayout,
      totalActualConverted,
      totalErrorConverted,
      errorRatePct,
    };
  }, [teamTotals, entries, errors]);

  const teamRateRows = useMemo(
    () => computeTeamRateRows(errors, entries, scopedTeams),
    [errors, entries, scopedTeams],
  );

  const stageSummary = useMemo(
    () => aggregateStageErrorRate(errors, entries, stages, { percentDigits: 2 }),
    [errors, entries, stages],
  );

  const topDefectiveItems = useMemo(() => {
    const all = aggregateItemErrorRates(errors, entries, stages, scopedTeams);
    return all
      .filter((r) => r.errors > 0)
      .sort((a, b) => b.errors - a.errors)
      .slice(0, 8);
  }, [errors, entries, stages, scopedTeams]);

  const teamBarData = useMemo(
    () =>
      [...teamTotals]
        .sort((a, b) => b.total_slsp_nang_suat - a.total_slsp_nang_suat)
        .slice(0, 10)
        .map((t) => ({
          team_name: t.team_name,
          slsp_nang_suat: Math.round(t.total_slsp_nang_suat),
          slsp_layout: Math.round(t.total_slsp_layout),
        })),
    [teamTotals],
  );

  const teamRateColumns: ColumnsType<(typeof teamRateRows)[number]> = [
    {
      title: "STT",
      key: "stt",
      width: 56,
      align: "center",
      render: (_, __, idx) => idx + 1,
    },
    { title: "Tổ", dataIndex: "name", align: "center" },
    {
      title: "SL quy đổi",
      dataIndex: "actual",
      align: "center",
      width: 110,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Lỗi quy đổi",
      dataIndex: "errors",
      align: "center",
      width: 110,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Tỷ lệ (%)",
      dataIndex: "value",
      align: "center",
      width: 100,
      render: (v: number) => (
        <Tag
          color={v === 0 ? "green" : v >= 5 ? "red" : "orange"}
          className="tabular-nums"
        >
          {v.toFixed(2)}%
        </Tag>
      ),
    },
  ];

  const itemErrorColumns: ColumnsType<ItemErrorRateRow> = [
    {
      title: "STT",
      key: "stt",
      width: 56,
      align: "center",
      render: (_, __, idx) => idx + 1,
    },
    { title: "Mã hàng", dataIndex: "item_code", align: "center" },
    {
      title: "SL quy đổi",
      dataIndex: "actual",
      align: "center",
      width: 105,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Lỗi quy đổi",
      dataIndex: "errors",
      align: "center",
      width: 105,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Tỷ lệ (%)",
      dataIndex: "rate",
      align: "center",
      width: 96,
      render: (v: number) => (
        <Tag color={v >= 5 ? "red" : "orange"} className="tabular-nums">
          {v.toFixed(2)}%
        </Tag>
      ),
    },
    {
      title: "Tổ chính",
      key: "top_team",
      width: 140,
      align: "center",
      render: (_, r) => r.top_teams[0]?.team_name || "—",
    },
  ];

  const shortcuts = [
    ...(canViewAnyDanhMuc
      ? [
          {
            title: "Danh mục sản xuất",
            desc: "Mã lỗi, xưởng, tổ, công đoạn & hệ số",
            path: "/san-xuat/danh-muc",
            icon: Database,
          },
        ]
      : []),
    ...(canViewEntries
      ? [
          {
            title: "Dữ liệu năng suất",
            desc: "Nhập liệu, tính toán & Import/Export",
            path: "/san-xuat/nang-suat",
            icon: LineChart,
          },
        ]
      : []),
    ...(canViewErrors
      ? [
          {
            title: "Dữ liệu đầu vào lỗi",
            desc: "Ghi nhận lỗi theo công đoạn & hàng hủy",
            path: "/san-xuat/dau-vao-loi",
            icon: AlertTriangle,
          },
        ]
      : []),
    ...(canViewProductivityReport
      ? [
          {
            title: "Báo cáo năng suất",
            desc: "Chi tiết sản lượng & đối chiếu KPI",
            path: "/san-xuat/bao-cao-nang-suat",
            icon: BarChart3,
          },
        ]
      : []),
    ...(canViewErrorReport
      ? [
          {
            title: "Báo cáo thống kê lỗi",
            desc: "Phân tích lỗi theo tổ, công đoạn & mã hàng",
            path: "/san-xuat/bao-cao-layout",
            icon: PieChartIcon,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            title: "Cài đặt hệ thống",
            desc: "Quản lý người dùng & phân quyền",
            path: "/settings",
            icon: Settings,
          },
        ]
      : []),
  ];

  return (
    <div className="vg-page-shell">
      {/* Header + Live Filter Bar */}
      <div className="vg-page-header">
        <div>
          <Title level={4} style={{ margin: 0, color: "#17212b" }}>
            Tổng quan Điều hành Sản xuất
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Xin chào {user?.name || "bạn"} — Số liệu tổng hợp trực tiếp từ dữ
            liệu năng suất và đầu vào lỗi
          </Text>
        </div>

        <Space wrap>
          <RangePicker
            format="DD/MM/YYYY"
            allowClear={false}
            value={dateRange}
            onChange={(vals) => {
              if (vals && vals[0] && vals[1]) {
                setDateRange([vals[0], vals[1]]);
              }
            }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tất cả xưởng"
            value={workshopId}
            onChange={(v) => setWorkshopId(v)}
            options={workshops.map((w) => ({
              label: `${w.name} (${w.code})`,
              value: w.id,
            }))}
            style={{ width: 190 }}
          />
          <Button
            type="primary"
            icon={<RefreshCw size={15} />}
            loading={loading}
            onClick={loadDashboardData}
          >
            Làm mới
          </Button>
        </Space>
      </div>

      <Spin spinning={loading}>
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          {!canViewEntries && !canViewErrors && (
            <Alert
              type="info"
              showIcon
              message="Tài khoản của bạn chưa được cấp quyền xem dữ liệu tổng quan sản xuất"
              description="Liên hệ quản trị viên để được gán vai trò phù hợp trong Cài đặt hệ thống."
            />
          )}

          {/* 4 Executive KPI Cards */}
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} xl={6}>
              <Card
                className="vg-home-kpi-card"
                onClick={() => navigate("/san-xuat/nang-suat")}
                styles={{ body: { padding: 18 } }}
              >
                <div className="vg-home-kpi-top">
                  <div>
                    <div className="vg-home-kpi-label">
                      Tổng SL thực tế (bộ)
                    </div>
                    <div className="vg-home-kpi-value">
                      {formatQty(kpiSummary.totalActual, 0)}
                    </div>
                  </div>
                  <div
                    className="vg-home-kpi-icon"
                    style={{ background: "#edf8fb", color: "#0e6481" }}
                  >
                    <Factory size={20} />
                  </div>
                </div>
                <div className="vg-home-kpi-sub">
                  <span>{entries.length.toLocaleString("vi-VN")} phiếu năng suất</span>
                  <ArrowRight size={14} color="#0e6481" />
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} xl={6}>
              <Card
                className="vg-home-kpi-card"
                onClick={() => navigate("/san-xuat/bao-cao-nang-suat")}
                styles={{ body: { padding: 18 } }}
              >
                <div className="vg-home-kpi-top">
                  <div>
                    <div className="vg-home-kpi-label">
                      Tổng SLSP Năng suất / Layout
                    </div>
                    <div className="vg-home-kpi-value">
                      {formatQty(kpiSummary.totalSlspNs, 0)}
                    </div>
                  </div>
                  <div
                    className="vg-home-kpi-icon"
                    style={{ background: "#eff6ff", color: "#1d4ed8" }}
                  >
                    <BarChart3 size={20} />
                  </div>
                </div>
                <div className="vg-home-kpi-sub">
                  <span>
                    Layout: {formatQty(kpiSummary.totalSlspLayout, 0)} SP
                  </span>
                  <ArrowRight size={14} color="#1d4ed8" />
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} xl={6}>
              <Card
                className="vg-home-kpi-card"
                onClick={() => navigate("/san-xuat/dau-vao-loi")}
                styles={{ body: { padding: 18 } }}
              >
                <div className="vg-home-kpi-top">
                  <div>
                    <div className="vg-home-kpi-label">
                      Tổng lỗi quy đổi / Tỷ lệ
                    </div>
                    <div className="vg-home-kpi-value">
                      {formatQty(kpiSummary.totalErrorConverted, 0)}{" "}
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color:
                            kpiSummary.errorRatePct >= 5
                              ? "#b91c1c"
                              : "#b45309",
                        }}
                      >
                        ({kpiSummary.errorRatePct.toFixed(2)}%)
                      </span>
                    </div>
                  </div>
                  <div
                    className="vg-home-kpi-icon"
                    style={{ background: "#fef2f2", color: "#b91c1c" }}
                  >
                    <AlertTriangle size={20} />
                  </div>
                </div>
                <div className="vg-home-kpi-sub">
                  <span>{errors.length.toLocaleString("vi-VN")} lượt ghi nhận lỗi</span>
                  <ArrowRight size={14} color="#b91c1c" />
                </div>
              </Card>
            </Col>

            <Col xs={24} sm={12} xl={6}>
              <Card
                className="vg-home-kpi-card"
                onClick={() => navigate("/san-xuat/danh-muc")}
                styles={{ body: { padding: 18 } }}
              >
                <div className="vg-home-kpi-top">
                  <div>
                    <div className="vg-home-kpi-label">
                      Quy mô &amp; Thiếu hệ số
                    </div>
                    <div className="vg-home-kpi-value">
                      {workshops.length} Xưởng · {scopedTeams.length} Tổ
                    </div>
                  </div>
                  <div
                    className="vg-home-kpi-icon"
                    style={{ background: "#fffbeb", color: "#b45309" }}
                  >
                    <Layers size={20} />
                  </div>
                </div>
                <div className="vg-home-kpi-sub">
                  <span>
                    Thiếu: {kpiSummary.missingStd} HS chuẩn ·{" "}
                    {kpiSummary.missingLayout} Layout
                  </span>
                  <ArrowRight size={14} color="#b45309" />
                </div>
              </Card>
            </Col>
          </Row>

          {/* Charts Row */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={14}>
              <Card
                className="vg-card"
                size="small"
                title="Sản lượng SLSP theo Tổ (Top 10)"
                extra={
                  canViewProductivityReport ? (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/san-xuat/bao-cao-nang-suat")}
                    >
                      Xem báo cáo năng suất
                    </Button>
                  ) : null
                }
              >
                {teamTotals.length === 0 ? (
                  <Empty description="Chưa có dữ liệu sản lượng trong khoảng thời gian này" />
                ) : (
                  <div style={{ height: 320, width: "100%" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={teamBarData}
                        margin={{
                          top: 12,
                          right: 16,
                          left: 8,
                          bottom: teamBarData.length > 5 ? 24 : 8,
                        }}
                      >
                        <VgChartGradients />
                        <CartesianGrid {...GRID_PROPS} />
                        <XAxis
                          dataKey="team_name"
                          tick={{ ...AXIS_TICK_STYLE, fontSize: 11 }}
                          axisLine={{ stroke: "#e2edf2" }}
                          tickLine={false}
                          angle={teamBarData.length > 5 ? -18 : 0}
                          textAnchor={teamBarData.length > 5 ? "end" : "middle"}
                          interval={0}
                          height={teamBarData.length > 5 ? 52 : 32}
                        />
                        <YAxis
                          tick={AXIS_TICK_STYLE}
                          tickFormatter={(v: number) =>
                            Math.round(v).toLocaleString("vi-VN")
                          }
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(14, 100, 129, 0.05)" }}
                          content={({ active, payload, label }) => (
                            <ModernTooltip
                              active={active}
                              payload={
                                payload as ReadonlyArray<ChartTooltipPayloadItem>
                              }
                              label={label}
                              valueFormatter={(v) =>
                                Math.round(Number(v ?? 0)).toLocaleString(
                                  "vi-VN",
                                )
                              }
                            />
                          )}
                        />
                        <Legend
                          verticalAlign="top"
                          height={36}
                          iconType="circle"
                          wrapperStyle={LEGEND_STYLE}
                        />
                        <Bar
                          dataKey="slsp_nang_suat"
                          name="SLSP Năng suất"
                          fill="url(#vgGradTeal)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                        <Bar
                          dataKey="slsp_layout"
                          name="SLSP Layout"
                          fill="url(#vgGradSky)"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={28}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={10}>
              <Card
                className="vg-card"
                size="small"
                title="Tỷ lệ lỗi theo Công đoạn phát sinh (%)"
                extra={
                  canViewErrorReport ? (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/san-xuat/bao-cao-layout")}
                    >
                      Xem thống kê lỗi
                    </Button>
                  ) : null
                }
              >
                {stageSummary.slices.length === 0 ? (
                  <Empty description="Chưa có dữ liệu lỗi theo công đoạn" />
                ) : (
                  <div style={{ position: "relative", height: 320, width: "100%" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stageSummary.slices}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="44%"
                          innerRadius={60}
                          outerRadius={98}
                          paddingAngle={3}
                          cornerRadius={5}
                          stroke="#ffffff"
                          strokeWidth={2}
                          label={({
                            name,
                            value,
                          }: {
                            name?: string | number;
                            value?: number;
                          }) => `${name ?? ""}: ${value ?? 0}%`}
                          labelLine={{ stroke: "#94a3b8", strokeWidth: 1 }}
                        >
                          {stageSummary.slices.map((s, idx) => (
                            <Cell
                              key={s.name}
                              fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          content={({ active, payload }) => (
                            <ModernTooltip
                              active={active}
                              payload={
                                payload as ReadonlyArray<
                                  ChartTooltipPayloadItem<{
                                    name: string;
                                    value: number;
                                    errors: number;
                                  }>
                                >
                              }
                              titleFormatter={(_, items) =>
                                items[0]?.payload?.name ?? ""
                              }
                              rowsFormatter={(items) => {
                                const d = items[0]?.payload;
                                if (!d) return [];
                                return [
                                  { label: "Tỷ lệ", value: `${d.value}%` },
                                  {
                                    label: "Lỗi quy đổi",
                                    value: formatQty(d.errors),
                                  },
                                ];
                              }}
                            />
                          )}
                        />
                        <Legend
                          verticalAlign="bottom"
                          height={36}
                          iconType="circle"
                          wrapperStyle={LEGEND_STYLE}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <DonutCenterLabel
                      value={`${stageSummary.overallRate.toFixed(2)}%`}
                      subtitle="Lỗi công đoạn"
                      topPercent="44%"
                      valueColor="#0e6481"
                    />
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          {/* Top Tables Row */}
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={11}>
              <Card
                className="vg-card"
                size="small"
                title="Tỷ lệ lỗi theo Tổ"
                extra={
                  canViewErrorReport ? (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/san-xuat/bao-cao-layout")}
                    >
                      Chi tiết
                    </Button>
                  ) : null
                }
              >
                <Table
                  rowKey="team_id"
                  size="small"
                  columns={teamRateColumns}
                  dataSource={teamRateRows.slice(0, 8)}
                  pagination={false}
                  scroll={{ x: 460 }}
                  locale={{ emptyText: "Chưa có dữ liệu lỗi theo tổ" }}
                />
              </Card>
            </Col>

            <Col xs={24} lg={13}>
              <Card
                className="vg-card"
                size="small"
                title="Top Mã hàng phát sinh lỗi nhiều nhất"
                extra={
                  canViewErrors ? (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => navigate("/san-xuat/dau-vao-loi")}
                    >
                      Nhập liệu lỗi
                    </Button>
                  ) : null
                }
              >
                <Table
                  rowKey="item_code"
                  size="small"
                  columns={itemErrorColumns}
                  dataSource={topDefectiveItems}
                  pagination={false}
                  scroll={{ x: 560 }}
                  locale={{ emptyText: "Không có mã hàng phát sinh lỗi" }}
                />
              </Card>
            </Col>
          </Row>

          {/* Quick Shortcuts */}
          {shortcuts.length > 0 && (
            <Card
              className="vg-card"
              size="small"
              title="Truy cập nhanh phân hệ"
            >
              <Row gutter={[12, 12]}>
                {shortcuts.map((s) => {
                  const Icon = s.icon;
                  return (
                    <Col xs={24} sm={12} lg={8} key={s.path}>
                      <div
                        role="button"
                        tabIndex={0}
                        className="vg-home-shortcut"
                        onClick={() => navigate(s.path)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            navigate(s.path);
                          }
                        }}
                      >
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 9,
                            background: "#edf8fb",
                            border: "1px solid #b8e1e9",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={18} color="#0e6481" />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: 14,
                              color: "#17212b",
                            }}
                          >
                            {s.title}
                          </div>
                          <div style={{ fontSize: 12.5, color: "#64748b" }}>
                            {s.desc}
                          </div>
                        </div>
                        <ArrowRight size={16} color="#94a3b8" />
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </Card>
          )}
        </Space>
      </Spin>
    </div>
  );
};

export default HomePage;
