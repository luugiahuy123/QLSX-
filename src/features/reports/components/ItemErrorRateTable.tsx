import React, { useMemo, useState } from "react";
import {
  Card,
  Checkbox,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { SearchOutlined } from "@ant-design/icons";
import type { ErrorCode, Stage, Team } from "@/types/models";
import type {
  ItemErrorRateItem,
  ItemErrorRatePair,
  ItemErrorRateTeam,
} from "@/services/errorReportService";
import { formatQty } from "../utils/reportQuantityUtils";

const { Text } = Typography;

interface ItemErrorRateTableProps {
  rows: ItemErrorRateItem[];
  loading?: boolean;
  stages: Stage[];
  teams: Team[];
  errorCodes: ErrorCode[];
  qSearch: string;
  teamId?: string;
  stageIds: string[];
  errorCodeFilter?: string;
  onlyHasError: boolean;
  onSearchChange: (val: string) => void;
  onTeamChange: (teamId?: string) => void;
  onStageIdsChange: (stageIds: string[]) => void;
  onErrorCodeChange: (code?: string) => void;
  onOnlyHasErrorChange: (checked: boolean) => void;
}

export const ItemErrorRateTable: React.FC<ItemErrorRateTableProps> = ({
  rows,
  loading = false,
  stages,
  teams,
  errorCodes,
  qSearch,
  teamId,
  stageIds,
  errorCodeFilter,
  onlyHasError,
  onSearchChange,
  onTeamChange,
  onStageIdsChange,
  onErrorCodeChange,
  onOnlyHasErrorChange,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const errorCodeLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const ec of errorCodes) {
      if (ec.code) {
        map.set(ec.code.trim().toUpperCase(), `${ec.code} (${ec.name})`);
      }
    }
    return map;
  }, [errorCodes]);

  const codeFullLabel = (code: string) =>
    errorCodeLabelMap.get(code.trim().toUpperCase()) || code;

  const formatPct = (v: number | null) =>
    v != null && Number.isFinite(v) ? `${v.toFixed(1)}%` : "N/A";

  const columns: ColumnsType<ItemErrorRateItem> = [
    {
      title: "STT",
      key: "stt",
      width: 64,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Mã hàng",
      dataIndex: "item_code",
      width: 210,
      sorter: (a, b) => a.item_code.localeCompare(b.item_code, "vi"),
      render: (code: string, r) => (
        <Space direction="vertical" size={2}>
          <Text strong>{code}</Text>
          {r.errors > 0 && r.actual === 0 && (
            <Tag color="orange">Không tìm thấy mã trong năng suất</Tag>
          )}
        </Space>
      ),
    },
    {
      title: "SL quy đổi",
      dataIndex: "actual",
      width: 120,
      align: "right",
      sorter: (a, b) => a.actual - b.actual,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Lỗi quy đổi",
      dataIndex: "errors",
      width: 120,
      align: "right",
      sorter: (a, b) => a.errors - b.errors,
      render: (v: number) => (
        <span className="tabular-nums">{formatQty(v)}</span>
      ),
    },
    {
      title: "Tỷ lệ lỗi (%)",
      dataIndex: "rate",
      width: 120,
      align: "right",
      defaultSortOrder: "descend",
      sorter: (a, b) => (a.rate ?? -1) - (b.rate ?? -1),
      render: (v: number | null) =>
        v == null || !Number.isFinite(v) ? (
          <Tag className="tabular-nums">N/A</Tag>
        ) : (
          <Tag
            color={v === 0 ? "green" : v >= 5 ? "red" : "orange"}
            className="tabular-nums"
          >
            {v.toFixed(2)}%
          </Tag>
        ),
    },
    {
      title: "Tổ lỗi cao nhất",
      key: "top_teams",
      width: 200,
      render: (_, r) =>
        r.top_teams.length === 0 ? (
          "—"
        ) : (
          <Space direction="vertical" size={2}>
            {r.top_teams.map((t) => (
              <Text key={t.team_id} style={{ fontSize: 12 }}>
                {t.team_name} ({formatQty(t.qty)} · {formatPct(t.pct)})
              </Text>
            ))}
          </Space>
        ),
    },
    {
      title: "Công đoạn & Mã lỗi chính",
      key: "top_pairs",
      render: (_, r) =>
        r.top_pairs.length === 0 ? (
          "—"
        ) : (
          <Space direction="vertical" size={2}>
            {r.top_pairs.map((p, i) => (
              <Text key={i} style={{ fontSize: 12 }}>
                {p.stage} — {codeFullLabel(p.code)} ({formatQty(p.qty)} ·{" "}
                {formatPct(p.pct)})
              </Text>
            ))}
          </Space>
        ),
    },
  ];

  const expandedRowRender = (record: ItemErrorRateItem) => {
    const sortedPairs = [...record.pairs].sort((a, b) => {
      if (errorCodeFilter) {
        const ec = errorCodeFilter.trim().toUpperCase();
        const aMatch = a.code.trim().toUpperCase() === ec ? 1 : 0;
        const bMatch = b.code.trim().toUpperCase() === ec ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      return b.qty - a.qty;
    });

    return (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 16 }}>
        <Table<ItemErrorRateTeam>
          rowKey="team_id"
          size="small"
          pagination={false}
          dataSource={record.teams}
          columns={[
            {
              title: "STT",
              key: "stt",
              width: 56,
              align: "center",
              render: (_, __, idx) => idx + 1,
            },
            { title: "Tổ", dataIndex: "team_name", align: "center" },
            {
              title: "SL lỗi",
              dataIndex: "qty",
              align: "center",
              render: (v: number) => (
                <span className="tabular-nums">{formatQty(v)}</span>
              ),
            },
            {
              title: "Tỷ trọng",
              dataIndex: "pct",
              align: "center",
              render: (v: number | null) => formatPct(v),
            },
          ]}
        />

        <Table<ItemErrorRatePair>
          rowKey={(p) => `${p.stage}__${p.code}`}
          size="small"
          pagination={false}
          dataSource={sortedPairs}
          rowClassName={(p) =>
            errorCodeFilter &&
            p.code.trim().toUpperCase() ===
              errorCodeFilter.trim().toUpperCase()
              ? "selected-error"
              : ""
          }
          columns={[
            {
              title: "STT",
              key: "stt",
              width: 56,
              align: "center",
              render: (_, __, idx) => idx + 1,
            },
            { title: "Công đoạn", dataIndex: "stage", align: "center" },
            {
              title: "Mã lỗi",
              dataIndex: "code",
              align: "center",
              render: (c: string) => codeFullLabel(c),
            },
            {
              title: "SL lỗi",
              dataIndex: "qty",
              align: "center",
              render: (v: number) => (
                <span className="tabular-nums">{formatQty(v)}</span>
              ),
            },
            {
              title: "Tỷ trọng",
              dataIndex: "pct",
              align: "center",
              render: (v: number | null) => formatPct(v),
            },
          ]}
        />
      </div>
    );
  };

  return (
    <Card
      title="Chi tiết tỷ lệ lỗi theo Mã hàng"
      size="small"
      className="vg-card"
    >
      <div className="vg-filter-bar" style={{ marginBottom: 14 }}>
        <Input
          allowClear
          maxLength={100}
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm mã hàng..."
          value={qSearch}
          onChange={(e) => {
            onSearchChange(e.target.value);
            setCurrentPage(1);
          }}
          style={{ width: 200 }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Lọc theo tổ"
          value={teamId}
          onChange={(v) => {
            onTeamChange(v);
            setCurrentPage(1);
          }}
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
          onChange={(v) => {
            onStageIdsChange(v);
            setCurrentPage(1);
          }}
          options={stages.map((s) => ({ label: s.name, value: s.id }))}
          style={{ minWidth: 190, maxWidth: 280 }}
        />
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Lọc mã lỗi"
          value={errorCodeFilter}
          onChange={(v) => {
            onErrorCodeChange(v);
            setCurrentPage(1);
          }}
          options={errorCodes.map((e) => ({
            label: `${e.code} (${e.name})`,
            value: e.code,
          }))}
          style={{ width: 200 }}
        />
        <Checkbox
          checked={onlyHasError}
          onChange={(e) => {
            onOnlyHasErrorChange(e.target.checked);
            setCurrentPage(1);
          }}
        >
          Chỉ hiện mã có lỗi
        </Checkbox>
      </div>

      <Table<ItemErrorRateItem>
        rowKey="item_code"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 1100 }}
        rowClassName={(r) =>
          r.errors === 0 ? "row-zero" : r.actual === 0 ? "row-warn" : ""
        }
        expandable={{ expandedRowRender }}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (t) => `Tổng ${t} mã hàng`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />
    </Card>
  );
};
