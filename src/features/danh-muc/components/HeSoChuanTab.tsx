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
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ExclamationCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { standardCoefficientService } from "@/services/standardCoefficientService";
import { productivityEntryService } from "@/services/productivityEntryService";
import type { StandardCoefficient } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

interface MissingCodeRow {
  item_code: string;
  count: number;
}

function formatCoef(val: unknown): string {
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toFixed(4).replace(/\.?0+$/, "");
}

function normalizeList(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as Record<string, unknown>[];
    if (
      obj.data &&
      typeof obj.data === "object" &&
      Array.isArray((obj.data as Record<string, unknown>).data)
    ) {
      return (obj.data as Record<string, unknown>).data as Record<
        string,
        unknown
      >[];
    }
    if (Array.isArray(obj.items)) return obj.items as Record<string, unknown>[];
    if (Array.isArray(obj.rows)) return obj.rows as Record<string, unknown>[];
  }
  return [];
}

function extractItemCode(row: Record<string, unknown>): string {
  const keys = [
    "item_code",
    "itemCode",
    "code",
    "item",
    "itemcode",
    "product_code",
    "productCode",
  ];
  for (const k of keys) {
    const v = row[k];
    if (v != null && String(v).trim() !== "") {
      return String(v).trim().toUpperCase();
    }
  }
  const nested = row.item as Record<string, unknown> | undefined;
  if (nested && typeof nested === "object") {
    for (const k of ["code", "item_code", "itemCode"]) {
      const v = nested[k];
      if (v != null && String(v).trim() !== "") {
        return String(v).trim().toUpperCase();
      }
    }
  }
  return "";
}

export const HeSoChuanTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("HSC-ADD");
  const canEdit = hasPermission("HSC-EDIT");
  const canDelete = hasPermission("HSC-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<StandardCoefficient[]>([]);
  const [keyword, setKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StandardCoefficient | null>(null);
  const [form] = Form.useForm<{ item_code: string; coefficient: number }>();

  const [missingList, setMissingList] = useState<MissingCodeRow[]>([]);
  const [missingLoading, setMissingLoading] = useState(false);
  const [missingModalOpen, setMissingModalOpen] = useState(false);
  const [missingFilter, setMissingFilter] = useState("");

  const checkMissing = useCallback(async (openModal = false) => {
    setMissingLoading(true);
    try {
      const [entriesRes, stdList] = await Promise.all([
        productivityEntryService.list(),
        standardCoefficientService.listAll(),
      ]);
      const entries = normalizeList(entriesRes.data);
      const existingSet = new Set(
        stdList.map((s) => String(s.item_code ?? "").trim().toUpperCase()),
      );

      const counts = new Map<string, number>();
      for (const e of entries) {
        const code = extractItemCode(e);
        if (!code || existingSet.has(code)) continue;
        counts.set(code, (counts.get(code) ?? 0) + 1);
      }

      const list: MissingCodeRow[] = Array.from(counts.entries())
        .map(([item_code, count]) => ({ item_code, count }))
        .sort((a, b) =>
          a.item_code.localeCompare(b.item_code, "vi", { numeric: true }),
        );

      setMissingList(list);
      if (openModal) {
        setMissingModalOpen(true);
      }
    } catch (err) {
      if (openModal) {
        notification.error({
          message: "Không thể kiểm tra danh sách mã thiếu",
          description: extractAxiosErrorMessage(err),
        });
      }
    } finally {
      setMissingLoading(false);
    }
  }, []);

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
      notification.error({
        message: "Không thể tải hệ số chuẩn",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    checkMissing(false);
  }, [loadData, checkMissing]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        String(r.item_code ?? "").toLowerCase().includes(q) ||
        String(r.coefficient ?? "").toLowerCase().includes(q),
    );
  }, [rows, keyword]);

  const filteredMissing = useMemo(() => {
    const q = missingFilter.trim().toLowerCase();
    if (!q) return missingList;
    return missingList.filter((m) => m.item_code.toLowerCase().includes(q));
  }, [missingList, missingFilter]);

  const openCreate = () => {
    if (!canAdd) {
      message.warning("Bạn không có quyền thêm hệ số chuẩn.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: StandardCoefficient) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa hệ số chuẩn.");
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
        message.error("Dữ liệu mã hàng hoặc hệ số không hợp lệ.");
        return;
      }
      setSubmitting(true);
      if (editing) {
        await standardCoefficientService.update(editing.id, body);
        notification.success({ message: "Cập nhật hệ số chuẩn thành công" });
      } else {
        await standardCoefficientService.create(body);
        notification.success({ message: "Thêm hệ số chuẩn thành công" });
      }
      setModalOpen(false);
      await loadData();
      await checkMissing(false);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu hệ số chuẩn thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      await standardCoefficientService.remove(id);
      notification.success({ message: "Đã xoá hệ số chuẩn" });
      await loadData();
      await checkMissing(false);
    } catch (err) {
      notification.error({
        message: "Xoá hệ số chuẩn thất bại",
        description: extractAxiosErrorMessage(err),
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
    { title: "Mã hàng", dataIndex: "item_code" },
    {
      title: "Hệ số",
      dataIndex: "coefficient",
      width: 180,
      align: "right",
      render: (val: unknown) => (
        <span className="tabular-nums">{formatCoef(val)}</span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmTitle="Xoá hệ số chuẩn này?"
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record.id)}
        />
      ),
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 14 }}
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
          <Badge count={missingList.length} overflowCount={999}>
            <Button
              icon={<ExclamationCircleOutlined />}
              loading={missingLoading}
              onClick={() => checkMissing(true)}
            >
              Danh sách mã thiếu
            </Button>
          </Badge>
          {canAdd && (
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              Thêm hệ số chuẩn
            </Button>
          )}
        </Space>
      </div>

      <Table<StandardCoefficient>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filtered}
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
            rules={[{ required: true, message: "Vui lòng nhập mã hàng" }]}
          >
            <Input placeholder="Nhập mã hàng" />
          </Form.Item>
          <Form.Item
            name="coefficient"
            label="Hệ số"
            rules={[{ required: true, message: "Vui lòng nhập hệ số" }]}
          >
            <InputNumber
              min={0}
              step={0.0001}
              style={{ width: "100%" }}
              placeholder="VD: 1.2500"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Danh sách mã hàng thiếu hệ số chuẩn"
        open={missingModalOpen}
        onCancel={() => setMissingModalOpen(false)}
        footer={null}
        width={720}
        destroyOnClose
      >
        <Input
          allowClear
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm mã…"
          value={missingFilter}
          onChange={(e) => setMissingFilter(e.target.value)}
          style={{ marginBottom: 12 }}
        />
        <Table<MissingCodeRow>
          rowKey="item_code"
          size="small"
          bordered
          dataSource={filteredMissing}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          columns={[
            { title: "Mã hàng", dataIndex: "item_code", key: "item_code" },
            {
              title: "Số lần xuất hiện (Năng suất)",
              dataIndex: "count",
              key: "count",
              width: 220,
              align: "center",
            },
          ]}
        />
      </Modal>
    </div>
  );
};
