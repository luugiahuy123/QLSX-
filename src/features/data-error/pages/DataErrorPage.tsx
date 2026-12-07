import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  CalculatorOutlined,
  ClearOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { AlertTriangle } from "lucide-react";
import dayjs, { type Dayjs } from "dayjs";
import utc from "dayjs/plugin/utc";
import * as XLSX from "xlsx";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { stageService } from "@/services/stageService";
import {
  dataErrorService,
  type DataErrorQueryParams,
} from "@/services/dataErrorService";
import type { DataErrorRecord, Stage, Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { PageHeader } from "@/components/common/PageHeader";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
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
  if (v === null || v === undefined || v === "") return "—";
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n).toLocaleString("vi-VN") : "—";
}

function toNumberOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export const DataErrorPage: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canView = hasPermission("data-errors.view");
  const canAdd = hasPermission("data-errors.create");
  const canEdit = hasPermission("data-errors.update");
  const canDelete = hasPermission("data-errors.delete");
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<DataErrorRecord>();

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);

  const [orderNo, setOrderNo] = useState("");
  const [itemCode, setItemCode] = useState("");
  const [workshopId, setWorkshopId] = useState<string | undefined>();
  const [teamId, setTeamId] = useState<string | undefined>();
  const [dateFrom, setDateFrom] = useState<Dayjs | null>(null);
  const [dateTo, setDateTo] = useState<Dayjs | null>(null);

  const [rows, setRows] = useState<DataErrorRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [recalcLoading, setRecalcLoading] = useState(false);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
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

  const buildFilterParams = useCallback((): DataErrorQueryParams => {
    const p: DataErrorQueryParams = {};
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
      filterOverride?: DataErrorQueryParams,
    ) => {
      if (!canView) return;
      setLoading(true);
      try {
        const filters = filterOverride ?? buildFilterParams();
        const { data } = await dataErrorService.list({
          ...filters,
          page: targetPage,
          per_page: targetSize,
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
        showToast.error({
          message: "Không thể tải dữ liệu lỗi",
          description: extractQlsxMutationError(err),
        });
      } finally {
        setLoading(false);
      }
    },
    [canView, page, pageSize, buildFilterParams],
  );

  useEffect(() => {
    if (!canView) return;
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
  }, [canView]);

  const filteredTeams = useMemo(() => {
    if (!workshopId) return [];
    return teams.filter((t) => String(t.workshop_id) === String(workshopId));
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

  const handleDelete = async (id: string) => {
    try {
      await dataErrorService.remove(id);
      showToast.success({ message: "Đã xoá bản ghi lỗi" });
      await fetchRows(page, pageSize);
    } catch (err) {
      showToast.error({
        message: "Xoá bản ghi thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleRecalculate = () => {
    const filters = buildFilterParams();
    const hasFilter = Object.keys(filters).length > 0;
    Modal.confirm({
      title: hasFilter
        ? "Tính lại SL quy đổi theo bộ lọc"
        : "Cảnh báo: Tính lại toàn bộ dữ liệu lỗi",
      content: hasFilter
        ? "Hệ thống sẽ tính lại số lượng lỗi quy đổi bộ → cái cho các bản ghi khớp bộ lọc hiện tại. Tiếp tục?"
        : "Bạn chưa chọn bộ lọc nào. Hệ thống sẽ tính lại số lượng lỗi quy đổi cho TOÀN BỘ dữ liệu lỗi lịch sử. Thao tác này có thể mất thời gian, bạn chắc chắn muốn tiếp tục?",
      okText: "Thực hiện",
      okButtonProps: hasFilter ? undefined : { danger: true },
      cancelText: "Huỷ",
      async onOk() {
        setRecalcLoading(true);
        try {
          const { data } = await dataErrorService.recalculateConvertedQty(filters);
          showToast.success({
            message: data?.message || "Đã tính lại SL quy đổi",
          });
          await fetchRows(page, pageSize);
        } catch (err) {
          showToast.error({
            message: "Tính lại thất bại",
            description: extractQlsxMutationError(err),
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
        "SL lỗi quy đổi bộ → cái": toNumberOrNull(r.error_qty_converted),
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
      showToast.error({
        message: "Xuất Excel thất bại",
        description: extractQlsxMutationError(err),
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
      render: (v: string | null, r) => {
        if (!v) return "—";
        return r.error_type_1 ? <Tooltip title={r.error_type_1}>{v}</Tooltip> : v;
      },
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
      render: (v: string | null, r) => {
        if (!v) return "—";
        return r.error_type_2 ? <Tooltip title={r.error_type_2}>{v}</Tooltip> : v;
      },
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
      render: (v: string | null, r) => {
        if (!v) return "—";
        return r.error_type_3 ? <Tooltip title={r.error_type_3}>{v}</Tooltip> : v;
      },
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
  ];

  if (!canView) {
    return (
      <div className="vg-page-shell">
        <PageHeader
          title="Dữ liệu đầu vào lỗi"
          subtitle="Quản lý phát sinh lỗi sản xuất theo công đoạn, quy đổi bộ → cái và hàng hủy"
          icon={<AlertTriangle size={20} />}
        />
        <Card className="vg-card">
          <Alert
            type="warning"
            showIcon
            message="Bạn không có quyền xem dữ liệu lỗi sản xuất (DATA-ERRORS.VIEW)."
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Dữ liệu đầu vào lỗi"
        subtitle="Quản lý phát sinh lỗi sản xuất theo công đoạn, quy đổi bộ → cái và hàng hủy"
        icon={<AlertTriangle size={20} />}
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
          onRow={getRowProps}
          scroll={{ x: 2200 }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: ["20", "50", "100", "200", "500"],
            showTotal: (t) => `Tổng ${t} bản ghi`,
            onChange: (nextPage, nextSize) => {
              const resolvedPage = nextSize !== pageSize ? 1 : nextPage;
              setPageSize(nextSize);
              fetchRows(resolvedPage, nextSize);
            },
          }}
        />
      </Card>

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={(record) => [
          ...(canEdit
            ? [
                {
                  key: "edit",
                  label: "Chỉnh sửa",
                  icon: <EditOutlined style={{ color: "#0e6481" }} />,
                  onClick: () => {
                    setEditing(record);
                    setModalOpen(true);
                  },
                },
              ]
            : []),
          ...(canDelete
            ? [
                {
                  key: "delete",
                  label: "Xoá",
                  icon: <DeleteOutlined />,
                  danger: true,
                  dividerBefore: canEdit,
                  confirm: { title: "Xoá bản ghi lỗi này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
      />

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
