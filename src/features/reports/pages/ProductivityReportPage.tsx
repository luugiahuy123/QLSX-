import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  Table,
  Typography,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { productivityEntryService } from "@/services/productivityEntryService";
import { standardDailyProductivityService } from "@/services/standardDailyProductivityService";
import { layoutStandardProductivityService } from "@/services/layoutStandardProductivityService";
import { standardCoefficientService } from "@/services/standardCoefficientService";
import { layoutCoefficientService } from "@/services/layoutCoefficientService";
import type { Team, Workshop } from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { toCode, toLayoutKey } from "@/features/productivity/utils/productivityCalc";
import {
  buildDataDaysMap,
  buildTeamDailyRows,
  buildTeamLayoutRows,
  buildTeamTotalsRows,
  groupProductivityByWTT,
  toFiniteNumber,
  type ProductivityReportRow,
} from "../utils/reportAggregators";
import { TeamTotalsTable } from "../components/TeamTotalsTable";
import { TeamKpiComboDonutCard } from "../components/TeamKpiComboDonutCard";

const { RangePicker } = DatePicker;
const { Text } = Typography;

function formatInt(num: unknown): string {
  const n = Number(num);
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("vi-VN");
}

export const ProductivityReportPage: React.FC = () => {
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [workshopId, setWorkshopId] = useState<number | undefined>();
  const [teamId, setTeamId] = useState<number | undefined>();
  const [searchItem, setSearchItem] = useState("");

  const [loading, setLoading] = useState(false);
  const [reportRows, setReportRows] = useState<ProductivityReportRow[]>([]);
  const [dataDaysMap, setDataDaysMap] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [stdDailyMap, setStdDailyMap] = useState<Map<number, number | null>>(
    () => new Map(),
  );
  const [stdLayoutMap, setStdLayoutMap] = useState<Map<number, number | null>>(
    () => new Map(),
  );

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    Promise.all([workshopService.listAll(), teamService.listAll()])
      .then(([ws, tm]) => {
        setWorkshops(ws);
        setTeams(tm);
      })
      .catch(() => {});
  }, []);

  const filteredTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => Number(t.workshop_id) === Number(workshopId));
  }, [teams, workshopId]);

  const buildReport = useCallback(async () => {
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      message.warning("Vui lòng chọn khoảng ngày cần xem báo cáo.");
      return;
    }

    let [dFrom, dTo] = dateRange;
    if (dFrom.isAfter(dTo)) {
      [dFrom, dTo] = [dTo, dFrom];
      setDateRange([dFrom, dTo]);
    }

    setLoading(true);
    try {
      const params: Record<string, unknown> = {
        date_from: dFrom.format("YYYY-MM-DD"),
        date_to: dTo.format("YYYY-MM-DD"),
      };
      if (workshopId !== undefined) params.workshop_id = workshopId;
      if (teamId !== undefined) params.team_id = teamId;
      if (searchItem.trim()) params.item_code = searchItem.trim();

      const [entries, stdDailyList, stdLayoutList, stdCoeffList, layoutCoeffList] =
        await Promise.all([
          productivityEntryService.listAll(params),
          standardDailyProductivityService.listAll(),
          layoutStandardProductivityService.listAll(),
          standardCoefficientService.listAll(),
          layoutCoefficientService.listAll(),
        ]);

      const nextStdDaily = new Map<number, number | null>();
      for (const r of stdDailyList) {
        nextStdDaily.set(Number(r.team_id), toFiniteNumber(r.std_qty));
      }
      setStdDailyMap(nextStdDaily);

      const nextStdLayout = new Map<number, number | null>();
      for (const r of stdLayoutList) {
        nextStdLayout.set(Number(r.team_id), toFiniteNumber(r.layout_std_qty));
      }
      setStdLayoutMap(nextStdLayout);

      const stdCoeffMap = new Map<string, number>();
      for (const r of stdCoeffList) {
        const c = toCode(r.item_code);
        const v = toFiniteNumber(r.coefficient);
        if (c && v !== null) stdCoeffMap.set(c, v);
      }

      const layoutRatioMap = new Map<string, number>();
      for (const r of layoutCoeffList) {
        const k = toLayoutKey(r.item_code);
        const v = toFiniteNumber(r.layout_ratio);
        if (k && v !== null) layoutRatioMap.set(k, v);
      }

      setDataDaysMap(buildDataDaysMap(entries));
      setReportRows(
        groupProductivityByWTT(
          entries,
          workshops,
          teams,
          stdCoeffMap,
          layoutRatioMap,
        ),
      );
      setCurrentPage(1);
    } catch (err) {
      notification.error({
        message: "Không thể tải báo cáo năng suất",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [dateRange, workshopId, teamId, searchItem, workshops, teams]);

  const filteredRows = useMemo(() => {
    const q = searchItem.trim().toLowerCase();
    return reportRows.filter((r) => {
      if (workshopId !== undefined && Number(r.workshop_id) !== Number(workshopId)) {
        return false;
      }
      if (teamId !== undefined && Number(r.team_id) !== Number(teamId)) {
        return false;
      }
      if (q) {
        const hit =
          r.item_code.toLowerCase().includes(q) ||
          r.workshop_name.toLowerCase().includes(q) ||
          r.team_name.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [reportRows, searchItem, workshopId, teamId]);

  const teamTotalsRows = useMemo(
    () => buildTeamTotalsRows(filteredRows),
    [filteredRows],
  );

  const teamDailyRows = useMemo(
    () => buildTeamDailyRows(teamTotalsRows, dataDaysMap, stdDailyMap),
    [teamTotalsRows, dataDaysMap, stdDailyMap],
  );

  const teamLayoutRows = useMemo(
    () => buildTeamLayoutRows(teamTotalsRows, dataDaysMap, stdLayoutMap),
    [teamTotalsRows, dataDaysMap, stdLayoutMap],
  );

  const columns: ColumnsType<ProductivityReportRow> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Xưởng", dataIndex: "workshop_name", width: 150 },
    { title: "Tổ", dataIndex: "team_name", width: 160 },
    { title: "Mã hàng", dataIndex: "item_code", width: 180 },
    {
      title: "SL thực tế (bộ)",
      dataIndex: "total_qty_actual",
      width: 140,
      align: "right",
      render: (v: number) => (
        <span className="tabular-nums">{formatInt(v)}</span>
      ),
    },
    {
      title: "SLSP theo năng suất",
      dataIndex: "slsp_nang_suat",
      width: 210,
      align: "right",
      render: (v: number | null, r) =>
        v != null ? (
          <span className="tabular-nums">{formatInt(v)}</span>
        ) : (
          <Text type="danger" style={{ fontSize: 12 }}>
            {r.slsp_nang_suat_note || "—"}
          </Text>
        ),
    },
    {
      title: "SLSP theo layout",
      dataIndex: "slsp_layout",
      width: 210,
      align: "right",
      render: (v: number | null, r) =>
        v != null ? (
          <span className="tabular-nums">{formatInt(v)}</span>
        ) : (
          <Text type="danger" style={{ fontSize: 12 }}>
            {r.slsp_layout_note || "—"}
          </Text>
        ),
    },
  ];

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Báo cáo năng suất"
        subtitle="Tổng hợp sản lượng theo mã hàng, theo tổ và so sánh KPI năng suất / layout"
      />

      <Card className="vg-card" size="small">
        <div className="vg-filter-bar">
          <div className="vg-filter-field">
            <span className="vg-filter-label">Khoảng ngày</span>
            <RangePicker
              format="DD/MM/YYYY"
              value={dateRange}
              onChange={(vals) =>
                setDateRange(
                  vals && vals[0] && vals[1] ? [vals[0], vals[1]] : null,
                )
              }
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Xưởng</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tất cả xưởng"
              value={workshopId}
              onChange={(wid) => {
                setWorkshopId(wid);
                if (wid !== undefined && teamId !== undefined) {
                  const t = teams.find((x) => Number(x.id) === Number(teamId));
                  if (t && Number(t.workshop_id) !== Number(wid)) {
                    setTeamId(undefined);
                  }
                }
                setCurrentPage(1);
              }}
              options={workshops.map((w) => ({
                label: `${w.name} (${w.code})`,
                value: w.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Tổ</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Tất cả tổ"
              value={teamId}
              onChange={(tid) => {
                setTeamId(tid);
                if (tid !== undefined) {
                  const t = teams.find((x) => Number(x.id) === Number(tid));
                  if (t?.workshop_id) setWorkshopId(t.workshop_id);
                }
                setCurrentPage(1);
              }}
              options={filteredTeams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Mã hàng</span>
            <Input
              allowClear
              placeholder="Tìm mã hàng..."
              value={searchItem}
              onChange={(e) => {
                setSearchItem(e.target.value);
                setCurrentPage(1);
              }}
              style={{ width: 180 }}
            />
          </div>
          <Button
            type="primary"
            icon={<SearchOutlined />}
            loading={loading}
            onClick={buildReport}
          >
            Xem
          </Button>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={buildReport}
          >
            Tải lại
          </Button>
        </div>
      </Card>

      <Card
        title="Chi tiết sản lượng theo Xưởng / Tổ / Mã hàng"
        size="small"
        className="vg-card"
      >
        <Table<ProductivityReportRow>
          rowKey="key"
          size="small"
          loading={loading}
          columns={columns}
          dataSource={filteredRows}
          scroll={{ x: 1050 }}
          pagination={{
            current: currentPage,
            pageSize,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (t) => `Tổng ${t} dòng`,
            onChange: (p, ps) => {
              setCurrentPage(p);
              setPageSize(ps);
            },
          }}
        />
      </Card>

      <TeamTotalsTable rows={teamTotalsRows} loading={loading} />

      <TeamKpiComboDonutCard
        title="So sánh Tổng SLSP Năng suất với KPI chuẩn/ngày"
        totalSeriesLabel="Tổng SLSP"
        kpiSeriesLabel="NS chuẩn/ngày"
        collapseAllZeroToPlaceholder={true}
        rows={teamDailyRows.map((r) => ({
          key: r.key,
          workshop_id: r.workshop_id,
          workshop_name: r.workshop_name,
          team_id: r.team_id,
          team_name: r.team_name,
          team_label: r.team_label,
          total: r.tong_slsp_nang_suat,
          kpi: r.ns_chuan_ngay,
          kpi_period: r.ns_chuan_khoang,
        }))}
      />

      <TeamKpiComboDonutCard
        title="So sánh Tổng SLSP Layout với KPI Layout"
        totalSeriesLabel="Tổng SLSP layout"
        kpiSeriesLabel="NS layout"
        collapseAllZeroToPlaceholder={false}
        rows={teamLayoutRows.map((r) => ({
          key: r.key,
          workshop_id: r.workshop_id,
          workshop_name: r.workshop_name,
          team_id: r.team_id,
          team_name: r.team_name,
          team_label: r.team_label,
          total: r.tong_slsp_layout,
          kpi: r.ns_chuan_layout,
          kpi_period: r.ns_chuan_khoang,
        }))}
      />
    </div>
  );
};

export default ProductivityReportPage;
