import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CalculatorOutlined,
  ClearOutlined,
  DownloadOutlined,
  PlusOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import * as XLSX from "xlsx";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { stageService } from "@/services/stageService";
import { dataErrorService } from "@/services/dataErrorService";
import type { DataErrorRecord, Stage, Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { TableActionButtons } from "@/components/common/TableActionButtons";
import { DateErrorModal } from "../components/DateErrorModal";
import { ImportExcelModal } from "../components/ImportExcelModal";

dayjs.extend(utc);

function formatDate(v?: string | null): string {
  if (!v) return "—";
  const s = String(v);
  const d = s.endsWith("Z") ? dayjs.utc(s).local() : dayjs(s);
  return d.isValid() ? d.format("DD/MM/YYYY") : s;
}

function formatNumber(v: unknown): string {
  if (v === null || v === undefined || v === "") return "0";
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n).toLocaleString("vi-VN") : "0";
}

export const DataErrorPage: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("ERROR-ADD");
  const canEdit = hasPermission("ERROR-EDIT");
  const canDelete = hasPermission("ERROR-DELETE");

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);

  const [orderNo, setOrderNo] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [workshopId, setWorkshopId] = useState<number | undefined>();
  const [teamId, setTeamId] = useState<number | undefined>();
  const [dateFrom, setDateFrom] = useState<Dayjs | null>(null);
  const [dateTo, setDateTo] = useState<Dayjs | null>(null);

  const [rows, setRows] = useState<DataErrorRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [recalcLoading, setRecalcLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DataErrorRecord | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const stageNameByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of stages) {
      if (s.code) map.set(String(s.code).trim().toUpperCase(), s.name);
    }
    return map;
  }, [stages]);

  const stageLabel = useCallback(
    (code?: string | null) => {
      if (!code) return "—";
      const upper = String(code).trim().toUpperCase();
      return stageNameByCode.get(upper) || code;
    },
    [stageNameByCode],
  );

  const buildFilterParams = useCallback(() => {
    const p: Record<string, unknown> = {};
    if (orderNo.trim()) p.order_no = orderNo.trim();
    if (itemCode.trim()) p.item_code = itemCode.trim();
    if (workshopId !== undefined) p.workshop_id = workshopId;
    if (teamId !== undefined) p.team_id = teamId;
    if (dateFrom) p.date_from = dateFrom.format("YYYY-MM-DD");
    if (dateTo) p.date_to = dateTo.format("YYYY-MM-DD");
    return p;
  }, [orderNo, itemCode, workshopId, teamId, dateFrom, dateTo]);

  const fetchRows = useCallback(
    async (
      targetPage = page,
      targetSize = pageSize,
      filterOverride?: Record<string, unknown>,
    ) => {
      setLoading(true);
      try {
        const filters = filterOverride ?? buildFilterParams();
        const { data } = await dataErrorService.list({
          ...filters,
          page: targetPage,
          per_page: targetSize,
          _ts: Date.now(),
        });

        if (Array.isArray(data)) {
          setRows(data);
          setTotal(data.length);
          setPage(targetPage);
        } else {
          const list = Array.isArray(data?.data) ? data.data : [];
          const totalVal = Number(data?.total ?? data?.meta?.total ?? list.length);
          const currentVal = Number(
            data?.current_page ?? data?.meta?.current_page ?? targetPage,
          );
          const lastVal = Number(
            data?.last_page ??
              data?.meta?.last_page ??
              Math.max(1, Math.ceil(totalVal / targetSize)),
          );

          if (list.length === 0 && totalVal > 0 && currentVal > lastVal) {
            await fetchRows(lastVal, targetSize, filters);
            return;
          }

          setRows(list);
          setTotal(totalVal);
          setPage(currentVal);
        }
      } catch (err) {
        notification.error({
          message: "Không thể tải dữ liệu lỗi",
          description: extractAxiosErrorMessage(err),
        });
      } finally {
        setLoading(false);
      }
    },
    [page, pageSize, buildFilterParams],
  );

  useEffect(() => {
    Promise.all([
      workshopService.listAll(),
      teamService.listAll(),
      stageService.listAll(),
    ])
      .then(([ws, tm, st]) => {
        setWorkshops(ws);
        setTeams(tm);
        setStages(st);
      })
      .catch(() => {});

    fetchRows(1, pageSize, {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredTeams = useMemo(() => {
    if (!workshopId) return [];
    return teams.filter((t) => Number(t.workshop_id) === Number(workshopId));
  }, [teams, workshopId]);

  const handleSearch = () => {
    fetchRows(1, pageSize);
  };

  const handleReset = () => {
    setOrderNo("");
    setItemCode("");
    setWorkshopId(undefined);
    setTeamId(undefined);
    setDateFrom(null);
    setDateTo(null);
    fetchRows(1, pageSize, {});
  };

  const handleDelete = async (id: number) => {
    try {
      await dataErrorService.remove(id);
      notification.success({ message: "Đã xoá bản ghi lỗi" });
      await fetchRows(page, pageSize);
    } catch (err) {
      notification.error({
        message: "Xoá bản ghi thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const handleRecalculate = () => {
    Modal.confirm({
      title: "Tính lại SL quy đổi",
      content:
        "Hệ thống sẽ tính lại số lượng lỗi quy đổi bộ → cái cho các bản ghi khớp bộ lọc hiện tại. Tiếp tục?",
      okText: "Thực hiện",
      cancelText: "Huỷ",
      async onOk() {
        setRecalcLoading(true);
        try {
          await dataErrorService.recalculateConvertedQty(buildFilterParams());
          notification.success({ message: "Đã tính lại SL quy đổi" });
          await fetchRows(page, pageSize);
        } catch (err) {
          notification.error({
            message: "Tính lại thất bại",
            description: extractAxiosErrorMessage(err),
          });
        } finally {
          setRecalcLoading(false);
        }
      },
    });
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const allRows = await dataErrorService.listAll({
        ...buildFilterParams(),
        per_page: 500,
      });

      const exportData = allRows.map((r, idx) => ({
        STT: idx + 1,
        "Ngày sản xuất": formatDate(r.production_date),
        Xưởng: r.workshop?.name
          ? `${r.workshop.name} (${r.workshop.code})`
          : r.workshop?.code || "",
        "Tổ/nhóm": r.team?.name
          ? `${r.team.name} (${r.team.code})`
          : r.team?.code || "",
        "Đơn hàng": r.order_no || "",
        "Mã hàng": r.item_code || "",
        "SL lỗi": r.error_qty ?? 0,
        "SL lỗi quy đổi bộ → cái": r.error_qty_converted ?? 0,
        "Mã lỗi 1": r.error_code_1 || "",
        "Công đoạn PS 1": r.error_stage_1 ? stageLabel(r.error_stage_1) : "",
        "Mã lỗi 2": r.error_code_2 || "",
        "Công đoạn PS 2": r.error_stage_2 ? stageLabel(r.error_stage_2) : "",
        "Mã lỗi 3": r.error_code_3 || "",
        "Công đoạn PS 3": r.error_stage_3 ? stageLabel(r.error_stage_3) : "",
        Hủy: r.is_scrapped ? "Hủy" : "",
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "DataError");
      XLSX.writeFile(
        wb,
        `du-lieu-loi-${dayjs().format("YYYYMMDD-HHmmss")}.xlsx`,
      );
    } catch (err) {
      notification.error({
        message: "Xuất Excel thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnsType<DataErrorRecord> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      render: (_, __, idx) => (page - 1) * pageSize + idx + 1,
    },
    {
      title: "Ngày sản xuất",
      dataIndex: "production_date",
      width: 120,
      align: "center",
      render: (v: string) => formatDate(v),
    },
    {
      title: "Xưởng",
      key: "workshop",
      width: 160,
      render: (_, r) => r.workshop?.name || "—",
    },
    {
      title: "Tổ/nhóm",
      key: "team",
      width: 160,
      render: (_, r) => r.team?.name || "—",
    },
    { title: "Đơn hàng", dataIndex: "order_no", width: 130, align: "center" },
    { title: "Mã hàng", dataIndex: "item_code", width: 170 },
    {
      title: "SL lỗi",
      dataIndex: "error_qty",
      width: 100,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatNumber(v)}</span>
      ),
    },
    {
      title: "SL lỗi quy đổi",
      dataIndex: "error_qty_converted",
      width: 125,
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatNumber(v)}</span>
      ),
    },
    {
      title: "Mã lỗi 1",
      dataIndex: "error_code_1",
      width: 100,
      align: "center",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Công đoạn PS 1",
      dataIndex: "error_stage_1",
      width: 150,
      render: (v: string | null) => stageLabel(v),
    },
    {
      title: "Mã lỗi 2",
      dataIndex: "error_code_2",
      width: 100,
      align: "center",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Công đoạn PS 2",
      dataIndex: "error_stage_2",
      width: 150,
      render: (v: string | null) => stageLabel(v),
    },
    {
      title: "Mã lỗi 3",
      dataIndex: "error_code_3",
      width: 100,
      align: "center",
      render: (v: string | null) => v || "—",
    },
    {
      title: "Công đoạn PS 3",
      dataIndex: "error_stage_3",
      width: 150,
      render: (v: string | null) => stageLabel(v),
    },
    {
      title: "Hủy",
      dataIndex: "is_scrapped",
      width: 85,
      align: "center",
      render: (v: unknown) => (v ? <Tag color="red">Hủy</Tag> : "—"),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 110,
      align: "center",
      fixed: "right",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmTitle="Xoá bản ghi lỗi này?"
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
        title="Dữ liệu đầu vào lỗi"
        subtitle="Quản lý phát sinh lỗi sản xuất theo công đoạn, quy đổi bộ → cái và hàng hủy"
        actions={
          <Space wrap>
            <Button
              icon={<DownloadOutlined />}
              loading={exporting}
              onClick={handleExport}
            >
              Xuất Excel
            </Button>
            {canEdit && (
              <Button
                icon={<CalculatorOutlined />}
                loading={recalcLoading}
                onClick={handleRecalculate}
              >
                Tính lại SL quy đổi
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

      <Card className="vg-card" size="small">
        <div className="vg-filter-bar">
          <div className="vg-filter-field">
            <span className="vg-filter-label">Đơn hàng</span>
            <Input
              allowClear
              placeholder="Đơn hàng"
              value={orderNo}
              onChange={(e) => setOrderNo(e.target.value)}
              style={{ width: 150 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Mã hàng</span>
            <Input
              allowClear
              placeholder="Mã hàng"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              style={{ width: 160 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Xưởng</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Chọn xưởng"
              value={workshopId}
              onChange={(wid) => {
                setWorkshopId(wid);
                setTeamId(undefined);
              }}
              options={workshops.map((w) => ({
                label: `${w.name} (${w.code})`,
                value: w.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Tổ/nhóm</span>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              disabled={!workshopId}
              placeholder="Chọn tổ"
              value={teamId}
              onChange={(tid) => setTeamId(tid)}
              options={filteredTeams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
              }))}
              style={{ width: 180 }}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Từ ngày</span>
            <DatePicker
              format="DD/MM/YYYY"
              value={dateFrom}
              onChange={(v) => setDateFrom(v)}
            />
          </div>
          <div className="vg-filter-field">
            <span className="vg-filter-label">Đến ngày</span>
            <DatePicker
              format="DD/MM/YYYY"
              value={dateTo}
              onChange={(v) => setDateTo(v)}
            />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>
            Lọc
          </Button>
          <Button icon={<ClearOutlined />} onClick={handleReset}>
            Xoá lọc
          </Button>
        </div>
      </Card>

      <Card className="vg-card" styles={{ body: { padding: 12 } }}>
        <Table<DataErrorRecord>
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          scroll={{ x: 2200 }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ["10", "20", "50", "100"],
            showTotal: (t) => `Tổng ${t} bản ghi`,
            onChange: (nextPage, nextSize) => {
              setPageSize(nextSize);
              fetchRows(nextPage, nextSize);
            },
          }}
        />
      </Card>

      <DateErrorModal
        open={modalOpen}
        editing={editing}
        onCancel={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchRows(page, pageSize);
        }}
      />

      <ImportExcelModal
        open={importOpen}
        onCancel={() => setImportOpen(false)}
        onSuccess={() => {
          setImportOpen(false);
          fetchRows(1, pageSize);
        }}
      />
    </div>
  );
};

export default DataErrorPage;
