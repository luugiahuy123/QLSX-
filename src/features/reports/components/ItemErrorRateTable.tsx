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
import type {
  DataErrorRecord,
  ErrorCode,
  ProductivityEntry,
  Stage,
  Team,
} from "@/types/models";
import {
  aggregateItemErrorRates,
  type ItemErrorRatePairBreakdown,
  type ItemErrorRateRow,
  type ItemErrorRateTeamBreakdown,
} from "../utils/reportAggregators";
import { formatQty } from "../utils/reportQuantityUtils";

const { Text } = Typography;

interface ItemErrorRateTableProps {
  errors: DataErrorRecord[];
  entries: ProductivityEntry[];
  stages: Stage[];
  teams: Team[];
  errorCodes: ErrorCode[];
}

export const ItemErrorRateTable: React.FC<ItemErrorRateTableProps> = ({
  errors,
  entries,
  stages,
  teams,
  errorCodes,
}) => {
  const [teamId, setTeamId] = useState<string | undefined>();
  const [stageIds, setStageIds] = useState<string[]>([]);
  const [errorCodeFilter, setErrorCodeFilter] = useState<string | undefined>();
  const [qSearch, setQSearch] = useState("");
  const [onlyHasError, setOnlyHasError] = useState(false);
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

  const aggregated = useMemo(
    () =>
      aggregateItemErrorRates(errors, entries, stages, teams, {
        teamId,
        stageIds,
      }),
    [errors, entries, stages, teams, teamId, stageIds],
  );

  const filtered = useMemo(() => {
    const q = qSearch.trim().toLowerCase();
    const list = aggregated.filter((r) => {
      if (onlyHasError && r.errors <= 0) return false;
      if (q && !r.item_code.toLowerCase().includes(q)) return false;
      if (errorCodeFilter) {
        const hit = r._pairs.some(
          (p) =>
            p.code.trim().toUpperCase() ===
            errorCodeFilter.trim().toUpperCase(),
        );
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => b.rate - a.rate);
  }, [aggregated, qSearch, onlyHasError, errorCodeFilter]);

  const columns: ColumnsType<ItemErrorRateRow> = [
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
      sorter: (a, b) => a.rate - b.rate,
      render: (v: number) => (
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
                {t.team_name} ({formatQty(t.qty)} · {t.pct.toFixed(1)}%)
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
                {p.pct.toFixed(1)}%)
              </Text>
            ))}
          </Space>
        ),
    },
  ];

  const expandedRowRender = (record: ItemErrorRateRow) => {
    const sortedPairs = [...record._pairs].sort((a, b) => {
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
        <Table<ItemErrorRateTeamBreakdown>
          rowKey="team_id"
          size="small"
          pagination={false}
          dataSource={record._teams}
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
              render: (v: number) => `${v.toFixed(1)}%`,
            },
          ]}
        />

        <Table<ItemErrorRatePairBreakdown>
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
              render: (v: number) => `${v.toFixed(1)}%`,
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
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm mã hàng..."
          value={qSearch}
          onChange={(e) => {
            setQSearch(e.target.value);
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
            setTeamId(v);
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
            setStageIds(v);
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
            setErrorCodeFilter(v);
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
            setOnlyHasError(e.target.checked);
            setCurrentPage(1);
          }}
        >
          Chỉ hiện mã có lỗi
        </Checkbox>
      </div>

      <Table<ItemErrorRateRow>
        rowKey="item_code"
        size="small"
        columns={columns}
        dataSource={filtered}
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
