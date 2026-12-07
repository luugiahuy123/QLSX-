import React, { useMemo } from "react";
import { Card, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { TeamTotalsRow } from "../utils/reportAggregators";

const { Text } = Typography;

function formatNumber(n: unknown): string {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("vi-VN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

interface TeamTotalsTableProps {
  rows: TeamTotalsRow[];
  loading?: boolean;
}

export const TeamTotalsTable: React.FC<TeamTotalsTableProps> = ({
  rows,
  loading,
}) => {
  const totals = useMemo(
    () =>
      rows.reduce(
        (acc, r) => {
          acc.qty_actual += Number(r.total_qty_actual || 0);
          acc.slsp_nang_suat += Number(r.total_slsp_nang_suat || 0);
          acc.slsp_layout += Number(r.total_slsp_layout || 0);
          return acc;
        },
        { qty_actual: 0, slsp_nang_suat: 0, slsp_layout: 0 },
      ),
    [rows],
  );

  const columns: ColumnsType<TeamTotalsRow> = [
    {
      title: "STT",
      key: "stt",
      width: 60,
      align: "center",
      render: (_, __, idx) => idx + 1,
    },
    { title: "Xưởng", dataIndex: "workshop_name", width: 160, align: "center" },
    { title: "Tổ", dataIndex: "team_name", width: 180, align: "center" },
    {
      title: "Tổng SL thực tế (bộ)",
      dataIndex: "total_qty_actual",
      align: "center",
      render: (v: number) => (
        <span className="tabular-nums">{formatNumber(v)}</span>
      ),
    },
    {
      title: "Tổng SLSP theo năng suất",
      dataIndex: "total_slsp_nang_suat",
      align: "center",
      render: (v: number, r) => (
        <div>
          <span className="tabular-nums">{formatNumber(v)}</span>
          {r.missing_nang_suat_count > 0 && (
            <div style={{ fontSize: 11, color: "#dc2626" }}>
              ({r.missing_nang_suat_count} mã thiếu HS chuẩn)
            </div>
          )}
        </div>
      ),
    },
    {
      title: "Tổng SLSP theo layout",
      dataIndex: "total_slsp_layout",
      align: "center",
      render: (v: number, r) => (
        <div>
          <span className="tabular-nums">{formatNumber(v)}</span>
          {r.missing_layout_count > 0 && (
            <div style={{ fontSize: 11, color: "#d97706" }}>
              ({r.missing_layout_count} mã thiếu HS layout)
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card
      title="Tổng sản lượng theo Tổ"
      size="small"
      className="vg-card"
    >
      <Table<TeamTotalsRow>
        rowKey="key"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={false}
        scroll={{ x: 760 }}
        summary={() =>
          rows.length > 0 ? (
            <Table.Summary fixed>
              <Table.Summary.Row style={{ background: "#f8fafc", fontWeight: 700 }}>
                <Table.Summary.Cell index={0} colSpan={3} align="center">
                  <Text strong>Tổng cộng</Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={3} align="center">
                  <Text strong className="tabular-nums">
                    {formatNumber(totals.qty_actual)}
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={4} align="center">
                  <Text strong className="tabular-nums">
                    {formatNumber(totals.slsp_nang_suat)}
                  </Text>
                </Table.Summary.Cell>
                <Table.Summary.Cell index={5} align="center">
                  <Text strong className="tabular-nums">
                    {formatNumber(totals.slsp_layout)}
                  </Text>
                </Table.Summary.Cell>
              </Table.Summary.Row>
            </Table.Summary>
          ) : null
        }
      />
    </Card>
  );
};
