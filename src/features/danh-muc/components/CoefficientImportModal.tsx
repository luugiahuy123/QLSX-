import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Modal,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  Upload,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type { UploadFile } from "antd/es/upload/interface";
import {
  DeleteOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  InboxOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import type {
  CoefficientImportErrorItem,
  CoefficientImportResult,
} from "@/services/coefficientImportHistory";
import {
  extractBlobAxiosErrorMessage,
  extractQlsxMutationError,
} from "@/utils/errors";
import { formatFileSize } from "@/utils/dateTime";
import { triggerBlobDownload } from "@/utils/fileDownload";
import { validateImportFileSize } from "@/utils/requestLimits";
import { showToast } from "@/utils/toast";

const { Dragger } = Upload;
const { Text } = Typography;

export interface CoefficientImportModalProps {
  open: boolean;
  title: string;
  description?: string;
  onCancel: () => void;
  onDownloadTemplate: () => Promise<{ blob: Blob; filename: string }>;
  onImport: (file: File) => Promise<CoefficientImportResult>;
  onSuccess?: (result: CoefficientImportResult) => Promise<void> | void;
}

export const CoefficientImportModal: React.FC<CoefficientImportModalProps> = ({
  open,
  title,
  description,
  onCancel,
  onDownloadTemplate,
  onImport,
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<CoefficientImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [errorPage, setErrorPage] = useState(1);

  useEffect(() => {
    if (!open) {
      setSelectedFile(null);
      setFileList([]);
      setResult(null);
      setImportError(null);
      setErrorPage(1);
    }
  }, [open]);

  const handleDownloadTemplate = async () => {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    try {
      const { blob, filename } = await onDownloadTemplate();
      triggerBlobDownload(blob, filename);
      showToast.success("Đã tải file Excel mẫu.");
    } catch (err) {
      const msg = await extractBlobAxiosErrorMessage(
        err,
        "Không thể tải file Excel mẫu.",
      );
      showToast.error({
        message: "Tải file mẫu thất bại",
        description: msg,
      });
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleClearFile = () => {
    if (importing) return;
    setSelectedFile(null);
    setFileList([]);
    setResult(null);
    setImportError(null);
  };

  const handleExecuteImport = async () => {
    if (!selectedFile || importing) return;

    const sizeErr = validateImportFileSize(selectedFile);
    if (sizeErr) {
      showToast.warning(sizeErr);
      return;
    }

    setImporting(true);
    setImportError(null);
    setErrorPage(1);

    try {
      const res = await onImport(selectedFile);
      setResult(res);

      if (res.success_count > 0 && res.failed_count === 0) {
        showToast.success({
          message: "Import Excel thành công",
          description:
            res.message || `Đã import ${res.success_count}/${res.total_rows} dòng.`,
        });
      } else if (res.success_count > 0 && res.failed_count > 0) {
        showToast.warning({
          message: "Import Excel thành công một phần",
          description: `Thành công ${res.success_count} dòng, thất bại ${res.failed_count} dòng.`,
        });
      } else {
        showToast.error({
          message: "Import Excel không thành công",
          description:
            res.message ||
            `Có ${res.failed_count} dòng lỗi. Vui lòng kiểm tra chi tiết bên dưới.`,
        });
      }

      if (res.success_count > 0 && onSuccess) {
        await onSuccess(res);
      }
    } catch (err) {
      const msg = extractQlsxMutationError(err, "Import Excel thất bại.");
      setImportError(msg);
      showToast.error({
        message: "Import Excel thất bại",
        description: msg,
      });
    } finally {
      setImporting(false);
    }
  };

  const errorColumns: ColumnsType<CoefficientImportErrorItem> = [
    {
      title: "STT",
      key: "stt",
      width: 64,
      align: "center",
      render: (_, __, idx) => (errorPage - 1) * 10 + idx + 1,
    },
    {
      title: "Dòng Excel",
      dataIndex: "row_number",
      key: "row_number",
      width: 110,
      align: "center",
      render: (val: number | null) =>
        val != null ? (
          <Tag color="default" className="tabular-nums">
            Dòng {val}
          </Tag>
        ) : (
          "—"
        ),
    },
    {
      title: "Mã hàng",
      dataIndex: "item_code",
      key: "item_code",
      width: 200,
      align: "left",
      render: (code: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {code || "—"}
        </span>
      ),
    },
    {
      title: "Nguyên nhân lỗi",
      dataIndex: "reason",
      key: "reason",
      align: "left",
      render: (reason: string) => (
        <span
          style={{
            color: "#dc2626",
            whiteSpace: "normal",
            wordBreak: "break-word",
          }}
        >
          {reason || "Dữ liệu không hợp lệ"}
        </span>
      ),
    },
  ];

  return (
    <Modal
      title={
        <Space>
          <FileExcelOutlined style={{ color: "#15803d" }} />
          <span>{title}</span>
        </Space>
      }
      open={open}
      onCancel={importing ? undefined : onCancel}
      maskClosable={!importing}
      closable={!importing}
      width="min(860px, 95vw)"
      styles={{ body: { maxHeight: "75vh", overflowY: "auto" } }}
      footer={
        <Space>
          <Button onClick={onCancel} disabled={importing}>
            Đóng
          </Button>
          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={handleExecuteImport}
            loading={importing}
            disabled={!selectedFile || importing}
          >
            {importing ? "Đang import..." : "Thực hiện import"}
          </Button>
        </Space>
      }
      destroyOnClose
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
          }}
        >
          <Text type="secondary" style={{ fontSize: 13 }}>
            {description ||
              "Tải file Excel mẫu, điền dữ liệu đúng định dạng và tải lên để hệ thống kiểm tra và import."}
          </Text>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleDownloadTemplate}
            loading={downloadingTemplate}
            disabled={importing}
          >
            Tải file mẫu
          </Button>
        </div>

        <Dragger
          accept=".xlsx,.xls"
          maxCount={1}
          fileList={fileList}
          disabled={importing}
          showUploadList={false}
          beforeUpload={(file) => {
            const sizeErr = validateImportFileSize(file);
            if (sizeErr) {
              showToast.warning(sizeErr);
              return Upload.LIST_IGNORE;
            }
            setSelectedFile(file);
            setFileList([file as unknown as UploadFile]);
            setResult(null);
            setImportError(null);
            return false;
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">
            Kéo thả file Excel vào đây hoặc bấm để chọn file
          </p>
          <p className="ant-upload-hint">
            Hỗ trợ định dạng .xlsx, .xls (tối đa 10 MB). Không ghi đè mã hàng đã tồn tại.
          </p>
        </Dragger>

        {selectedFile && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              padding: "8px 12px",
              border: "1px solid #cbd5e1",
              borderRadius: 8,
              background: "#ffffff",
            }}
          >
            <Space style={{ minWidth: 0 }}>
              <FileExcelOutlined style={{ color: "#15803d", fontSize: 18 }} />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 500,
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                  }}
                >
                  {selectedFile.name}
                </div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Dung lượng: {formatFileSize(selectedFile.size)}
                </Text>
              </div>
            </Space>
            <Button
              size="small"
              danger
              type="text"
              icon={<DeleteOutlined />}
              onClick={handleClearFile}
              disabled={importing}
            >
              Bỏ chọn
            </Button>
          </div>
        )}

        {importError && (
          <Alert
            type="error"
            showIcon
            message="Lỗi khi thực hiện import Excel"
            description={importError}
          />
        )}

        {result && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Alert
              type={
                result.failed_count === 0
                  ? "success"
                  : result.success_count > 0
                    ? "warning"
                    : "error"
              }
              showIcon
              message={
                result.failed_count === 0
                  ? "Hoàn tất import dữ liệu"
                  : result.success_count > 0
                    ? "Import hoàn tất một phần"
                    : "Import thất bại"
              }
              description={result.message}
            />

            <Row gutter={[12, 12]}>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic
                    title="Tổng số dòng"
                    value={result.total_rows}
                    valueStyle={{ fontVariantNumeric: "tabular-nums" }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic
                    title="Số dòng thành công"
                    value={result.success_count}
                    valueStyle={{
                      color: "#15803d",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  />
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small">
                  <Statistic
                    title="Số dòng thất bại"
                    value={result.failed_count}
                    valueStyle={{
                      color: result.failed_count > 0 ? "#dc2626" : undefined,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  />
                </Card>
              </Col>
            </Row>

            {result.errors.length > 0 && (
              <div>
                <Text strong style={{ display: "block", marginBottom: 8 }}>
                  Chi tiết các dòng lỗi ({result.errors.length})
                </Text>
                <Table<CoefficientImportErrorItem>
                  rowKey={(row, idx) =>
                    `${row.row_number ?? "na"}-${row.item_code}-${idx}`
                  }
                  size="small"
                  bordered
                  columns={errorColumns}
                  dataSource={result.errors}
                  scroll={{ x: 640 }}
                  pagination={{
                    current: errorPage,
                    pageSize: 10,
                    showSizeChanger: false,
                    showTotal: (t) => `Tổng ${t} dòng lỗi`,
                    onChange: (p) => setErrorPage(p),
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
