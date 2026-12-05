import React, { useEffect, useMemo, useState } from "react";
import { Card, Col, Empty, Row, Select, Space, Typography } from "antd";
import type { EChartsCoreOption } from "echarts/core";
import { EChart } from "@/components/common/EChart";

const { Text } = Typography;

export interface KpiSummaryItem {
  key: string;
  workshop_id: number;
  workshop_name: string;
  team_id: number;
  team_name: string;
  team_label: string;
  total: number;
  kpi: number | null;
  kpi_period: number | null;
}

interface TeamKpiComboDonutCardProps {
  title: string;
  totalSeriesLabel: string;
  kpiSeriesLabel: string;
  rows: KpiSummaryItem[];
  collapseAllZeroToPlaceholder?: boolean;
}

function fmtInt(v: number): string {
  return Math.round(v).toLocaleString("vi-VN");
}

function fmtPct(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return "0%";
  return `${v.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%`;
}

export const TeamKpiComboDonutCard: React.FC<TeamKpiComboDonutCardProps> = ({
  title,
  totalSeriesLabel,
  kpiSeriesLabel,
  rows,
  collapseAllZeroToPlaceholder = false,
}) => {
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<
    number | undefined
  >();
  const [selectedTeamId, setSelectedTeamId] = useState<number | undefined>();

  const workshopOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of rows) {
      if (!map.has(r.workshop_id)) map.set(r.workshop_id, r.workshop_name);
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [rows]);

  const teamOptions = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of rows) {
      if (
        selectedWorkshopId !== undefined &&
        r.workshop_id !== selectedWorkshopId
      ) {
        continue;
      }
      if (!map.has(r.team_id)) map.set(r.team_id, r.team_name);
    }
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [rows, selectedWorkshopId]);

  useEffect(() => {
    if (workshopOptions.length === 0) {
      setSelectedWorkshopId(undefined);
      return;
    }
    if (
      selectedWorkshopId === undefined ||
      !workshopOptions.some((w) => w.value === selectedWorkshopId)
    ) {
      setSelectedWorkshopId(workshopOptions[0].value);
    }
  }, [workshopOptions, selectedWorkshopId]);

  useEffect(() => {
    if (teamOptions.length === 0) {
      setSelectedTeamId(undefined);
      return;
    }
    if (
      selectedTeamId === undefined ||
      !teamOptions.some((t) => t.value === selectedTeamId)
    ) {
      setSelectedTeamId(teamOptions[0].value);
    }
  }, [teamOptions, selectedTeamId]);

  const currentTeam = useMemo(() => {
    if (selectedTeamId === undefined) return rows[0] ?? null;
    return (
      rows.find(
        (r) =>
          r.team_id === selectedTeamId &&
          (selectedWorkshopId === undefined ||
            r.workshop_id === selectedWorkshopId),
      ) ?? null
    );
  }, [rows, selectedTeamId, selectedWorkshopId]);

  const comboOption: EChartsCoreOption = useMemo(() => {
    const labels = rows.map((r) => r.team_label);
    const totalVals = rows.map((r) => r.total);
    const kpiVals = rows.map((r) => r.kpi ?? 0);
    const ratioVals = rows.map((r) => {
      const s = r.kpi ?? 0;
      return s > 0 ? Number(((r.total / s) * 100).toFixed(2)) : null;
    });

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross" },
      },
      legend: {
        top: 0,
        data: [totalSeriesLabel, kpiSeriesLabel, "Tỷ lệ (Tổng/KPI) %"],
      },
      grid: { left: 56, right: 56, top: 44, bottom: 64 },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { rotate: labels.length > 6 ? 25 : 0, fontSize: 11 },
      },
      yAxis: [
        {
          type: "value",
          name: "SLSP",
          axisLabel: { formatter: (v: number) => fmtInt(v) },
        },
        {
          type: "value",
          name: "Tỷ lệ (%)",
          axisLabel: { formatter: (v: number) => `${v}%` },
        },
      ],
      series: [
        {
          name: totalSeriesLabel,
          type: "bar",
          data: totalVals,
          itemStyle: { color: "#0e6481", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: kpiSeriesLabel,
          type: "bar",
          data: kpiVals,
          itemStyle: { color: "#64748b", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Tỷ lệ (Tổng/KPI) %",
          type: "line",
          yAxisIndex: 1,
          data: ratioVals,
          smooth: true,
          itemStyle: { color: "#2563eb" },
        },
      ],
    };
  }, [rows, totalSeriesLabel, kpiSeriesLabel]);

  const donutOption: EChartsCoreOption = useMemo(() => {
    const kpi = currentTeam?.kpi_period ?? 0;
    const total = currentTeam?.total ?? 0;

    if (!currentTeam || kpi <= 0) {
      return {
        series: [
          {
            type: "pie",
            radius: ["55%", "78%"],
            label: { show: false },
            data: [
              {
                value: 1,
                name: "Không có dữ liệu",
                itemStyle: { color: "#e2e8f0" },
              },
            ],
          },
        ],
        graphic: [
          {
            type: "text",
            left: "center",
            top: "center",
            style: { text: "N/A", fontSize: 16, fontWeight: 700, fill: "#64748b" },
          },
        ],
      };
    }

    const ratio = (total / kpi) * 100;
    const achieved = Math.min(ratio, 100);
    const shortage = Math.max(100 - ratio, 0);
    const over = Math.max(ratio - 100, 0);

    const allZero = achieved === 0 && shortage === 0 && over === 0;
    const data =
      collapseAllZeroToPlaceholder && allZero
        ? [
            {
              value: 1,
              name: "Không có dữ liệu",
              itemStyle: { color: "#e2e8f0" },
            },
          ]
        : [
            {
              value: Number(achieved.toFixed(2)),
              name: "Đạt (%)",
              itemStyle: { color: "#16a34a" },
            },
            {
              value: Number(shortage.toFixed(2)),
              name: "Thiếu (%)",
              itemStyle: { color: "#f97316" },
            },
            {
              value: Number(over.toFixed(2)),
              name: "Vượt (%)",
              itemStyle: { color: "#2563eb" },
            },
          ];

    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: {c}%",
      },
      legend: { bottom: 0 },
      series: [
        {
          type: "pie",
          radius: ["54%", "76%"],
          center: ["50%", "44%"],
          label: { show: false },
          data,
        },
      ],
      graphic: [
        {
          type: "text",
          left: "center",
          top: "41%",
          style: {
            text: fmtPct(ratio),
            fontSize: 18,
            fontWeight: 700,
            fill: "#0f172a",
          },
        },
      ],
    };
  }, [currentTeam, collapseAllZeroToPlaceholder]);

  return (
    <Card title={title} size="small" className="vg-card">
      {rows.length === 0 ? (
        <Empty description="Chưa có dữ liệu" />
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={15}>
            <EChart option={comboOption} style={{ height: 350 }} />
          </Col>
          <Col xs={24} lg={9}>
            <div
              style={{
                border: "1px solid #e2e8f0",
                borderRadius: 8,
                padding: 12,
                height: "100%",
              }}
            >
              <Space
                wrap
                style={{ width: "100%", justifyContent: "space-between", marginBottom: 8 }}
              >
                <Select
                  size="small"
                  value={selectedWorkshopId}
                  onChange={(v) => setSelectedWorkshopId(v)}
                  options={workshopOptions}
                  style={{ width: 150 }}
                />
                <Select
                  size="small"
                  value={selectedTeamId}
                  onChange={(v) => setSelectedTeamId(v)}
                  options={teamOptions}
                  style={{ width: 150 }}
                />
              </Space>

              <EChart option={donutOption} style={{ height: 260 }} />

              {currentTeam && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-around",
                    marginTop: 4,
                    fontSize: 12,
                  }}
                >
                  <div>
                    <Text type="secondary">Thực hiện: </Text>
                    <Text strong className="tabular-nums">
                      {fmtInt(currentTeam.total)}
                    </Text>
                  </div>
                  <div>
                    <Text type="secondary">KPI khoảng: </Text>
                    <Text strong className="tabular-nums">
                      {currentTeam.kpi_period != null
                        ? fmtInt(currentTeam.kpi_period)
                        : "—"}
                    </Text>
                  </div>
                </div>
              )}
            </div>
          </Col>
        </Row>
      )}
    </Card>
  );
};
