import React, { useMemo, useState } from "react";
import { Alert, Button, Modal, Space, Table, Tag, Typography, Upload, notification } from "antd";
import type { UploadProps } from "antd";
import { InboxOutlined } from "@ant-design/icons";
import * as XLSX from "xlsx";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { validateItemCodeRule } from "@/utils/itemRuleHelper";
import { productivityEntryService } from "@/services/productivityEntryService";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";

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
  const user = useAuthStore((s) => s.user);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [headerError, setHeaderError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetState = () => {
    setFileName("");
    setRows([]);
    setHeaderError(null);
  };

  const handleFile = async (file: File) => {
    resetState();
    setFileName(file.name);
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
        if (!order_no) errs.push("Thiếu Đơn hàng");
        if (!item_code) {
          errs.push("Thiếu Mã hàng");
        } else {
          const vr = validateItemCodeRule(item_code);
          if (!vr.ok) errs.push(...vr.errors);
        }

        if (qtyStr === "" || !Number.isFinite(qtyNum)) {
          errs.push("SLSX thực tế phải là số hợp lệ");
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
        `Lỗi đọc file: ${extractAxiosErrorMessage(err, "File không hợp lệ")}`,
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
    try {
      const createdBy = user?.name || "";
      const payload = rows.map((r) => ({
        production_date: r.production_date,
        workshop_code: r.workshop_code,
        team_code: r.team_code,
        order_no: r.order_no,
        item_code: r.item_code,
        qty_actual: Number(r.qty_actual ?? 0),
        created_by_name: createdBy,
      }));
      await productivityEntryService.bulkInsert({ rows: payload });
      notification.success({
        message: "Import dữ liệu năng suất thành công",
        description: `Đã nhập ${payload.length} dòng.`,
      });
      resetState();
      onSuccess();
    } catch (err) {
      notification.error({
        message: "Import thất bại",
        description: extractAxiosErrorMessage(err),
      });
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
            Import ({rows.length} dòng)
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

        {rows.length > 0 && (
          <Table<ParsedRow>
            rowKey="__row"
            size="small"
            dataSource={rows}
            scroll={{ x: 900, y: 340 }}
            pagination={{ pageSize: 20, showSizeChanger: true }}
            columns={[
              { title: "Dòng", dataIndex: "__row", width: 64, align: "center" },
              {
                title: "Ngày SX",
                dataIndex: "production_date",
                width: 110,
                align: "center",
              },
              { title: "Xưởng", dataIndex: "workshop_code", width: 90 },
              { title: "Tổ", dataIndex: "team_code", width: 90 },
              { title: "Đơn hàng", dataIndex: "order_no", width: 130 },
              { title: "Mã hàng", dataIndex: "item_code", width: 160 },
              {
                title: "SL thực tế",
                dataIndex: "qty_actual",
                width: 100,
                align: "right",
              },
              {
                title: "Kiểm tra",
                key: "status",
                render: (_, rec) =>
                  rec.errors.length === 0 ? (
                    <Tag color="green">Hợp lệ</Tag>
                  ) : (
                    <Tag color="red">{rec.errors.join("; ")}</Tag>
                  ),
              },
            ]}
          />
        )}
      </Space>
    </Modal>
  );
};
