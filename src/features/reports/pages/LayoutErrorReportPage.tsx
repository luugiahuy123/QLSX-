import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Checkbox,
  DatePicker,
  Select,
  Space,
  Spin,
} from "antd";
import { showToast } from "@/utils/toast";
import { SearchOutlined } from "@ant-design/icons";
import { PieChart as PieChartIcon } from "lucide-react";
import dayjs, { type Dayjs } from "dayjs";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { stageService } from "@/services/stageService";
import { errorCodeService } from "@/services/errorCodeService";
import { dataErrorService } from "@/services/dataErrorService";
import { productivityEntryService } from "@/services/productivityEntryService";
import type {
  DataErrorRecord,
  ErrorCode,
  ProductivityEntry,
  Stage,
  Team,
  Workshop,
} from "@/types/models";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { computeTeamRateRows } from "../utils/reportAggregators";
import { StageErrorRatePie } from "../components/StageErrorRatePie";
import { TeamErrorCodeBar } from "../components/TeamErrorCodeBar";
import { TeamErrorRatePie } from "../components/TeamErrorRatePie";
import { TeamCancelledOrdersBar } from "../components/TeamCancelledOrdersBar";
import { ItemErrorRateTable } from "../components/ItemErrorRateTable";

const CHART_OPTIONS = [
  { label: "Tỷ lệ lỗi theo công đoạn", value: "pie" },
  { label: "Top tổ lỗi theo dạng lỗi", value: "bar" },
  { label: "Tỷ lệ lỗi theo tổ", value: "rate" },
  { label: "Tỷ lệ hàng hủy theo tổ", value: "cancel" },
  { label: "Chi tiết theo mã hàng", value: "item" },
];

export const LayoutErrorReportPage: React.FC = () => {
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [errorCodes, setErrorCodes] = useState<ErrorCode[]>([]);

  const [workshopId, setWorkshopId] = useState<string | undefined>();
  const [dateFrom, setDateFrom] = useState<Dayjs | null>(() =>
    dayjs().startOf("month"),
  );
  const [dateTo, setDateTo] = useState<Dayjs | null>(() =>
    dayjs().endOf("month"),
  );
  const [selectedCharts, setSelectedCharts] = useState<string[]>([
    "pie",
    "bar",
    "rate",
    "cancel",
    "item",
  ]);

  const [loading, setLoading] = useState(false);
  const [rawErrors, setRawErrors] = useState<DataErrorRecord[]>([]);
  const [actualEntries, setActualEntries] = useState<ProductivityEntry[]>([]);

  useEffect(() => {
    Promise.all([
      workshopService.listAll(),
      teamService.listAll(),
      stageService.listAll(),
      errorCodeService.listAll(),
    ])
      .then(([ws, tm, st, ec]) => {
        setWorkshops(ws);
        setTeams(tm);
        setStages(st);
        setErrorCodes(ec);
      })
      .catch(() => {});
  }, []);

  const scopedTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
  }, [teams, workshopId]);

  const runReport = useCallback(async () => {
    if (!workshopId) {
      showToast.warning("Vui lòng chọn Xưởng.");
      return;
    }
    if (!dateFrom || !dateTo) {
      showToast.warning("Vui lòng chọn Từ ngày và Đến ngày.");
      return;
    }
    if (dateFrom.isAfter(dateTo, "day")) {
      showToast.warning("Từ ngày không được lớn hơn Đến ngày.");
      return;
    }
    if (selectedCharts.length === 0) {
      showToast.warning("Vui lòng chọn ít nhất một biểu đồ hiển thị.");
      return;
    }

    setLoading(true);
    try {
      const df = dateFrom.format("YYYY-MM-DD");
      const dt = dateTo.format("YYYY-MM-DD");
      const [errRows, prodRows] = await Promise.all([
        dataErrorService.listAll({
          workshop_id: workshopId,
          date_from: df,
          date_to: dt,
          _ts: Date.now(),
        }),
        productivityEntryService.listAll({
          workshop_id: workshopId,
          date_from: df,
          date_to: dt,
        }),
      ]);
      setRawErrors(errRows);
      setActualEntries(prodRows);
    } catch (err) {
      showToast.error({
        message: "Không thể tải báo cáo thống kê lỗi",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, [workshopId, dateFrom, dateTo, selectedCharts]);

  const rateRows = useMemo(
    () => computeTeamRateRows(rawErrors, actualEntries, scopedTeams),
    [rawErrors, actualEntries, scopedTeams],
  );

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Báo cáo thống kê lỗi (Layout)"
        subtitle="Phân tích tỷ lệ lỗi theo công đoạn, dạng lỗi, tổ, hàng hủy và chi tiết theo mã hàng"
        icon={<PieChartIcon size={20} />}
      />

      <Card className="vg-card" size="small">
        <Space direction="vertical" size={12} style={{ width: "100%" }}>
          <div className="vg-filter-bar">
            <div className="vg-filter-field">
              <span className="vg-filter-label">Xưởng *</span>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Chọn xưởng"
                value={workshopId}
                onChange={(v) => setWorkshopId(v)}
                options={workshops.map((w) => ({
                  label: `${w.name} (${w.code})`,
                  value: w.id,
                }))}
                style={{ width: 220 }}
              />
            </div>
            <div className="vg-filter-field">
              <span className="vg-filter-label">Từ ngày *</span>
              <DatePicker
                format="DD/MM/YYYY"
                value={dateFrom}
                onChange={(v) => setDateFrom(v)}
              />
            </div>
            <div className="vg-filter-field">
              <span className="vg-filter-label">Đến ngày *</span>
              <DatePicker
                format="DD/MM/YYYY"
                value={dateTo}
                onChange={(v) => setDateTo(v)}
              />
            </div>
            <Button
              type="primary"
              icon={<SearchOutlined />}
              loading={loading}
              onClick={runReport}
            >
              Xem báo cáo
            </Button>
          </div>

          <Checkbox.Group
            options={CHART_OPTIONS}
            value={selectedCharts}
            onChange={(vals) => setSelectedCharts(vals as string[])}
          />
        </Space>
      </Card>

      <Spin spinning={loading}>
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          {selectedCharts.includes("pie") && (
            <StageErrorRatePie
              errors={rawErrors}
              entries={actualEntries}
              stages={stages}
              teams={scopedTeams}
            />
          )}
          {selectedCharts.includes("bar") && (
            <TeamErrorCodeBar
              errors={rawErrors}
              entries={actualEntries}
              teams={scopedTeams}
            />
          )}
          {selectedCharts.includes("rate") && (
            <TeamErrorRatePie
              data={rateRows}
              errors={rawErrors}
              entries={actualEntries}
            />
          )}
          {selectedCharts.includes("cancel") && (
            <TeamCancelledOrdersBar
              errors={rawErrors}
              entries={actualEntries}
              teams={scopedTeams}
            />
          )}
          {selectedCharts.includes("item") && (
            <ItemErrorRateTable
              errors={rawErrors}
              entries={actualEntries}
              stages={stages}
              teams={scopedTeams}
              errorCodes={errorCodes}
            />
          )}
        </Space>
      </Spin>
    </div>
  );
};

export default LayoutErrorReportPage;
