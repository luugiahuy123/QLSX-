import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { showToast } from "@/utils/toast";

export interface ExportExcelColumn<T> {
  header: string;
  width?: number;
  value: (row: T, index: number) => string | number | null | undefined;
}

export interface ExportExcelOptions<T> {
  rows: readonly T[];
  columns: readonly ExportExcelColumn<T>[];
  sheetName: string;
  fileNamePrefix: string;
  emptyMessage?: string;
}

export function toExportNumber(val: unknown): number | string {
  if (val === null || val === undefined || val === "") return "";
  const n = Number(val);
  return Number.isFinite(n) ? n : String(val);
}

export function exportToExcel<T>({
  rows,
  columns,
  sheetName,
  fileNamePrefix,
  emptyMessage = "Không có dữ liệu để xuất Excel",
}: ExportExcelOptions<T>): void {
  if (rows.length === 0) {
    showToast.warning({ message: emptyMessage });
    return;
  }

  const sheetData = rows.map((row, index) => {
    const obj: Record<string, string | number> = {};
    for (const col of columns) {
      const raw = col.value(row, index);
      obj[col.header] = raw === null || raw === undefined ? "" : raw;
    }
    return obj;
  });

  const ws = XLSX.utils.json_to_sheet(sheetData);
  ws["!cols"] = columns.map((col) => {
    if (typeof col.width === "number" && col.width > 0) {
      return { wch: col.width };
    }
    let maxLen = col.header.length;
    for (const row of sheetData) {
      const len = String(row[col.header] ?? "").length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 10), 48) };
  });

  const wb = XLSX.utils.book_new();
  const safeSheet = sheetName.slice(0, 31) || "Data";
  XLSX.utils.book_append_sheet(wb, ws, safeSheet);

  const fileName = `${fileNamePrefix}_${dayjs().format("YYYYMMDD_HHmm")}.xlsx`;
  XLSX.writeFile(wb, fileName);
  showToast.success({ message: `Đã xuất ${fileName}` });
}
