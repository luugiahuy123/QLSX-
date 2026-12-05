import React, { useMemo, useState } from "react";
import { Alert, Card, Col, Empty, Row, Select, Space, Statistic, Typography } from "antd";
import type { EChartsCoreOption } from "echarts/core";
import type { DataErrorRecord, ProductivityEntry, Stage, Team } from "@/types/models";
import { EChart } from "@/components/common/EChart";
import { aggregateStageErrorRate } from "../utils/reportAggregators";
import { formatQty } from "../utils/reportQuantityUtils";

const { Text } = Typography;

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
  const [teamId, setTeamId] = useState<number | undefined>();
  const [stageIds, setStageIds] = useState<number[]>([]);

  const { slices, totalErrors, totalActual, overallRate, issues } = useMemo(
    () =>
      aggregateStageErrorRate(errors, entries, stages, {
        teamId,
        stageIds,
        percentDigits: 2,
      }),
    [errors, entries, stages, teamId, stageIds],
  );

  const option: EChartsCoreOption = useMemo(
    () => ({
      tooltip: {
        trigger: "item",
        formatter: (params: {
          name: string;
          value: number;
          data?: { errors?: number; actual?: number };
        }) =>
          `${params.name}<br/>Tỷ lệ: <b>${params.value}%</b><br/>Lỗi quy đổi: <b>${formatQty(params.data?.errors ?? 0)}</b><br/>SL quy đổi: <b>${formatQty(params.data?.actual ?? 0)}</b>`,
      },
      legend: { type: "scroll", bottom: 0 },
      series: [
        {
          name: "Công đoạn",
          type: "pie",
          radius: ["35%", "68%"],
          center: ["50%", "44%"],
          label: { formatter: "{b}: {c}%" },
          data: slices.map((s) => ({
            name: s.name,
            value: s.value,
            errors: s.errors,
            actual: s.actual,
          })),
        },
      ],
    }),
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
            <EChart option={option} style={{ height: 340 }} />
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
