import React, { useMemo } from "react";
import { Card, Empty, Grid } from "antd";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DataErrorRecord, ProductivityEntry, Team } from "@/types/models";
import {
  ModernTooltip,
  VgChartGradients,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import { AXIS_TICK_STYLE, GRID_PROPS } from "@/components/charts/chartTheme";
import { aggregateTeamCancelledOrders } from "../utils/reportAggregators";
import { formatQty } from "../utils/reportQuantityUtils";

const { useBreakpoint } = Grid;

interface CancelledRow {
  team_id: string;
  name: string;
  scrap: number;
  actual: number;
  value: number;
}

interface TeamCancelledOrdersBarProps {
  errors: DataErrorRecord[];
  entries: ProductivityEntry[];
  teams: Team[];
}

export const TeamCancelledOrdersBar: React.FC<TeamCancelledOrdersBarProps> = ({
  errors,
  entries,
  teams,
}) => {
  const screens = useBreakpoint();
  const isMobile = screens.md === false;

  const seriesData = useMemo(
    () =>
      aggregateTeamCancelledOrders(errors, entries, teams, {
        topN: isMobile ? 8 : 12,
        percentDigits: 2,
      }),
    [errors, entries, teams, isMobile],
  );

  const rotateX = seriesData.length > 6;

  return (
    <Card
      title="Tỷ lệ hàng hủy theo Tổ (%)"
      size="small"
      className="vg-card"
    >
      {seriesData.length === 0 ? (
        <Empty description="Không có dữ liệu hàng hủy" />
      ) : (
        <div style={{ height: 340, width: "100%" }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={seriesData}
              margin={{ top: 24, right: 20, left: 8, bottom: rotateX ? 24 : 8 }}
            >
              <VgChartGradients />
              <CartesianGrid {...GRID_PROPS} />
              <XAxis
                dataKey="name"
                tick={{ ...AXIS_TICK_STYLE, fontSize: 11 }}
                axisLine={{ stroke: "#e2edf2" }}
                tickLine={false}
                angle={rotateX ? -18 : 0}
                textAnchor={rotateX ? "end" : "middle"}
                interval={0}
                height={rotateX ? 54 : 32}
              />
              <YAxis
                tick={AXIS_TICK_STYLE}
                tickFormatter={(v: number) => `${v}%`}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: "rgba(220, 38, 38, 0.05)" }}
                content={({ active, payload }) => (
                  <ModernTooltip
                    active={active}
                    payload={payload as ReadonlyArray<ChartTooltipPayloadItem<CancelledRow>>}
                    titleFormatter={(_, items) => items[0]?.payload?.name ?? ""}
                    rowsFormatter={(items) => {
                      const d = items[0]?.payload;
                      if (!d) return [];
                      return [
                        { label: "Tỷ lệ hủy", value: `${d.value}%`, color: "#dc2626" },
                        { label: "SL hủy", value: formatQty(d.scrap) },
                        { label: "SL quy đổi", value: formatQty(d.actual) },
                      ];
                    }}
                  />
                )}
              />
              <Bar
                dataKey="value"
                name="Tỷ lệ hủy (%)"
                fill="url(#vgGradRed)"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              >
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v: unknown) => `${v ?? 0}%`}
                  style={{ fill: "#b91c1c", fontSize: 11, fontWeight: 600 }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
};
