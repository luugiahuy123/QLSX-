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
import type { TeamErrorRateItem } from "@/services/errorReportService";
import {
  DonutCenterLabel,
  ModernTooltip,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import { createSmartPieLabelRenderer } from "@/components/charts/SmartPieLabel";
import { CHART_PALETTE, LEGEND_STYLE } from "@/components/charts/chartTheme";
import { formatQty } from "../utils/reportQuantityUtils";

interface PositiveRateItem extends TeamErrorRateItem {
  value: number;
}

interface TeamErrorRatePieProps {
  data: TeamErrorRateItem[];
}

export const TeamErrorRatePie: React.FC<TeamErrorRatePieProps> = ({ data }) => {
  const { slices, totalErrors, totalActual, overallRate } = useMemo(() => {
    const positiveSlices = data.filter(
      (d): d is PositiveRateItem =>
        d.actual > 0 && d.value != null && Number.isFinite(d.value) && d.value > 0,
    );
    const tErrors = data.reduce((acc, r) => acc + r.errors, 0);
    const tActual = data.reduce((acc, r) => acc + r.actual, 0);

    return {
      slices: positiveSlices,
      totalErrors: tErrors,
      totalActual: tActual,
      overallRate: tActual > 0 ? (tErrors / tActual) * 100 : null,
    };
  }, [data]);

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
                        payload={payload as ReadonlyArray<ChartTooltipPayloadItem<PositiveRateItem>>}
                        titleFormatter={(_, items) => items[0]?.payload?.name ?? ""}
                        rowsFormatter={(items) => {
                          const d = items[0]?.payload;
                          if (!d) return [];
                          return [
                            {
                              label: "Tỷ lệ",
                              value: d.value != null ? `${d.value}%` : "N/A",
                            },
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
                value={overallRate != null ? `${overallRate.toFixed(2)}%` : "N/A"}
                subtitle="Toàn xưởng"
                topPercent="44%"
                valueColor={overallRate != null ? "#0e6481" : "#64748b"}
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
                  value={overallRate != null ? `${overallRate.toFixed(2)}%` : "N/A"}
                  valueStyle={{ color: overallRate != null ? "#0e6481" : "#64748b" }}
                />
              </Space>
            </Card>
          </Col>
        </Row>
      )}
    </Card>
  );
};
