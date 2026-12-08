import React, { useMemo, useState } from "react";
import axios from "axios";
import { Alert, Button, Modal, Space, Table, Tag, Typography, Upload } from "antd";
import { showToast } from "@/utils/toast";
import type { UploadProps } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import * as XLSX from "xlsx";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { workshopService } from "@/services/workshopService";
import { teamService } from "@/services/teamService";
import { errorCodeService } from "@/services/errorCodeService";
import { stageService } from "@/services/stageService";
import {
  dataErrorService,
  type DataErrorBulkInsertErrorResponse,
  type DataErrorBulkInsertRowError,
} from "@/services/dataErrorService";
import { extractQlsxMutationError } from "@/utils/errors";
import {
  chunkArray,
  MAX_BULK_INSERT_BATCH_SIZE,
  validateImportFileSize,
} from "@/utils/requestLimits";
import { cleanTextKey } from "../utils/bundleConversion";

dayjs.extend(customParseFormat);

const { Dragger } = Upload;
const { Text } = Typography;

function viSlug(v: unknown): string {
  return String(v ?? "")
    .replace(/Đ/g, "D")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[/\\]/g, " ")
    .trim()
    .replace(/\s+/g, "_");
}

function plainText(v: unknown): string {
  return String(v ?? "")
    .replace(/Đ/g, "D")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const ALIASES: Record<string, string[]> = {
  ngay_sx: ["ngay_san_xuat", "ngay_sx", "ngay", "date", "production_date"],
  xuong: ["xuong", "xuong_name", "factory"],
  to_nhom: ["to_nhom", "to", "team"],
  don_hang: ["don_hang", "so_don", "order"],
  ma_hang: ["ma_hang", "item", "item_code", "ma"],
  sl_loi: ["sl_loi", "so_luong_loi", "loi", "sl_loi_", "so_luong", "sl"],
  ma_loi_1: ["ma_loi_1", "ma_loi1", "ma_loi_01"],
  ma_loi_2: ["ma_loi_2", "ma_loi2", "ma_loi_02"],
  ma_loi_3: ["ma_loi_3", "ma_loi3", "ma_loi_03"],
  cd_ps_1: ["cong_doan_ps_1", "cong_doan_1", "cd_ps_1", "ps_1"],
  cd_ps_2: ["cong_doan_ps_2", "cong_doan_2", "cd_ps_2", "ps_2"],
  cd_ps_3: ["cong_doan_ps_3", "cong_doan_3", "cd_ps_3", "ps_3"],
  huy: ["huy", "hang_huy", "huy_sl", "so_luong_huy", "huy_doi_voi_hang_huy"],
};

const REQUIRED_KEYS = [
  "ngay_sx",
  "xuong",
  "to_nhom",
  "don_hang",
  "ma_hang",
  "sl_loi",
];

function parseISODate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value).trim())) {
    const parsed = XLSX.SSF.parse_date_code(Number(value));
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, "0")}-${String(parsed.d).padStart(2, "0")}`;
    }
  }
  const s = String(value).trim().replace(/\./g, "/");
  const formats = [
    "D/M/YYYY",
    "DD/MM/YYYY",
    "D/M/YY",
    "DD/MM/YY",
    "YYYY/M/D",
    "YYYY-MM-DD",
    "M/D/YYYY",
  ];
  for (const fmt of formats) {
    const d = dayjs(s, fmt, true);
    if (d.isValid()) return d.format("YYYY-MM-DD");
  }
  const fallback = dayjs(s);
  return fallback.isValid() ? fallback.format("YYYY-MM-DD") : null;
}

interface ParsedErrorRow {
  __row: number;
  production_date: string;
  xuong: string;
  to_nhom: string;
  order_no: string;
  item_code: string;
  error_qty: number | null;
  error_code_1: string | null;
  error_stage_1: string | null;
  error_code_2: string | null;
  error_stage_2: string | null;
  error_code_3: string | null;
  error_stage_3: string | null;
  is_scrapped: boolean;
  errors: string[];
}

interface ImportExcelModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

export const ImportExcelModal: React.FC<ImportExcelModalProps> = ({
  open,
  onCancel,
  onSuccess,
}) => {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedErrorRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [serverErrorMessage, setServerErrorMessage] = useState<string | null>(null);
  const [serverRowErrors, setServerRowErrors] = useState<
    DataErrorBulkInsertRowError[]
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [importedRowNums, setImportedRowNums] = useState<Set<number>>(
    () => new Set(),
  );
  const [importProgress, setImportProgress] = useState<{
    batchIndex: number;
    batchTotal: number;
    done: number;
    total: number;
  } | null>(null);
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(20);

  const resetState = () => {
    setFileName("");
    setRows([]);
    setHeaderError(null);
    setServerErrorMessage(null);
    setServerRowErrors([]);
    setImportedRowNums(new Set());
    setImportProgress(null);
    setTablePage(1);
  };

  const handleFile = async (file: File) => {
    resetState();
    setFileName(file.name);
    const sizeErr = validateImportFileSize(file);
    if (sizeErr) {
      setHeaderError(sizeErr);
      return;
    }
    try {
      const isCsv = file.name.toLowerCase().endsWith(".csv");
      const wb = isCsv
        ? XLSX.read(await file.text(), { type: "string" })
        : XLSX.read(await file.arrayBuffer(), {
            type: "array",
            cellDates: false,
            raw: true,
          });

      const ws = wb.Sheets[wb.SheetNames[0]];
      if (!ws) {
        setHeaderError("Không tìm thấy sheet dữ liệu.");
        return;
      }

      const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        defval: "",
      });
      if (matrix.length === 0) {
        setHeaderError("Tệp trống.");
        return;
      }

      let headerRowIdx = -1;
      for (let r = 0; r < Math.min(5, matrix.length); r++) {
        const slugs = (matrix[r] || []).map(viSlug);
        let hit = 0;
        for (const reqKey of REQUIRED_KEYS) {
          if (ALIASES[reqKey].some((a) => slugs.includes(a))) hit++;
        }
        if (hit >= 4) {
          headerRowIdx = r;
          break;
        }
      }

      if (headerRowIdx === -1) {
        setHeaderError(
          "Không nhận diện được dòng tiêu đề (cần ít nhất 4 cột chuẩn như Ngày SX, Xưởng, Tổ/nhóm, Đơn hàng, Mã hàng, SL lỗi).",
        );
        return;
      }

      const top = matrix[headerRowIdx] || [];
      const sub = matrix[headerRowIdx + 1] || [];
      const hasSub = sub.some((c) => String(c ?? "").trim() !== "");
      const maxCols = Math.max(top.length, sub.length);

      const mergedHeaders: string[] = [];
      let curIdx = 0;
      for (let c = 0; c < maxCols; c++) {
        const subVal = String(sub[c] ?? "").trim();
        const topVal = String(top[c] ?? "").trim();
        const rawCell = subVal !== "" ? subVal : topVal;
        const s = viSlug(rawCell);

        if (/^ma_?loi_?1$/.test(s)) curIdx = 1;
        else if (/^ma_?loi_?2$/.test(s)) curIdx = 2;
        else if (/^ma_?loi_?3$/.test(s)) curIdx = 3;

        if (s === "cong_doan_ps" && curIdx > 0) {
          mergedHeaders.push(viSlug(`Công đoạn PS ${curIdx}`));
        } else {
          mergedHeaders.push(s);
        }
      }

      const colIndexByField: Record<string, number> = {};
      for (const [field, aliasList] of Object.entries(ALIASES)) {
        const idx = mergedHeaders.findIndex((h) => aliasList.includes(h));
        if (idx !== -1) colIndexByField[field] = idx;
      }

      const missingReq = REQUIRED_KEYS.filter(
        (k) => colIndexByField[k] === undefined,
      );
      if (missingReq.length > 0) {
        setHeaderError(`Thiếu cột bắt buộc: ${missingReq.join(", ")}`);
        return;
      }

      const dataStart = hasSub ? headerRowIdx + 2 : headerRowIdx + 1;
      const today = dayjs().format("YYYY-MM-DD");
      const parsed: ParsedErrorRow[] = [];

      const getVal = (line: unknown[], field: string): unknown => {
        const idx = colIndexByField[field];
        return idx !== undefined ? line[idx] : "";
      };

      for (let r = dataStart; r < matrix.length; r++) {
        const line = matrix[r] || [];
        if (line.every((c) => String(c ?? "").trim() === "")) continue;

        const errs: string[] = [];
        const prodDate = parseISODate(getVal(line, "ngay_sx"));
        if (!prodDate) errs.push("Ngày SX không hợp lệ");
        else if (prodDate > today) errs.push("Ngày SX ở tương lai");

        const xuong = cleanTextKey(getVal(line, "xuong"));
        const to_nhom = cleanTextKey(getVal(line, "to_nhom"));
        const order_no = cleanTextKey(getVal(line, "don_hang"));
        const item_code = cleanTextKey(getVal(line, "ma_hang"));

        if (!xuong) errs.push("Thiếu Xưởng");
        if (!to_nhom) errs.push("Thiếu Tổ/nhóm");
        if (!order_no) errs.push("Thiếu Đơn hàng");
        if (!item_code) errs.push("Thiếu Mã hàng");

        const slRaw = String(getVal(line, "sl_loi") ?? "").trim();
        const slNum = slRaw !== "" ? Number(slRaw) : NaN;
        if (
          slRaw === "" ||
          !Number.isFinite(slNum) ||
          !Number.isInteger(slNum) ||
          slNum < 0
        ) {
          errs.push("SL lỗi phải là số nguyên không âm");
        }

        const huyRaw = String(getVal(line, "huy") ?? "").trim();
        const huyPlain = plainText(huyRaw);
        if (huyRaw !== "" && huyPlain !== "huy") {
          errs.push(`Cột Hủy không hợp lệ ('${huyRaw}')`);
        }

        const c1 = cleanTextKey(getVal(line, "ma_loi_1")) || null;
        const s1 = cleanTextKey(getVal(line, "cd_ps_1")) || null;
        const c2 = cleanTextKey(getVal(line, "ma_loi_2")) || null;
        const s2 = cleanTextKey(getVal(line, "cd_ps_2")) || null;
        const c3 = cleanTextKey(getVal(line, "ma_loi_3")) || null;
        const s3 = cleanTextKey(getVal(line, "cd_ps_3")) || null;

        const pairs: Array<{ code: string | null; stage: string | null; idx: number }> = [
          { code: c1, stage: s1, idx: 1 },
          { code: c2, stage: s2, idx: 2 },
          { code: c3, stage: s3, idx: 3 },
        ];

        const seenCodes = new Set<string>();
        const seenPairs = new Set<string>();

        for (const p of pairs) {
          if (p.stage && !p.code) {
            errs.push(`Có Công đoạn PS ${p.idx} nhưng thiếu Mã lỗi ${p.idx}`);
          }
          if (p.code) {
            const ck = p.code.toUpperCase();
            if (seenCodes.has(ck)) {
              errs.push(`Trùng mã lỗi '${p.code}' trong cùng dòng`);
            }
            seenCodes.add(ck);

            const pk = `${viSlug(p.stage || "")}__${ck}`;
            if (seenPairs.has(pk)) {
              errs.push(`Trùng cặp (Công đoạn, Mã lỗi) trong cùng dòng`);
            }
            seenPairs.add(pk);
          }
        }

        parsed.push({
          __row: r + 1,
          production_date: prodDate || "",
          xuong,
          to_nhom,
          order_no,
          item_code,
          error_qty: Number.isFinite(slNum) ? slNum : null,
          error_code_1: c1,
          error_stage_1: s1,
          error_code_2: c2,
          error_stage_2: s2,
          error_code_3: c3,
          error_stage_3: s3,
          is_scrapped: huyPlain === "huy",
          errors: errs,
        });
      }

      setRows(parsed);
    } catch (err) {
      setHeaderError(
        `Không đọc được tệp: ${extractQlsxMutationError(err, "File không hợp lệ")}`,
      );
    }
  };

  const invalidCount = useMemo(
    () => rows.filter((r) => r.errors.length > 0).length,
    [rows],
  );

  const handleConfirm = async () => {
    if (rows.length === 0 || invalidCount > 0 || headerError) return;
    setSubmitting(true);
    setServerErrorMessage(null);
    setServerRowErrors([]);
    try {
      const [workshops, teams, errorCodes, stages] = await Promise.all([
        workshopService.listAll(),
        teamService.listAll(),
        errorCodeService.listAll(),
        stageService.listAll(),
      ]);

      const errorCodeSet = new Set(
        errorCodes.map((e) => String(e.code ?? "").trim().toUpperCase()),
      );
      const stageCodeSet = new Set(
        stages.map((s) => String(s.code ?? "").trim().toUpperCase()),
      );

      const resolveWorkshop = (text: string) => {
        const slug = viSlug(text);
        return (
          workshops.find((w) => viSlug(w.code) === slug) ||
          workshops.find((w) => viSlug(w.name) === slug)
        );
      };

      const resolveTeam = (wid: string, text: string) => {
        const slug = viSlug(text);
        const scoped = teams.filter((t) => String(t.workshop_id) === String(wid));
        return (
          scoped.find((t) => viSlug(t.code) === slug) ||
          scoped.find((t) => viSlug(t.name) === slug)
        );
      };

      const precheckByRow = new Map<number, string[]>();
      const pushRowErr = (rowNum: number, msg: string) => {
        const list = precheckByRow.get(rowNum) ?? [];
        list.push(msg);
        precheckByRow.set(rowNum, list);
      };
      const payloadRows: Record<string, unknown>[] = [];

      for (const r of rows) {
        const ws = resolveWorkshop(r.xuong);
        if (!ws) {
          pushRowErr(r.__row, `Không tìm thấy Xưởng '${r.xuong}'`);
          continue;
        }
        const tm = resolveTeam(ws.id, r.to_nhom);
        if (!tm) {
          pushRowErr(
            r.__row,
            `Không tìm thấy Tổ '${r.to_nhom}' thuộc xưởng '${ws.name}'`,
          );
          continue;
        }

        const codes = [r.error_code_1, r.error_code_2, r.error_code_3];
        const stageList = [r.error_stage_1, r.error_stage_2, r.error_stage_3];

        let codeBad = false;
        codes.forEach((c, i) => {
          if (c && !errorCodeSet.has(c.trim().toUpperCase())) {
            pushRowErr(r.__row, `Mã lỗi ${i + 1} '${c}' không tồn tại`);
            codeBad = true;
          }
        });
        stageList.forEach((s, i) => {
          if (s && !stageCodeSet.has(s.trim().toUpperCase())) {
            pushRowErr(r.__row, `Công đoạn PS ${i + 1} '${s}' không tồn tại`);
            codeBad = true;
          }
        });
        if (codeBad) continue;

        payloadRows.push({
          __row: r.__row,
          production_date: r.production_date,
          workshop_id: ws.id,
          team_id: tm.id,
          order_no: r.order_no,
          item_code: r.item_code,
          error_qty: Math.trunc(Number(r.error_qty ?? 0)),
          error_code_1: r.error_code_1,
          error_stage_1: r.error_stage_1,
          error_code_2: r.error_code_2,
          error_stage_2: r.error_stage_2,
          error_code_3: r.error_code_3,
          error_stage_3: r.error_stage_3,
          is_scrapped: Boolean(r.is_scrapped),
        });
      }

      if (precheckByRow.size > 0) {
        const rowErrList: DataErrorBulkInsertRowError[] = Array.from(
          precheckByRow.entries(),
        ).map(([row, errors]) => ({ row, errors }));
        setServerErrorMessage("Dữ liệu không khớp danh mục hệ thống");
        setServerRowErrors(rowErrList);
        setRows((prev) =>
          prev.map((row) => {
            const matched = precheckByRow.get(row.__row);
            if (!matched || matched.length === 0) return row;
            return {
              ...row,
              errors: Array.from(new Set([...row.errors, ...matched])),
            };
          }),
        );
        showToast.error({
          message: "Dữ liệu không khớp danh mục hệ thống",
          description: `Có ${rowErrList.length} dòng không khớp danh mục. Vui lòng xem chi tiết bên dưới.`,
        });
        return;
      }

      const pendingPayload = payloadRows.filter(
        (r) => !importedRowNums.has(Number(r.__row)),
      );
      if (pendingPayload.length === 0) {
        showToast.success({
          message: "Tất cả các dòng đã được import trước đó.",
        });
        resetState();
        onSuccess();
        return;
      }

      let totalInserted = 0;
      const batches = chunkArray(pendingPayload, MAX_BULK_INSERT_BATCH_SIZE);
      const nextImported = new Set(importedRowNums);
      try {
        for (let i = 0; i < batches.length; i++) {
          const batch = batches[i];
          setImportProgress({
            batchIndex: i + 1,
            batchTotal: batches.length,
            done: totalInserted,
            total: pendingPayload.length,
          });
          const { data } = await dataErrorService.bulkInsert(batch);
          for (const item of batch) {
            nextImported.add(Number(item.__row));
          }
          setImportedRowNums(new Set(nextImported));
          totalInserted += data?.inserted_count ?? batch.length;
        }
      } catch (batchErr) {
        const remainingCount = pendingPayload.length - totalInserted;
        if (totalInserted > 0) {
          showToast.warning({
            message: `Đã nhập ${totalInserted} dòng thành công, còn ${remainingCount} dòng chưa nhập do lỗi ở lô tiếp theo.`,
          });
        }
        throw batchErr;
      } finally {
        setImportProgress(null);
      }
      showToast.success({
        message: "Import dữ liệu lỗi thành công",
        description: `Đã nhập ${nextImported.size} dòng (${batches.length} lô).`,
      });
      resetState();
      onSuccess();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 422) {
        const respData = err.response.data as
          | DataErrorBulkInsertErrorResponse
          | undefined;
        const rowErrs = Array.isArray(respData?.errors) ? respData.errors : [];
        const errMsg =
          respData?.message || "File import có lỗi, vui lòng kiểm tra chi tiết.";
        setServerErrorMessage(errMsg);
        setServerRowErrors(rowErrs);
        if (rowErrs.length > 0) {
          const errorByRow = new Map<number, string[]>();
          for (const item of rowErrs) {
            const list = Array.isArray(item.errors) ? item.errors : [];
            const existing = errorByRow.get(item.row) ?? [];
            errorByRow.set(item.row, [...existing, ...list]);
          }
          setRows((prev) =>
            prev.map((row) => {
              const matched = errorByRow.get(row.__row);
              if (!matched || matched.length === 0) return row;
              return {
                ...row,
                errors: Array.from(new Set([...row.errors, ...matched])),
              };
            }),
          );
        }
        showToast.error({
          message: "Import dữ liệu lỗi thất bại",
          description: errMsg,
        });
      } else {
        showToast.error({
          message: "Import dữ liệu lỗi thất bại",
          description: extractQlsxMutationError(err),
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const uploadProps: UploadProps = {
    accept: ".xlsx,.xls,.csv",
    multiple: false,
    showUploadList: false,
    beforeUpload: (file) => {
      handleFile(file);
      return false;
    },
  };

  return (
    <Modal
      title="Import dữ liệu đầu vào lỗi (Excel / CSV)"
      open={open}
      onCancel={() => {
        resetState();
        onCancel();
      }}
      width={1060}
      footer={
        <Space>
          <Button
            onClick={() => {
              resetState();
              onCancel();
            }}
          >
            Đóng
          </Button>
          <Button
            type="primary"
            loading={submitting}
            disabled={rows.length === 0 || invalidCount > 0 || Boolean(headerError)}
            onClick={handleConfirm}
          >
            {submitting && importProgress
              ? `Đang import lô ${importProgress.batchIndex}/${importProgress.batchTotal} (${importProgress.done}/${importProgress.total})...`
              : importedRowNums.size > 0
                ? `Import tiếp (${rows.length - importedRowNums.size}/${rows.length} dòng)`
                : `Import (${rows.length} dòng)`}
          </Button>
        </Space>
      }
      destroyOnClose
    >
      <Space direction="vertical" size={14} style={{ width: "100%" }}>
        <Dragger {...uploadProps}>
          <p className="ant-upload-drag-icon">
            <InboxOutlined style={{ color: "#0e6481" }} />
          </p>
          <p className="ant-upload-text">
            Kéo thả hoặc bấm để chọn tệp Excel / CSV
          </p>
          <p className="ant-upload-hint">
            Hỗ trợ tiêu đề gộp 2 dòng, tối đa 3 cặp Mã lỗi / Công đoạn PS và cột Hủy
          </p>
        </Dragger>

        {fileName && (
          <Text type="secondary">
            Tệp: <Text strong>{fileName}</Text> ({rows.length} dòng —{" "}
            <Text type={invalidCount > 0 ? "danger" : "success"}>
              {invalidCount} dòng lỗi
            </Text>
            {rows.length > 800 ? " · Hiển thị trước 800 dòng đầu" : ""})
          </Text>
        )}

        {headerError && <Alert type="error" showIcon message={headerError} />}

        {(serverErrorMessage || serverRowErrors.length > 0) && (
          <Alert
            type="error"
            showIcon
            message={
              serverErrorMessage ||
              "File import có lỗi, vui lòng kiểm tra chi tiết."
            }
            description={
              serverRowErrors.length > 0 ? (
                <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 4 }}>
                  {serverRowErrors.map((item) => (
                    <div key={item.row} style={{ marginBottom: 6 }}>
                      <Text strong>Dòng {item.row}:</Text>
                      <ul style={{ margin: "2px 0 0 18px", padding: 0 }}>
                        {(item.errors || []).map((msg, idx) => (
                          <li key={idx}>{msg}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : undefined
            }
          />
        )}

        {rows.length > 0 && (
          <Table<ParsedErrorRow>
            rowKey="__row"
            size="small"
            dataSource={rows.slice(0, 800)}
            scroll={{ x: 1160, y: 340 }}
            pagination={{
              current: tablePage,
              pageSize: tablePageSize,
              showSizeChanger: true,
              onChange: (p, ps) => {
                setTablePage(p);
                setTablePageSize(ps);
              },
            }}
            columns={[
              {
                title: "STT",
                key: "stt",
                width: 60,
                align: "center",
                render: (_, __, idx) => (tablePage - 1) * tablePageSize + idx + 1,
              },
              { title: "Dòng", dataIndex: "__row", width: 64, align: "center" },
              {
                title: "Ngày SX",
                dataIndex: "production_date",
                width: 105,
                align: "center",
              },
              { title: "Xưởng", dataIndex: "xuong", width: 90, align: "center" },
              { title: "Tổ", dataIndex: "to_nhom", width: 90, align: "center" },
              { title: "Đơn hàng", dataIndex: "order_no", width: 120, align: "center" },
              { title: "Mã hàng", dataIndex: "item_code", width: 150, align: "center" },
              {
                title: "SL lỗi",
                dataIndex: "error_qty",
                width: 80,
                align: "center",
              },
              { title: "Mã lỗi 1", dataIndex: "error_code_1", width: 85, align: "center" },
              { title: "CĐ PS 1", dataIndex: "error_stage_1", width: 85, align: "center" },
              {
                title: "Hủy",
                dataIndex: "is_scrapped",
                width: 65,
                align: "center",
                render: (v: boolean) => (v ? <Tag color="red">Hủy</Tag> : "—"),
              },
              {
                title: "Kiểm tra",
                key: "status",
                align: "left",
                render: (_, rec) =>
                  rec.errors.length === 0 ? (
                    <Tag color="green">Hợp lệ</Tag>
                  ) : (
                    <div
                      style={{
                        color: "#cf1322",
                        fontSize: 12.5,
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      {rec.errors.map((errMsg, idx) => (
                        <div key={idx}>• {errMsg}</div>
                      ))}
                    </div>
                  ),
              },
            ]}
          />
        )}
      </Space>
    </Modal>
  );
};
