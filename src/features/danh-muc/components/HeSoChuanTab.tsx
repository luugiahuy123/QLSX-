import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Table,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  HistoryOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { standardCoefficientService } from "@/services/standardCoefficientService";
import { productivityEntryService } from "@/services/productivityEntryService";
import type { StandardCoefficient } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import {
  extractBlobAxiosErrorMessage,
  extractQlsxMutationError,
} from "@/utils/errors";
import { triggerBlobDownload } from "@/utils/fileDownload";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { CoefficientImportModal } from "./CoefficientImportModal";
import { CoefficientHistoryModal } from "./CoefficientHistoryModal";
import { MissingCoefficientsModal } from "@/features/productivity/components/MissingCoefficientsModal";

function formatCoef(val: unknown): string {
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(4).replace(/\.?0+$/, "");
}

export const HeSoChuanTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canView = hasPermission("standard-coefficients.view");
  const canAdd = hasPermission("standard-coefficients.create");
  const canEdit = hasPermission("standard-coefficients.update");
  const canDelete = hasPermission("standard-coefficients.delete");
  const canViewEntries = hasPermission("productivity-entries.view");

  const [loading, setLoading] = useState(false);
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<StandardCoefficient>();
  const [submitting, setSubmitting] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [rows, setRows] = useState<StandardCoefficient[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StandardCoefficient | null>(null);
  const [form] = Form.useForm<{ item_code: string; coefficient: number }>();

  const [importOpen, setImportOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<StandardCoefficient | null>(
    null,
  );

  const [missingCount, setMissingCount] = useState(0);
  const [missingModalOpen, setMissingModalOpen] = useState(false);

  const refreshMissingCount = useCallback(async () => {
    if (!canViewEntries) return;
    try {
      const res = await productivityEntryService.getIssues();
      setMissingCount(res.missing_standard.length);
    } catch {
      // Giữ nguyên badge; khi mở modal sẽ gọi lại và hiển thị lỗi rõ ràng nếu có.
    }
  }, [canViewEntries]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await standardCoefficientService.listAll();
      list.sort((a, b) =>
        String(a.item_code ?? "").localeCompare(
          String(b.item_code ?? ""),
          "vi",
          { numeric: true },
        ),
      );
      setRows(list);
    } catch (err) {
      showToast.error({
        message: "Không thể tải hệ số chuẩn",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    void refreshMissingCount();
  }, [loadData, refreshMissingCount]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        String(r.item_code ?? "").toLowerCase().includes(q) ||
        String(r.coefficient ?? "").toLowerCase().includes(q),
    );
  }, [rows, keyword]);

  const handleDownloadTemplate = async () => {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    try {
      const { blob, filename } =
        await standardCoefficientService.downloadImportTemplate();
      triggerBlobDownload(blob, filename);
      showToast.success("Đã tải file Excel mẫu hệ số chuẩn.");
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

  const openGlobalHistory = () => {
    setHistoryTarget(null);
    setHistoryOpen(true);
  };

  const openRowHistory = (record: StandardCoefficient) => {
    setHistoryTarget(record);
    setHistoryOpen(true);
  };

  const openMissingModal = () => {
    if (!canViewEntries) {
      showToast.warning({
        message: "Không thể đối chiếu mã thiếu",
        description:
          "Cần quyền xem dữ liệu năng suất (productivity-entries.view) để đối chiếu mã thiếu.",
      });
      return;
    }
    setMissingModalOpen(true);
  };

  const openCreate = () => {
    if (!canAdd) {
      showToast.warning("Bạn không có quyền thêm hệ số chuẩn.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: StandardCoefficient) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa hệ số chuẩn.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      item_code: r.item_code,
      coefficient: Number(r.coefficient),
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const body = {
        item_code: String(values.item_code ?? "").trim().toUpperCase(),
        coefficient: Number(values.coefficient),
      };
      if (!body.item_code || Number.isNaN(body.coefficient)) {
        showToast.error("Dữ liệu mã hàng hoặc hệ số không hợp lệ.");
        return;
      }
      setSubmitting(true);
      if (editing) {
        await standardCoefficientService.update(editing.id, body);
        showToast.success({ message: "Cập nhật hệ số chuẩn thành công" });
      } else {
        await standardCoefficientService.create(body);
        showToast.success({ message: "Thêm hệ số chuẩn thành công" });
      }
      setModalOpen(false);
      await loadData();
      await refreshMissingCount();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu hệ số chuẩn thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) {
      showToast.warning("Bạn không có quyền xoá hệ số chuẩn.");
      return;
    }
    try {
      const beforeCount = filtered.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      ).length;
      await standardCoefficientService.remove(id);
      showToast.success({ message: "Đã xoá hệ số chuẩn" });
      await loadData();
      if (beforeCount === 1 && currentPage > 1) {
        setCurrentPage((p) => p - 1);
      }
      await refreshMissingCount();
    } catch (err) {
      showToast.error({
        message: "Xoá hệ số chuẩn thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const columns: ColumnsType<StandardCoefficient> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Mã hàng",
      dataIndex: "item_code",
      align: "left",
      render: (code: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {code}
        </span>
      ),
    },
    {
      title: "Hệ số",
      dataIndex: "coefficient",
      width: "30%",
      align: "right",
      render: (val: unknown) => (
        <span className="tabular-nums">{formatCoef(val)}</span>
      ),
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 14,
        }}
      >
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Tìm mã hàng / hệ số..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 260 }}
          />
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Tải lại
          </Button>
        </Space>

        <Space wrap>
          <Badge count={missingCount} overflowCount={99999}>
            <Button
              icon={<ExclamationCircleOutlined />}
              onClick={openMissingModal}
            >
              Danh sách mã thiếu
            </Button>
          </Badge>
          {canView && (
            <Button icon={<HistoryOutlined />} onClick={openGlobalHistory}>
              Lịch sử thay đổi
            </Button>
          )}
          {canAdd && (
            <>
              <Button
                icon={<DownloadOutlined />}
                onClick={handleDownloadTemplate}
                loading={downloadingTemplate}
              >
                Tải file mẫu
              </Button>
              <Button
                icon={<UploadOutlined />}
                onClick={() => setImportOpen(true)}
              >
                Import Excel
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                Thêm hệ số chuẩn
              </Button>
            </>
          )}
        </Space>
      </div>

      <Table<StandardCoefficient>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
        onRow={getRowProps}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: ["10", "20", "50", "100"],
          showTotal: (t) => `Tổng ${t} hệ số`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />

      <TableContextMenu
        state={menuState}
        onClose={closeMenu}
        items={(record) => [
          ...(canView
            ? [
                {
                  key: "history",
                  label: "Lịch sử thay đổi",
                  icon: <HistoryOutlined style={{ color: "#0e6481" }} />,
                  onClick: () => openRowHistory(record),
                },
              ]
            : []),
          ...(canEdit
            ? [
                {
                  key: "edit",
                  label: "Chỉnh sửa",
                  icon: <EditOutlined style={{ color: "#0e6481" }} />,
                  onClick: () => openEdit(record),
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
                  confirm: { title: "Xoá hệ số chuẩn này?" },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
      />

      <Modal
        title={editing ? "Cập nhật hệ số chuẩn" : "Thêm hệ số chuẩn"}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item
            name="item_code"
            label="Mã hàng"
            rules={[
              { required: true, whitespace: true, message: "Vui lòng nhập mã hàng" },
              { max: 100, message: "Mã hàng tối đa 100 ký tự" },
            ]}
          >
            <Input maxLength={100} placeholder="Nhập mã hàng" />
          </Form.Item>
          <Form.Item
            name="coefficient"
            label="Hệ số"
            rules={[{ required: true, message: "Vui lòng nhập hệ số" }]}
          >
            <InputNumber
              min={0}
              precision={4}
              step={0.0001}
              style={{ width: "100%" }}
              placeholder="VD: 1.2500"
            />
          </Form.Item>
        </Form>
      </Modal>

      <CoefficientImportModal
        open={importOpen}
        title="Import Excel — Hệ số chuẩn"
        description="Tải file mẫu, nhập danh sách mã hàng và hệ số chuẩn. Hệ thống không ghi đè các mã hàng đã tồn tại."
        onCancel={() => setImportOpen(false)}
        onDownloadTemplate={() =>
          standardCoefficientService.downloadImportTemplate()
        }
        onImport={(file) => standardCoefficientService.importExcel(file)}
        onSuccess={async () => {
          await loadData();
          await refreshMissingCount();
        }}
      />

      <CoefficientHistoryModal
        open={historyOpen}
        title={
          historyTarget
            ? `Lịch sử thay đổi hệ số chuẩn — ${historyTarget.item_code}`
            : "Lịch sử thay đổi hệ số chuẩn"
        }
        coefficientType="standard"
        lockedCoefficientId={historyTarget?.id}
        lockedItemCode={historyTarget?.item_code}
        onCancel={() => setHistoryOpen(false)}
        fetchHistory={(params) => standardCoefficientService.getHistory(params)}
      />

      <MissingCoefficientsModal
        open={missingModalOpen}
        onCancel={() => setMissingModalOpen(false)}
        defaultTab="missing_standard"
        onDataLoaded={(res) => setMissingCount(res.missing_standard.length)}
      />
    </div>
  );
};
