import React, { useMemo, useState } from "react";
import { Alert, Card, Col, Empty, Row, Select, Space, Statistic, Typography } from "antd";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { DataErrorRecord, ProductivityEntry, Stage, Team } from "@/types/models";
import {
  DonutCenterLabel,
  ModernTooltip,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import { createSmartPieLabelRenderer } from "@/components/charts/SmartPieLabel";
import { CHART_PALETTE, LEGEND_STYLE } from "@/components/charts/chartTheme";
import { aggregateStageErrorRate } from "../utils/reportAggregators";
import { formatQty } from "../utils/reportQuantityUtils";

const { Text } = Typography;

interface StageSlice {
  name: string;
  errors: number;
  actual: number;
  value: number;
}

interface StageErrorRatePieProps {
  errors: DataErrorRecord[];
  entries: ProductivityEntry[];
  stages: Stage[];
  teams: Team[];
}

export const StageErrorRatePie: React.FC<StageErrorRatePieProps> = ({
  errors,
  entries,
  stages,
  teams,
}) => {
  const [teamId, setTeamId] = useState<string | undefined>();
  const [stageIds, setStageIds] = useState<string[]>([]);

  const { slices, totalErrors, totalActual, overallRate, issues } = useMemo(
    () =>
      aggregateStageErrorRate(errors, entries, stages, {
        teamId,
        stageIds,
        percentDigits: 2,
      }),
    [errors, entries, stages, teamId, stageIds],
  );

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
    <Card
      title="Tỷ lệ lỗi theo công đoạn phát sinh"
      size="small"
      className="vg-card"
      extra={
        <Space wrap>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Lọc theo tổ"
            value={teamId}
            onChange={(v) => setTeamId(v)}
            options={teams.map((t) => ({ label: t.name, value: t.id }))}
            style={{ width: 170 }}
          />
          <Select
            mode="multiple"
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Lọc công đoạn"
            value={stageIds}
            onChange={(v) => setStageIds(v)}
            options={stages.map((s) => ({ label: s.name, value: s.id }))}
            style={{ minWidth: 200, maxWidth: 320 }}
          />
        </Space>
      }
    >
      {issues.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Phát hiện ${issues.length} dòng có dữ liệu công đoạn/mã lỗi chưa đồng bộ (${issues
            .slice(0, 2)
            .map((i) => i.detail)
            .join("; ")})`}
        />
      )}

      {slices.length === 0 ? (
        <Empty description="Không có dữ liệu lỗi theo công đoạn" />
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
                    innerRadius={58}
                    outerRadius={94}
                    paddingAngle={3}
                    cornerRadius={5}
                    stroke="#ffffff"
                    strokeWidth={2}
                    label={smartLabel}
                    labelLine={false}
                  >
                    {slices.map((slice, idx) => (
                      <Cell
                        key={slice.name}
                        fill={CHART_PALETTE[idx % CHART_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => (
                      <ModernTooltip
                        active={active}
                        payload={payload as ReadonlyArray<ChartTooltipPayloadItem<StageSlice>>}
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
                subtitle="Tỷ lệ lỗi chung"
                topPercent="44%"
                valueColor="#0e6481"
              />
            </div>
          </Col>
          <Col xs={24} lg={8}>
            <Card size="small" style={{ background: "#f8fafc" }}>
              <Space direction="vertical" size={12} style={{ width: "100%" }}>
                <Statistic
                  title="Tổng lỗi quy đổi (theo công đoạn)"
                  value={formatQty(totalErrors)}
                />
                <Statistic
                  title="Tổng SL quy đổi"
                  value={formatQty(totalActual)}
                />
                <Statistic
                  title="Tỷ lệ lỗi chung"
                  value={`${overallRate.toFixed(2)}%`}
                  valueStyle={{ color: "#0e6481" }}
                />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Ghi chú: Tổng lỗi mỗi dòng được tính đầy đủ cho từng công đoạn
                  duy nhất phát sinh.
                </Text>
              </Space>
            </Card>
          </Col>
        </Row>
      )}
    </Card>
  );
};
