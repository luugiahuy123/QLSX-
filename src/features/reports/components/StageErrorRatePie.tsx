import React, { useMemo } from "react";
import { Alert, Card, Col, Empty, Row, Select, Space, Spin, Statistic, Typography } from "antd";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { Stage, Team } from "@/types/models";
import type { StageErrorRate, StageSlice } from "@/services/errorReportService";
import {
  DonutCenterLabel,
  ModernTooltip,
  type ChartTooltipPayloadItem,
} from "@/components/charts/ModernChartKit";
import { createSmartPieLabelRenderer } from "@/components/charts/SmartPieLabel";
import { CHART_PALETTE, LEGEND_STYLE } from "@/components/charts/chartTheme";
import { formatQty } from "../utils/reportQuantityUtils";

const { Text } = Typography;

interface PositiveStageSlice extends StageSlice {
  value: number;
}

interface StageErrorRatePieProps {
  data: StageErrorRate | null;
  loading?: boolean;
  stages: Stage[];
  teams: Team[];
  teamId?: string;
  stageIds: string[];
  onTeamChange: (teamId?: string) => void;
  onStageIdsChange: (stageIds: string[]) => void;
}

export const StageErrorRatePie: React.FC<StageErrorRatePieProps> = ({
  data,
  loading = false,
  stages,
  teams,
  teamId,
  stageIds,
  onTeamChange,
  onStageIdsChange,
}) => {
  const slices = useMemo<PositiveStageSlice[]>(() => {
    if (!data?.slices) return [];
    return data.slices.filter(
      (s): s is PositiveStageSlice =>
        s.value != null && Number.isFinite(s.value) && s.value > 0,
    );
  }, [data]);

  const totalErrors = data?.total_errors ?? 0;
  const totalActual = data?.total_actual ?? 0;
  const overallRate = data?.overall_rate ?? null;
  const issues = data?.issues ?? [];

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
            onChange={(v) => onTeamChange(v)}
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
            onChange={(v) => onStageIdsChange(v)}
            options={stages.map((s) => ({ label: s.name, value: s.id }))}
            style={{ minWidth: 200, maxWidth: 320 }}
          />
        </Space>
      }
    >
      <Spin spinning={loading}>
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
                          payload={payload as ReadonlyArray<ChartTooltipPayloadItem<PositiveStageSlice>>}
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
                  subtitle="Tỷ lệ lỗi chung"
                  topPercent="44%"
                  valueColor={overallRate != null ? "#0e6481" : "#64748b"}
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
                    value={overallRate != null ? `${overallRate.toFixed(2)}%` : "N/A"}
                    valueStyle={{ color: overallRate != null ? "#0e6481" : "#64748b" }}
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
      </Spin>
    </Card>
  );
};
