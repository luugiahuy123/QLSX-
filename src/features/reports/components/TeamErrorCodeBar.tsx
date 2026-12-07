import React, { useMemo } from "react";
import { Card, Empty, Grid } from "antd";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DataErrorRecord, ProductivityEntry, Team } from "@/types/models";
import {
  ModernTooltip,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import {
  AXIS_TICK_STYLE,
  CHART_PALETTE,
  LEGEND_STYLE,
} from "@/components/charts/chartTheme";
import { aggregateTeamErrorCodeBar } from "../utils/reportAggregators";

const { useBreakpoint } = Grid;

interface TeamErrorCodeBarProps {
  errors: DataErrorRecord[];
  entries: ProductivityEntry[];
  teams: Team[];
}

export const TeamErrorCodeBar: React.FC<TeamErrorCodeBarProps> = ({
  errors,
  entries,
  teams,
}) => {
  const screens = useBreakpoint();
  const isMobile = screens.md === false;

  const { teams: yTeams, series } = useMemo(
    () =>
      aggregateTeamErrorCodeBar(errors, entries, teams, {
        topN: isMobile ? 8 : 10,
        maxTypes: isMobile ? 4 : 6,
        sortBy: "rate",
        percentDigits: 2,
      }),
    [errors, entries, teams, isMobile],
  );

  const chartData = useMemo(
    () =>
      yTeams.map((team, idx) => {
        const row: Record<string, string | number> = { team };
        for (const s of series) {
          row[s.name] = s.data[idx] ?? 0;
        }
        return row;
      }),
    [yTeams, series],
  );

  const chartHeight = Math.max(380, yTeams.length * 40 + 72);

  return (
    <Card
      title="Top tổ có tỷ lệ lỗi cao theo Dạng lỗi (%)"
      size="small"
      className="vg-card"
    >
      {yTeams.length === 0 ? (
        <Empty description="Không có dữ liệu dạng lỗi" />
      ) : (
        <div style={{ height: chartHeight, width: "100%" }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 10, right: 24, left: 10, bottom: 16 }}
            >
              <CartesianGrid
                strokeDasharray="4 4"
                stroke="#e2edf2"
                horizontal={false}
              />
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={AXIS_TICK_STYLE}
                tickFormatter={(v: number) => `${v}%`}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="team"
                width={130}
                tick={AXIS_TICK_STYLE}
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
                    valueFormatter={(v) => `${v ?? 0}%`}
                  />
                )}
              />
              <Legend
                verticalAlign="bottom"
                iconType="circle"
                wrapperStyle={LEGEND_STYLE}
              />
              {series.map((s, idx) => (
                <Bar
                  key={s.name}
                  dataKey={s.name}
                  stackId="pct"
                  fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                  radius={idx === series.length - 1 ? [0, 5, 5, 0] : [0, 0, 0, 0]}
                  maxBarSize={24}
                >
                  <LabelList
                    dataKey={s.name}
                    position="center"
                    formatter={(v: unknown) => {
                      const num = Number(v);
                      return Number.isFinite(num) && num >= 3 ? `${num}%` : "";
                    }}
                    style={{ fill: "#ffffff", fontSize: 11, fontWeight: 600 }}
                  />
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};
