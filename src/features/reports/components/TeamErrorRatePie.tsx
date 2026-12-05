import React, { useMemo } from "react";
import { Card, Col, Empty, Row, Space, Statistic } from "antd";
import type { EChartsCoreOption } from "echarts/core";
import type { DataErrorRecord, ProductivityEntry } from "@/types/models";
import { EChart } from "@/components/common/EChart";
import {
  formatQty,
  getActualQty,
  getErrorQty,
} from "../utils/reportQuantityUtils";

interface RateRowItem {
  team_id: number;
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
          name: "Tỷ lệ lỗi theo tổ",
          type: "pie",
          radius: ["40%", "70%"],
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
      title="Tỷ lệ lỗi theo Tổ"
      size="small"
      className="vg-card"
    >
      {totalActual <= 0 && totalErrors <= 0 ? (
        <Empty description="Không có dữ liệu tỷ lệ lỗi theo tổ" />
      ) : (
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} lg={16}>
            <EChart option={option} style={{ height: 340 }} />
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
