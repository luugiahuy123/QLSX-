import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Input,
  Progress,
  Select,
  Space,
  Table,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CalculatorOutlined,
  DownloadOutlined,
  PlusOutlined,
  ReloadOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import * as XLSX from "xlsx";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { standardCoefficientService } from "@/services/standardCoefficientService";
import { layoutCoefficientService } from "@/services/layoutCoefficientService";
import {
  productivityEntryService,
  type SaveCalcsBulkRow,
} from "@/services/productivityEntryService";
import type { ProductivityEntry, Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { TableActionButtons } from "@/components/common/TableActionButtons";
import {
  computeLayoutQtyRounded,
  computeStandardQty,
  toCode,
  toIntOrNull,
  toLayoutKey,
} from "../utils/productivityCalc";
import {
  ProductivityIssuesPanel,
  type ProductivityIssueRow,
} from "../components/ProductivityIssuesPanel";
import { ProductivityModal } from "../components/ProductivityModal";
import { ImportExcelModal } from "../components/ImportExcelModal";

const { RangePicker } = DatePicker;

interface EnrichedEntry extends ProductivityEntry {
  _prod_ts: number;
  _std_coefficient: number | null;
}

function fmtInt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString("vi-VN");
}

function coerceDay(v: unknown): dayjs.Dayjs | null {
  if (!v) return null;
  const d = dayjs(String(v));
  return d.isValid() ? d : null;
}

