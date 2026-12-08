import React, { useMemo, useState } from "react";
import axios from "axios";
import { Alert, Button, Modal, Space, Table, Tag, Typography, Upload } from "antd";
import { showToast } from "@/utils/toast";
import type { UploadProps } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import * as XLSX from "xlsx";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { validateItemCodeRule } from "@/utils/itemRuleHelper";
import {
  productivityEntryService,
  type ProductivityBulkInsertErrorResponse,
  type ProductivityBulkInsertRowError,
} from "@/services/productivityEntryService";
import { extractQlsxMutationError } from "@/utils/errors";
import {
  chunkArray,
  MAX_BULK_INSERT_BATCH_SIZE,
  validateImportFileSize,
} from "@/utils/requestLimits";

dayjs.extend(customParseFormat);

const { Dragger } = Upload;
const { Text } = Typography;

interface ParsedRow {
  __row: number;
  production_date: string;
  workshop_code: string;
  team_code: string;
  order_no: string;
  item_code: string;
  qty_actual: number | null;
  errors: string[];
}

function slugHeader(v: unknown): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[/\\]/g, " ")
    .trim()
    .replace(/\s+/g, "_");
}

function parseProductionDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value).trim())) {
    const parsed = XLSX.SSF.parse_date_code(Number(value));
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const mm = String(parsed.m).padStart(2, "0");
      const dd = String(parsed.d).padStart(2, "0");
      return `${parsed.y}-${mm}-${dd}`;
    }
  }
  const s = String(value).trim();
  const formats = [
    "DD/MM/YYYY",
    "D/M/YYYY",
    "DD-MM-YYYY",
    "D-M-YYYY",
    "YYYY-MM-DD",
    "MM/DD/YYYY",
    "M/D/YYYY",
    "M/D/YY",
  ];
  for (const fmt of formats) {
    const d = dayjs(s, fmt, true);
    if (d.isValid()) return d.format("YYYY-MM-DD");
  }
  return null;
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
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [serverErrorMessage, setServerErrorMessage] = useState<string | null>(null);
  const [serverRowErrors, setServerRowErrors] = useState<
    ProductivityBulkInsertRowError[]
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
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, {
        type: "array",
        cellDates: false,
        raw: true,
      });
      const sheetName = wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      if (!ws) {
        setHeaderError("Không tìm thấy sheet dữ liệu trong file.");
        return;
      }

      const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        defval: "",
      });
      if (rawMatrix.length < 2) {
        setHeaderError("File không có dữ liệu.");
        return;
      }

      const headers = (rawMatrix[0] || []).map(slugHeader);
      const requiredSlugs = [
        "ngay_san_xuat",
        "xuong",
        "to_nhom",
        "ma_hang",
        "slsx_thuc_te",
      ];
      const missingHeaders = requiredSlugs.filter((h) => !headers.includes(h));
      const hasOrder =
        headers.includes("don_hang") || headers.includes("đon_hang");
      if (!hasOrder) missingHeaders.push("don_hang");

      if (missingHeaders.length > 0) {
        setHeaderError(
          `Thiếu cột bắt buộc: ${missingHeaders.join(", ")}. Vui lòng kiểm tra file mẫu.`,
        );
        return;
      }

      const today = dayjs().format("YYYY-MM-DD");
      const seenKeys = new Map<string, number>();
      const parsedRows: ParsedRow[] = [];

      for (let i = 1; i < rawMatrix.length; i++) {
        const line = rawMatrix[i] || [];
        const isEmpty = line.every((cell) => String(cell ?? "").trim() === "");
        if (isEmpty) continue;

        const r: Record<string, unknown> = {};
        headers.forEach((h, colIdx) => {
          if (h) r[h] = line[colIdx];
        });

        const rowNum = i + 1;
        const errs: string[] = [];

        const prodDate = parseProductionDate(r["ngay_san_xuat"]);
        if (!prodDate) {
          errs.push("Ngày sản xuất không hợp lệ");
        } else if (prodDate > today) {
          errs.push("Ngày sản xuất không được ở tương lai");
        }

        const workshop_code = String(r["xuong"] ?? "").trim();
        const team_code = String(r["to_nhom"] ?? "").trim();
        const order_no = String(r["don_hang"] ?? r["đon_hang"] ?? "").trim();
        const item_code = String(r["ma_hang"] ?? "").trim();
        const qtyRaw = r["slsx_thuc_te"];
        const qtyStr = String(qtyRaw ?? "").trim();
        const qtyNum = qtyStr !== "" ? Number(qtyStr) : NaN;

        if (!workshop_code) errs.push("Thiếu Xưởng");
        if (!team_code) errs.push("Thiếu Tổ/nhóm");
        if (!order_no) {
          errs.push("Thiếu Đơn hàng");
        } else if (order_no.length > 100) {
          errs.push("Đơn hàng tối đa 100 ký tự");
        }
        if (!item_code) {
          errs.push("Thiếu Mã hàng");
        } else {
          if (item_code.length > 100) {
            errs.push("Mã hàng tối đa 100 ký tự");
          }
          const vr = validateItemCodeRule(item_code);
          if (!vr.ok) errs.push(...vr.errors);
        }

        if (
          qtyStr === "" ||
          !Number.isFinite(qtyNum) ||
          !Number.isInteger(qtyNum) ||
          qtyNum < 0
        ) {
          errs.push("SLSX thực tế phải là số nguyên không âm");
        }

        if (prodDate && item_code && order_no && team_code) {
          const dupKey = `${prodDate}__${item_code}__${order_no}__${team_code}`;
          const prevRow = seenKeys.get(dupKey);
          if (prevRow != null) {
            errs.push(`Trùng dữ liệu với dòng ${prevRow}`);
          } else {
            seenKeys.set(dupKey, rowNum);
          }
        }

        parsedRows.push({
          __row: rowNum,
          production_date: prodDate || "",
          workshop_code,
          team_code,
          order_no,
          item_code,
          qty_actual: Number.isFinite(qtyNum) ? qtyNum : null,
          errors: errs,
        });
      }

      setRows(parsedRows);
    } catch (err) {
      setHeaderError(
        `Lỗi đọc file: ${extractQlsxMutationError(err, "File không hợp lệ")}`,
      );
    }
  };

  const invalidCount = useMemo(
    () => rows.filter((r) => r.errors.length > 0).length,
    [rows],
  );

  const handleConfirmImport = async () => {
    if (rows.length === 0 || invalidCount > 0 || headerError) return;
    setSubmitting(true);
    setServerErrorMessage(null);
    setServerRowErrors([]);
    try {
      const payload = rows.map((r) => ({
        __row: r.__row,
        production_date: r.production_date,
        workshop_code: r.workshop_code,
        team_code: r.team_code,
        order_no: r.order_no,
        item_code: r.item_code,
        qty_actual: Math.trunc(Number(r.qty_actual ?? 0)),
      }));
      const pendingPayload = payload.filter(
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
      let lastMessage: string | undefined;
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
          const { data } = await productivityEntryService.bulkInsert({
            rows: batch,
          });
          for (const item of batch) {
            nextImported.add(Number(item.__row));
          }
          setImportedRowNums(new Set(nextImported));
          totalInserted += data?.inserted_count ?? batch.length;
          if (data?.message) lastMessage = data.message;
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
        message: lastMessage || "Import dữ liệu năng suất thành công",
        description: `Đã nhập ${nextImported.size} dòng (${batches.length} lô).`,
      });
      resetState();
      onSuccess();
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 422) {
        const respData = err.response.data as
          | ProductivityBulkInsertErrorResponse
          | undefined;
        const rowErrs = Array.isArray(respData?.errors) ? respData.errors : [];
        const errMsg =
          respData?.message ||
          "File import có lỗi, vui lòng kiểm tra chi tiết.";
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
              const merged = Array.from(new Set([...row.errors, ...matched]));
              return { ...row, errors: merged };
            }),
          );
        }
        showToast.error({
          message: "Import thất bại",
          description: errMsg,
        });
      } else {
        showToast.error({
          message: "Import thất bại",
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
      title="Import dữ liệu năng suất (Excel / CSV)"
      open={open}
      onCancel={() => {
        resetState();
        onCancel();
      }}
      width={980}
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
            onClick={handleConfirmImport}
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
            Cột bắt buộc: Ngày sản xuất, Xưởng, Tổ/nhóm, Đơn hàng, Mã hàng,
            SLSX thực tế
          </p>
        </Dragger>

        {fileName && (
          <Text type="secondary">
            Tệp đã chọn: <Text strong>{fileName}</Text> ({rows.length} dòng,{" "}
            <Text type={invalidCount > 0 ? "danger" : "success"}>
              {invalidCount} dòng lỗi
            </Text>
            )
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
          <Table<ParsedRow>
            rowKey="__row"
            size="small"
            dataSource={rows}
            scroll={{ x: 960, y: 340 }}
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
                width: 110,
                align: "center",
              },
              { title: "Xưởng", dataIndex: "workshop_code", width: 90, align: "center" },
              { title: "Tổ", dataIndex: "team_code", width: 90, align: "center" },
              { title: "Đơn hàng", dataIndex: "order_no", width: 130, align: "center" },
              { title: "Mã hàng", dataIndex: "item_code", width: 160, align: "center" },
              {
                title: "SL thực tế",
                dataIndex: "qty_actual",
                width: 100,
                align: "center",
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
