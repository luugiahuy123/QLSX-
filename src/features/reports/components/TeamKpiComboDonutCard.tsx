import React, { useEffect, useMemo, useState } from "react";
import { Card, Col, Empty, Row, Select, Space, Typography } from "antd";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  DonutCenterLabel,
  ModernTooltip,
  VgChartGradients,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import {
  AXIS_TICK_STYLE,
  GRID_PROPS,
  LEGEND_STYLE,
} from "@/components/charts/chartTheme";

const { Text } = Typography;

export interface KpiSummaryItem {
  key: string;
  workshop_id: string;
  workshop_name: string;
  team_id: string;
  team_name: string;
  team_label: string;
  total: number;
  kpi: number | null;
  kpi_period: number | null;
  ratio_pct: number | null;
}

interface TeamKpiComboDonutCardProps {
  title: string;
  totalSeriesLabel: string;
  kpiSeriesLabel: string;
  rows: KpiSummaryItem[];
  collapseAllZeroToPlaceholder?: boolean;
}

interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

function fmtInt(v: number): string {
  return Math.round(v).toLocaleString("vi-VN");
}

function fmtPct(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "0%";
  return `${v.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;
}

export const TeamKpiComboDonutCard: React.FC<TeamKpiComboDonutCardProps> = ({
  title,
  totalSeriesLabel,
  kpiSeriesLabel,
  rows,
  collapseAllZeroToPlaceholder = false,
}) => {
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<
    string | undefined
  >();
  const [selectedTeamId, setSelectedTeamId] = useState<string | undefined>();

  const workshopOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (!map.has(r.workshop_id)) map.set(r.workshop_id, r.workshop_name);
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [rows]);

  const teamOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of rows) {
      if (
        selectedWorkshopId !== undefined &&
        r.workshop_id !== selectedWorkshopId
      ) {
        continue;
      }
      if (!map.has(r.team_id)) map.set(r.team_id, r.team_name);
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [rows, selectedWorkshopId]);

  useEffect(() => {
    if (workshopOptions.length === 0) {
      setSelectedWorkshopId(undefined);
      return;
    }
    if (
      selectedWorkshopId === undefined ||
      !workshopOptions.some((w) => w.value === selectedWorkshopId)
    ) {
      setSelectedWorkshopId(workshopOptions[0].value);
    }
  }, [workshopOptions, selectedWorkshopId]);

  useEffect(() => {
    if (teamOptions.length === 0) {
      setSelectedTeamId(undefined);
      return;
    }
    if (
      selectedTeamId === undefined ||
      !teamOptions.some((t) => t.value === selectedTeamId)
    ) {
      setSelectedTeamId(teamOptions[0].value);
    }
  }, [teamOptions, selectedTeamId]);

  const currentTeam = useMemo(() => {
    if (selectedTeamId === undefined) return rows[0] ?? null;
    return (
      rows.find(
        (r) =>
          r.team_id === selectedTeamId &&
          (selectedWorkshopId === undefined ||
            r.workshop_id === selectedWorkshopId),
      ) ?? null
    );
  }, [rows, selectedTeamId, selectedWorkshopId]);

  const comboData = useMemo(
    () =>
      rows.map((r) => {
        const ratio =
          r.ratio_pct != null && Number.isFinite(r.ratio_pct)
            ? Number(r.ratio_pct.toFixed(2))
            : null;
        return {
          team_label: r.team_label,
          total: r.total,
          kpi: r.kpi_period,
          ratio,
        };
      }),
    [rows],
  );

  const donutState = useMemo(() => {
    const kpi = currentTeam?.kpi_period ?? null;
    const rawRatio = currentTeam?.ratio_pct ?? null;

    if (
      !currentTeam ||
      kpi == null ||
      kpi <= 0 ||
      rawRatio == null ||
      !Number.isFinite(rawRatio)
    ) {
      return {
        isPlaceholder: true,
        centerText: "N/A",
        slices: [
          {
            name: "Không có dữ liệu",
            value: 1,
            color: "#e2e8f0",
          },
        ] as DonutSlice[],
      };
    }

    const ratio = rawRatio;
    const achieved = Math.min(ratio, 100);
    const shortage = Math.max(100 - ratio, 0);
    const over = Math.max(ratio - 100, 0);

    const allZero = achieved === 0 && shortage === 0 && over === 0;
    if (collapseAllZeroToPlaceholder && allZero) {
      return {
        isPlaceholder: true,
        centerText: fmtPct(ratio),
        slices: [
          {
            name: "Không có dữ liệu",
            value: 1,
            color: "#e2e8f0",
          },
        ] as DonutSlice[],
      };
    }

    return {
      isPlaceholder: false,
      centerText: fmtPct(ratio),
      slices: [
        {
          name: "Đạt (%)",
          value: Number(achieved.toFixed(2)),
          color: "#10b981",
        },
        {
          name: "Thiếu (%)",
          value: Number(shortage.toFixed(2)),
          color: "#f59e0b",
        },
        {
          name: "Vượt (%)",
          value: Number(over.toFixed(2)),
          color: "#0ea5e9",
        },
      ] as DonutSlice[],
    };
  }, [currentTeam, collapseAllZeroToPlaceholder]);

  const rotateX = comboData.length > 6;

  return (
    <Card title={title} size="small" className="vg-card">
      {rows.length === 0 ? (
        <Empty description="Chưa có dữ liệu" />
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={15}>
            <div style={{ height: 350, width: "100%" }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={comboData}
                  margin={{
                    top: 12,
                    right: 12,
                    left: 8,
                    bottom: rotateX ? 28 : 8,
                  }}
                >
                  <VgChartGradients />
                  <CartesianGrid {...GRID_PROPS} />
                  <XAxis
                    dataKey="team_label"
                    tick={{ ...AXIS_TICK_STYLE, fontSize: 11 }}
                    axisLine={{ stroke: "#e2edf2" }}
                    tickLine={false}
                    angle={rotateX ? -22 : 0}
                    textAnchor={rotateX ? "end" : "middle"}
                    interval={0}
                    height={rotateX ? 60 : 32}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={AXIS_TICK_STYLE}
                    tickFormatter={(v: number) => fmtInt(v)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={AXIS_TICK_STYLE}
                    tickFormatter={(v: number) => `${v}%`}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(14, 100, 129, 0.05)" }}
                    content={({ active, payload, label }) => (
                      <ModernTooltip
                        active={active}
                        payload={payload as ReadonlyArray<ChartTooltipPayloadItem>}
                        label={label}
                        valueFormatter={(val, item) =>
                          val == null
                            ? "N/A"
                            : item.dataKey === "ratio"
                              ? `${val}%`
                              : fmtInt(Number(val))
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
                    yAxisId="left"
                    dataKey="total"
                    name={totalSeriesLabel}
                    fill="url(#vgGradTeal)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="kpi"
                    name={kpiSeriesLabel}
                    fill="url(#vgGradSlate)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="ratio"
                    name="Tỷ lệ (Tổng/KPI) %"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: "#2563eb",
                      strokeWidth: 2,
                      stroke: "#ffffff",
                    }}
                    activeDot={{ r: 6 }}
                    connectNulls={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Col>
          <Col xs={24} lg={9}>
            <div
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                padding: 12,
                height: "100%",
              }}
            >
              <Space
                wrap
                style={{
                  width: "100%",
                  justifyContent: "space-between",
                  marginBottom: 8,
                }}
              >
                <Select
                  size="small"
                  value={selectedWorkshopId}
                  onChange={(v) => setSelectedWorkshopId(v)}
                  options={workshopOptions}
                  style={{ width: 150 }}
                />
                <Select
                  size="small"
                  value={selectedTeamId}
                  onChange={(v) => setSelectedTeamId(v)}
                  options={teamOptions}
                  style={{ width: 150 }}
                />
              </Space>

              <div style={{ position: "relative", height: 260, width: "100%" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutState.slices}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="44%"
                      innerRadius={54}
                      outerRadius={82}
                      paddingAngle={donutState.isPlaceholder ? 0 : 3}
                      cornerRadius={donutState.isPlaceholder ? 0 : 5}
                      stroke="#ffffff"
                      strokeWidth={donutState.isPlaceholder ? 0 : 2}
                    >
                      {donutState.slices.map((s) => (
                        <Cell key={s.name} fill={s.color} />
                      ))}
                    </Pie>
                    {!donutState.isPlaceholder && (
                      <Tooltip
                        content={({ active, payload }) => (
                          <ModernTooltip
                            active={active}
                            payload={
                              payload as ReadonlyArray<ChartTooltipPayloadItem<DonutSlice>>
                            }
                            titleFormatter={(_, items) =>
                              items[0]?.payload?.name ?? ""
                            }
                            valueFormatter={(v) => `${v ?? 0}%`}
                          />
                        )}
                      />
                    )}
                    {!donutState.isPlaceholder && (
                      <Legend
                        verticalAlign="bottom"
                        height={32}
                        iconType="circle"
                        wrapperStyle={LEGEND_STYLE}
                      />
                    )}
                  </PieChart>
                </ResponsiveContainer>
                <DonutCenterLabel
                  value={donutState.centerText}
                  topPercent="44%"
                  valueColor={donutState.isPlaceholder ? "#64748b" : "#0f172a"}
                />
              </div>

              {currentTeam && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-around",
                    marginTop: 4,
                    fontSize: 12,
                  }}
                >
                  <div>
                    <Text type="secondary">Thực hiện: </Text>
                    <Text strong className="tabular-nums">
                      {fmtInt(currentTeam.total)}
                    </Text>
                  </div>
                  <div>
                    <Text type="secondary">KPI khoảng: </Text>
                    <Text strong className="tabular-nums">
                      {currentTeam.kpi_period != null
                        ? fmtInt(currentTeam.kpi_period)
                        : "—"}
                    </Text>
                  </div>
                </div>
              )}
            </div>
          </Col>
        </Row>
      )}
    </Card>
  );
};
