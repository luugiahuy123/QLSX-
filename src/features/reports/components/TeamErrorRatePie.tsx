import React, { useMemo } from "react";
import { Card, Col, Empty, Row, Space, Statistic } from "antd";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { DataErrorRecord, ProductivityEntry } from "@/types/models";
import {
  DonutCenterLabel,
  ModernTooltip,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import { createSmartPieLabelRenderer } from "@/components/charts/SmartPieLabel";
import { CHART_PALETTE, LEGEND_STYLE } from "@/components/charts/chartTheme";
import {
  formatQty,
  getActualQty,
  getErrorQty,
} from "../utils/reportQuantityUtils";

interface RateRowItem {
  team_id: string;
  name: string;
  actual: number;
  errors: number;
  value: number;
}

interface TeamErrorRatePieProps {
  data: RateRowItem[];
  errors: DataErrorRecord[];
  entries: ProductivityEntry[];
}

export const TeamErrorRatePie: React.FC<TeamErrorRatePieProps> = ({
  data,
  errors,
  entries,
}) => {
  const { slices, totalErrors, totalActual, overallRate } = useMemo(() => {
    const positiveSlices = data.filter((d) => d.actual > 0 && d.value > 0);
    const tErrors =
      data.length > 0
        ? data.reduce((acc, r) => acc + r.errors, 0)
        : errors.reduce(
            (acc, r) =>
              acc + getErrorQty(r as unknown as Record<string, unknown>),
            0,
          );
    const tActual =
      data.length > 0
        ? data.reduce((acc, r) => acc + r.actual, 0)
        : entries.reduce(
            (acc, r) =>
              acc + getActualQty(r as unknown as Record<string, unknown>),
            0,
          );

    return {
      slices: positiveSlices,
      totalErrors: tErrors,
      totalActual: tActual,
      overallRate: tActual > 0 ? (tErrors / tActual) * 100 : 0,
    };
  }, [data, errors, entries]);

  const smartLabel = useMemo(
    () =>
      createSmartPieLabelRenderer(
        slices.map((s, idx) => ({
          value: s.value,
          label: `${s.name}: ${s.value}%`,
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        })),
        {
          startAngle: 90,
          endAngle: -270,
          paddingAngle: 3,
          minGap: 18,
        },
      ),
    [slices],
  );

  return (
    <Card title="Tỷ lệ lỗi theo Tổ" size="small" className="vg-card">
      {totalActual <= 0 && totalErrors <= 0 ? (
        <Empty description="Không có dữ liệu tỷ lệ lỗi theo tổ" />
      ) : (
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} lg={16}>
            <div style={{ position: "relative", height: 380, width: "100%" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={slices}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="44%"
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={60}
                    outerRadius={96}
                    paddingAngle={3}
                    cornerRadius={5}
                    stroke="#ffffff"
                    strokeWidth={2}
                    label={smartLabel}
                    labelLine={false}
                  >
                    {slices.map((slice, idx) => (
                      <Cell
                        key={slice.team_id || slice.name}
                        fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => (
                      <ModernTooltip
                        active={active}
                        payload={payload as ReadonlyArray<ChartTooltipPayloadItem<RateRowItem>>}
                        titleFormatter={(_, items) => items[0]?.payload?.name ?? ""}
                        rowsFormatter={(items) => {
                          const d = items[0]?.payload;
                          if (!d) return [];
                          return [
                            { label: "Tỷ lệ", value: `${d.value}%` },
                            { label: "Lỗi quy đổi", value: formatQty(d.errors) },
                            { label: "SL quy đổi", value: formatQty(d.actual) },
                          ];
                        }}
                      />
                    )}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    wrapperStyle={{ ...LEGEND_STYLE, paddingTop: 8 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <DonutCenterLabel
                value={`${overallRate.toFixed(2)}%`}
                subtitle="Toàn xưởng"
                topPercent="44%"
                valueColor="#0e6481"
              />
            </div>
          </Col>
          <Col xs={24} lg={8}>
            <Card size="small" style={{ background: "#f8fafc" }}>
              <Space direction="vertical" size={12} style={{ width: "100%" }}>
                <Statistic
                  title="Tổng lỗi quy đổi"
                  value={formatQty(totalErrors)}
                />
                <Statistic
                  title="Tổng SL quy đổi (gồm tổ 0 lỗi)"
                  value={formatQty(totalActual)}
                />
                <Statistic
                  title="Tỷ lệ lỗi toàn xưởng"
                  value={`${overallRate.toFixed(2)}%`}
                  valueStyle={{ color: "#0e6481" }}
                />
              </Space>
            </Card>
          </Col>
        </Row>
      )}
    </Card>
  );
};