export const ProductivityPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("DLNS-ADD");
  const canEdit = hasPermission("DLNS-EDIT");
  const canDelete = hasPermission("DLNS-DELETE");

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stdCoeffMap, setStdCoeffMap] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [layoutRatioMap, setLayoutRatioMap] = useState<Map<string, number>>(
    () => new Map(),
  );

  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(() => [
    dayjs().startOf("month"),
    dayjs().endOf("month"),
  ]);
  const [workshopId, setWorkshopId] = useState<number | undefined>();
  const [teamId, setTeamId] = useState<number | undefined>();
  const [orderNo, setOrderNo] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [createdByName, setCreatedByName] = useState("");

  const [entries, setEntries] = useState<EnrichedEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductivityEntry | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const workshopMap = useMemo(
    () => new Map(workshops.map((w) => [Number(w.id), w])),
    [workshops],
  );
  const teamMap = useMemo(
    () => new Map(teams.map((t) => [Number(t.id), t])),
    [teams],
  );

  const loadMasterData = useCallback(async () => {
    const [wsList, teamList, stdList, layoutList] = await Promise.all([
      workshopService.listAll(),
      teamService.listAll(),
      standardCoefficientService.listAll(),
      layoutCoefficientService.listAll(),
    ]);
    setWorkshops(wsList);
    setTeams(teamList);

    const nextStd = new Map<string, number>();
    for (const r of stdList) {
      const code = toCode(r.item_code);
      const coef = Number(r.coefficient);
      if (code && Number.isFinite(coef)) {
        nextStd.set(code, coef);
      }
    }
    setStdCoeffMap(nextStd);

    const nextLayout = new Map<string, number>();
    for (const r of layoutList) {
      const k11 = toLayoutKey(r.item_code);
      const ratio = Number(r.layout_ratio);
      if (k11 && r.layout_ratio != null && Number.isFinite(ratio)) {
        nextLayout.set(k11, ratio);
      }
    }
    setLayoutRatioMap(nextLayout);
    return { nextStd };
  }, []);

  const fetchEntries = useCallback(
    async (stdOverride?: Map<string, number>) => {
      setLoading(true);
      try {
        const activeStd = stdOverride ?? stdCoeffMap;
        const params: Record<string, unknown> = {
          _ts: Date.now(),
        };
        if (dateRange && dateRange[0] && dateRange[1]) {
          params.date_from = dateRange[0].format("YYYY-MM-DD");
          params.date_to = dateRange[1].format("YYYY-MM-DD");
        }
        if (workshopId !== undefined) params.workshop_id = workshopId;
        if (teamId !== undefined) params.team_id = teamId;
        if (orderNo.trim()) params.order_no = orderNo.trim();
        if (itemCode.trim()) params.item_code = itemCode.trim();
        if (createdByName.trim()) params.created_by_name = createdByName.trim();

        const raw = await productivityEntryService.listAll(params);
        const enriched: EnrichedEntry[] = raw.map((row) => {
          const d = coerceDay(row.production_date);
          const coe = activeStd.get(toCode(row.item_code));
          const computedStd = computeStandardQty(row.qty_actual, coe);
          return {
            ...row,
            _prod_ts: d ? d.valueOf() : 0,
            _std_coefficient: coe ?? null,
            qty_standard_product:
              computedStd ??
              (row.qty_standard_product != null
                ? Number(row.qty_standard_product)
                : null),
          };
        });

        enriched.sort((a, b) => {
          if (b._prod_ts !== a._prod_ts) return b._prod_ts - a._prod_ts;
          return Number(b.id) - Number(a.id);
        });
        setEntries(enriched);
        setCurrentPage(1);
      } catch (err) {
        notification.error({
          message: "Không thể tải dữ liệu năng suất",
          description: extractAxiosErrorMessage(err),
        });
      } finally {
        setLoading(false);
      }
    },
    [
      stdCoeffMap,
      dateRange,
      workshopId,
      teamId,
      orderNo,
      itemCode,
      createdByName,
    ],
  );

  useEffect(() => {
    loadMasterData()
      .then(({ nextStd }) => fetchEntries(nextStd))
      .catch((err) => {
        notification.error({
          message: "Không thể tải dữ liệu danh mục",
          description: extractAxiosErrorMessage(err),
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (workshops.length > 0 || teams.length > 0) {
      fetchEntries();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, workshopId, teamId, orderNo, itemCode, createdByName]);

  const filtered = useMemo(() => {
    const startTs = dateRange?.[0]?.startOf("day").valueOf() ?? null;
    const endTs = dateRange?.[1]?.endOf("day").valueOf() ?? null;
    const oq = orderNo.trim().toLowerCase();
    const iq = itemCode.trim().toLowerCase();
    const cq = createdByName.trim().toLowerCase();

    return entries.filter((r) => {
      if (startTs !== null && endTs !== null) {
        if (r._prod_ts < startTs || r._prod_ts > endTs) return false;
      }
      if (workshopId !== undefined && Number(r.workshop_id) !== Number(workshopId)) {
        return false;
      }
      if (teamId !== undefined && Number(r.team_id) !== Number(teamId)) {
        return false;
      }
      if (oq && !String(r.order_no ?? "").toLowerCase().includes(oq)) {
        return false;
      }
      if (iq && !String(r.item_code ?? "").toLowerCase().includes(iq)) {
        return false;
      }
      if (cq && !String(r.created_by_name ?? "").toLowerCase().includes(cq)) {
        return false;
      }
      return true;
    });
  }, [
    entries,
    dateRange,
    workshopId,
    teamId,
    orderNo,
    itemCode,
    createdByName,
  ]);

  const { stdMissingList, layoutIssueList } = useMemo(() => {
    const stdMissing: ProductivityIssueRow[] = [];
    const layoutIssues: ProductivityIssueRow[] = [];

    for (const r of filtered) {
      if (!Number.isFinite(Number(r._std_coefficient))) {
        stdMissing.push({
          item_code: r.item_code,
          _std_coefficient: r._std_coefficient,
          qty_actual: r.qty_actual,
          qty_layout_output: r.qty_layout_output,
        });
      }

      const key11 = toLayoutKey(r.item_code);
      const ratio = layoutRatioMap.get(key11);
      const saved =
        r.qty_layout_output == null ? NaN : Number(r.qty_layout_output);
      if (ratio === undefined || !Number.isFinite(Number(ratio))) {
        layoutIssues.push({
          item_code: r.item_code,
          layout_key11: key11,
          ratio: null,
          reason: "Thiếu hệ số layout",
          _std_coefficient: r._std_coefficient,
          qty_actual: r.qty_actual,
          qty_layout_output: r.qty_layout_output,
        });
      } else if (Number.isFinite(saved) && saved === 0) {
        layoutIssues.push({
          item_code: r.item_code,
          layout_key11: key11,
          ratio,
          reason: "SL theo SP Layout = 0",
          _std_coefficient: r._std_coefficient,
          qty_actual: r.qty_actual,
          qty_layout_output: r.qty_layout_output,
        });
      }
    }

    return { stdMissingList: stdMissing, layoutIssueList: layoutIssues };
  }, [filtered, layoutRatioMap]);

  const filteredTeams = useMemo(() => {
    if (workshopId === undefined) return teams;
    return teams.filter((t) => Number(t.workshop_id) === Number(workshopId));
  }, [teams, workshopId]);

  const computeRowCalcs = (row: EnrichedEntry) => {
    const qtyBySet = Number(row.qty_actual ?? 0);
    const coe = stdCoeffMap.get(toCode(row.item_code));
    const qtyStd = toIntOrNull(computeStandardQty(qtyBySet, coe));
    const layoutCalc = computeLayoutQtyRounded(
      qtyBySet,
      layoutRatioMap.get(toLayoutKey(row.item_code)),
    );
    return {
      qty_actual: qtyBySet,
      qty_standard_product: qtyStd,
      qty_layout_output: layoutCalc.value,
      layoutReason: layoutCalc.reason,
    };
  };

  const handleSaveOneCalcs = async (row: EnrichedEntry) => {
    const calc = computeRowCalcs(row);
    if (calc.layoutReason) {
      message.warning(
        `Mã ${row.item_code}: ${calc.layoutReason} (lưu giá trị rỗng cho Layout).`,
      );
    }
    try {
      await productivityEntryService.saveCalcs(row.id, {
        qty_actual: calc.qty_actual,
        qty_standard_product: calc.qty_standard_product,
        qty_layout_output: calc.qty_layout_output,
      });
      notification.success({ message: "Đã tính & lưu dòng dữ liệu" });
      await fetchEntries();
    } catch (err) {
      notification.error({
        message: "Lưu tính toán thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const saveAllEnabled = Boolean(dateRange && dateRange[0] && dateRange[1]);

  const handleSaveAllCalcs = async () => {
    if (!saveAllEnabled || filtered.length === 0) return;
    let warnCount = 0;
    const compact: SaveCalcsBulkRow[] = filtered.map((r) => {
      const calc = computeRowCalcs(r);
      if (calc.layoutReason) warnCount++;
      return {
        id: r.id,
        qty_actual: calc.qty_actual,
        qty_standard_product: calc.qty_standard_product,
        qty_layout_output: calc.qty_layout_output,
      };
    });

    if (warnCount > 0) {
      message.warning(
        `Có ${warnCount} dòng thiếu/lỗi hệ số layout (sẽ lưu qty_layout_output = null).`,
      );
    }

    setBulkProgress({ done: 0, total: compact.length });
    try {
      await productivityEntryService.saveCalcsBulkChunked(
        compact,
        300,
        (p) => setBulkProgress({ done: p.done, total: p.total }),
      );
      notification.success({
        message: `Đã tính & lưu hàng loạt ${compact.length} dòng`,
      });
      await fetchEntries();
    } catch (err) {
      notification.error({
        message: "Lưu hàng loạt thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setBulkProgress(null);
    }
  };

  const handleModalSubmit = async (payload: {
    production_date: string;
    workshop_id: number;
    team_id: number;
    order_no: string;
    item_code: string;
    qty_actual: number;
  }) => {
    setSubmitting(true);
    try {
      const body = {
        ...payload,
        created_by_name: user?.name || "",
      };
      if (editing) {
        await productivityEntryService.update(editing.id, body);
        notification.success({ message: "Cập nhật năng suất thành công" });
      } else {
        await productivityEntryService.create(body);
        notification.success({ message: "Thêm dữ liệu năng suất thành công" });
      }
      setModalOpen(false);
      await fetchEntries();
    } catch (err) {
      notification.error({
        message: "Lưu dữ liệu thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await productivityEntryService.remove(id);
      notification.success({ message: "Đã xoá bản ghi năng suất" });
      await fetchEntries();
    } catch (err) {
      notification.error({
        message: "Xoá bản ghi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const handleExportExcel = () => {
    if (!dateRange || !dateRange[0] || !dateRange[1]) {
      message.warning("Vui lòng chọn khoảng ngày trước khi xuất Excel.");
      return;
    }

    const fromYmd = dateRange[0].format("YYYYMMDD");
    const toYmd = dateRange[1].format("YYYYMMDD");
    const wSuffix = workshopId !== undefined ? `-W${workshopId}` : "";
    const tSuffix = teamId !== undefined ? `-T${teamId}` : "";
    const baseName = `Nang_suat_${fromYmd}_to_${toYmd}${wSuffix}${tSuffix}`;

    const exportRows = filtered.map((r) => {
      const wsName =
        r.workshop?.name || workshopMap.get(Number(r.workshop_id))?.name || "";
      const tmName = r.team?.name || teamMap.get(Number(r.team_id))?.name || "";
      return {
        ID: r.id,
        Ngày: r.production_date
          ? dayjs(r.production_date).format("YYYY-MM-DD")
          : "",
        Xưởng: wsName,
        Tổ: tmName,
        "Đơn hàng": r.order_no || "",
        "Mã hàng": r.item_code || "",
        "SL thực tế": Number(r.qty_actual ?? 0),
        "SL quy đổi bộ → cái":
          r.qty_actual_converted != null &&
          Number.isFinite(Number(r.qty_actual_converted))
            ? Math.round(Number(r.qty_actual_converted))
            : null,
        "SL theo SP chuẩn":
          r.qty_standard_product != null &&
          Number.isFinite(Number(r.qty_standard_product))
            ? Math.round(Number(r.qty_standard_product))
            : null,
        "SL theo SP Layout (hiển thị)":
          r.qty_layout_output != null &&
          Number.isFinite(Number(r.qty_layout_output))
            ? Math.round(Number(r.qty_layout_output))
            : null,
        "Người tạo": r.created_by_name || "",
        "Ngày tạo": r.created_at
          ? dayjs(r.created_at).format("YYYY-MM-DD HH:mm:ss")
          : "",
      };
    });

    try {
      const ws = XLSX.utils.json_to_sheet(exportRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Nang_suat");
      XLSX.writeFile(wb, `${baseName}.xlsx`);
    } catch {
      const headers = Object.keys(exportRows[0] || {});
      const csvLines = [
        headers.join(","),
        ...exportRows.map((row) =>
          headers
            .map((h) =>
              `"${String((row as Record<string, unknown>)[h] ?? "").replace(/"/g, '""')}"`,
            )
            .join(","),
        ),
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${baseName}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const columns: ColumnsType<EnrichedEntry> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Ngày",
      dataIndex: "production_date",
      width: 110,
      align: "center",
      render: (v: string) => (v ? dayjs(v).format("DD/MM/YYYY") : "—"),
    },
    {
      title: "Xưởng",
      key: "workshop",
      width: 140,
      render: (_, r) =>
        r.workshop?.name || workshopMap.get(Number(r.workshop_id))?.name || "—",
    },
    {
      title: "Tổ",
      key: "team",
      width: 150,
      render: (_, r) =>
        r.team?.name || teamMap.get(Number(r.team_id))?.name || "—",
    },
    { title: "Đơn hàng", dataIndex: "order_no", width: 130, align: "center" },
    { title: "Mã hàng", dataIndex: "item_code", width: 170 },
    {
      title: "SL thực tế",
      dataIndex: "qty_actual",
      width: 110,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL quy đổi bộ → cái",
      dataIndex: "qty_actual_converted",
      width: 150,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL theo SP chuẩn",
      dataIndex: "qty_standard_product",
      width: 140,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "SL theo SP Layout",
      dataIndex: "qty_layout_output",
      width: 140,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{fmtInt(v)}</span>
      ),
    },
    {
      title: "Người tạo",
      dataIndex: "created_by_name",
      width: 140,
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Ngày tạo",
      dataIndex: "created_at",
      width: 145,
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "—",
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      fixed: "right",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showCompute={canEdit}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmTitle="Xoá dòng năng suất này?"
          onCompute={() => handleSaveOneCalcs(record)}
          onEdit={() => {
            setEditing(record);
            setModalOpen(true);
          }}
          onDelete={() => handleDelete(record.id)}
        />
      ),
    },
  ];

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Dữ liệu năng suất"
        subtitle="Theo dõi sản lượng thực tế, quy đổi sản phẩm chuẩn và layout theo tổ sản xuất"
        actions={
          <Space wrap>
            <Button
              icon={<DownloadOutlined />}
              onClick={handleExportExcel}
              disabled={!saveAllEnabled || filtered.length === 0}
            >
              Xuất Excel
            </Button>
            {canEdit && (
              <Button
                icon={<CalculatorOutlined />}
                onClick={handleSaveAllCalcs}
                disabled={!saveAllEnabled || filtered.length === 0 || Boolean(bulkProgress)}
                loading={Boolean(bulkProgress)}
              >
                Lưu tính toán hàng loạt
              </Button>
            )}
            {canAdd && (
              <>
                <Button
                  icon={<UploadOutlined />}
                  onClick={() => setImportOpen(true)}
                >
                  Import Excel
                </Button>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditing(null);
                    setModalOpen(true);
                  }}
                >
                  Thêm mới
                </Button>
              </>
            )}
          </Space>
        }
      />

      {bulkProgress && (
        <Card className="vg-card" size="small">
          <div style={{ marginBottom: 4, fontSize: 13 }}>
            Đang lưu tính toán: {bulkProgress.done}/{bulkProgress.total} dòng
          </div>
          <Progress
            percent={Math.round(
              (bulkProgress.done / Math.max(1, bulkProgress.total)) * 100,
            )}
            status="active"
          />
        </Card>
      )}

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
              }}
              options={filteredTeams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Đơn hàng</span>
            <Input
              allowClear
              placeholder="Tìm đơn hàng"
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Mã hàng</span>
            <Input
              allowClear
              placeholder="Tìm mã hàng"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              style={{ width: 160 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Người tạo</span>
            <Input
              allowClear
              placeholder="Tìm người tạo"
              value={createdByName}
              onChange={(e) => setCreatedByName(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
          <Button
            icon={<ReloadOutlined />}
            onClick={() => fetchEntries()}
            loading={loading}
          >
            Tải lại
          </Button>
        </div>
      </Card>

      <ProductivityIssuesPanel
        stdMissingList={stdMissingList}
        layoutIssueList={layoutIssueList}
      />

      <Card className="vg-card" styles={{ body: { padding: 12 } }}>
        <Table<EnrichedEntry>
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          scroll={{ x: 1650 }}
          pagination={{
            current: currentPage,
            pageSize,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (t) => `Tổng ${t} bản ghi`,
            onChange: (p, ps) => {
              setCurrentPage(p);
              setPageSize(ps);
            },
          }}
        />
      </Card>

      <ProductivityModal
        open={modalOpen}
        editing={editing}
        workshops={workshops}
        teams={teams}
        submitting={submitting}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleModalSubmit}
      />

      <ImportExcelModal
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        onSuccess={() => {
          setImportOpen(false);
          fetchEntries();
        }}
      />
    </div>
  );
};

export default ProductivityPage;
