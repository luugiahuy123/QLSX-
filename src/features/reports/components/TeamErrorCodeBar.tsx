import React, { useMemo } from "react";
import { Card, Empty, Grid } from "antd";
import type { EChartsCoreOption } from "echarts/core";
import type { DataErrorRecord, ProductivityEntry, Team } from "@/types/models";
import { EChart } from "@/components/common/EChart";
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

  const option: EChartsCoreOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
      },
      legend: { type: "scroll", bottom: 0 },
      grid: { left: 120, right: 24, top: 16, bottom: 56 },
      xAxis: {
        type: "value",
        max: 100,
        axisLabel: { formatter: "{value}%" },
      },
      yAxis: {
        type: "category",
        data: yTeams,
        inverse: true,
      },
      dataZoom:
        yTeams.length > 6
          ? [
              { type: "inside", yAxisIndex: 0 },
              { type: "slider", yAxisIndex: 0, right: 4, width: 14 },
            ]
          : undefined,
      series: series.map((s) => ({
        name: s.name,
        type: "bar",
        stack: "pct",
        data: s.data,
        label: {
          show: true,
          position: "inside",
          formatter: (p: { value: number }) =>
            Number(p.value) >= 3 ? `${p.value}%` : "",
          fontSize: 11,
        },
      })),
    }),
    [yTeams, series],
  );

  return (
    <Card
      title="Top tổ có tỷ lệ lỗi cao theo Dạng lỗi (%)"
      size="small"
      className="vg-card"
    >
      {yTeams.length === 0 ? (
        <Empty description="Không có dữ liệu dạng lỗi" />
      ) : (
        <EChart option={option} style={{ height: 380 }} />
      )}
    </Card>
  );
};
