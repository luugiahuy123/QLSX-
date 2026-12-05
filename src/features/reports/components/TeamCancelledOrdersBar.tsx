import React, { useMemo } from "react";
import { Card, Empty, Grid } from "antd";
import type { EChartsCoreOption } from "echarts/core";
import type { DataErrorRecord, ProductivityEntry, Team } from "@/types/models";
import { EChart } from "@/components/common/EChart";
import { aggregateTeamCancelledOrders } from "../utils/reportAggregators";
import { formatQty } from "../utils/reportQuantityUtils";

const { useBreakpoint } = Grid;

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

  const option: EChartsCoreOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        formatter: (params: Array<{
          name: string;
          value: number;
          data?: { scrap?: number; actual?: number };
        }>) => {
          const p = params[0];
          if (!p) return "";
          return `${p.name}<br/>Tỷ lệ hủy: <b>${p.value}%</b><br/>SL hủy: <b>${formatQty(p.data?.scrap ?? 0)}</b><br/>SL quy đổi: <b>${formatQty(p.data?.actual ?? 0)}</b>`;
        },
      },
      grid: { left: 52, right: 20, top: 24, bottom: 56 },
      xAxis: {
        type: "category",
        data: seriesData.map((d) => d.name),
        axisLabel: { rotate: seriesData.length > 6 ? 20 : 0, fontSize: 11 },
      },
      yAxis: {
        type: "value",
        axisLabel: { formatter: "{value}%" },
      },
      series: [
        {
          name: "Tỷ lệ hủy (%)",
          type: "bar",
          data: seriesData.map((d) => ({
            value: d.value,
            scrap: d.scrap,
            actual: d.actual,
          })),
          itemStyle: { color: "#dc2626", borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", formatter: "{c}%" },
        },
      ],
    }),
    [seriesData],
  );

  return (
    <Card
      title="Tỷ lệ hàng hủy theo Tổ (%)"
      size="small"
      className="vg-card"
    >
      {seriesData.length === 0 ? (
        <Empty description="Không có dữ liệu hàng hủy" />
      ) : (
        <EChart option={option} style={{ height: 340 }} />
      )}
    </Card>
  );
};
