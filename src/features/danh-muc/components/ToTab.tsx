import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
} from "antd";
import { showToast } from "@/utils/toast";
import type { ColumnsType } from "antd/es/table";
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { teamService } from "@/services/teamService";
import { workshopService } from "@/services/workshopService";
import type { Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel } from "@/utils/exportExcel";

interface TeamRow extends Team {
  workshop_name: string;
  workshop_code: string;
}

export const ToTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("teams.create");
  const canEdit = hasPermission("teams.update");
  const canDelete = hasPermission("teams.delete");
  const { menuState, closeMenu, getRowProps } = useTableContextMenu<TeamRow>();

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<TeamRow[]>([]);
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [keyword, setKeyword] = useState("");
  const [workshopFilter, setWorkshopFilter] = useState<string | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamRow | null>(null);
  const [form] = Form.useForm<{
    name: string;
    code: string;
    workshop_id: string;
  }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [teamList, wsList] = await Promise.all([
        teamService.listAll(
          workshopFilter !== undefined ? { workshop_id: workshopFilter } : {},
        ),
        workshopService.listAll(),
      ]);
      setWorkshops(wsList);
      const wsMap = new Map(wsList.map((w) => [w.id, w]));
      setRows(
        teamList.map((r) => {
          const ws = r.workshop || wsMap.get(r.workshop_id);
          return {
            ...r,
            workshop: ws ?? null,
            workshop_name: ws?.name || "",
            workshop_code: ws?.code || "",
          };
        }),
      );
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách tổ",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, [workshopFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return rows.filter((r) => {
      if (workshopFilter !== undefined && String(r.workshop_id) !== String(workshopFilter)) {
        return false;
      }
      if (!q) return true;
      return [r.name, r.code, r.workshop_name, r.workshop_code].some((v) =>
        String(v ?? "").toLowerCase().includes(q),
      );
    });
  }, [rows, keyword, workshopFilter]);

  const openCreate = () => {
    if (!canAdd) {
      showToast.warning("Bạn không có quyền thêm tổ.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: TeamRow) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa tổ.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      name: r.name,
      code: r.code,
      workshop_id: r.workshop_id,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: values.name.trim(),
        code: values.code.trim(),
        workshop_id: values.workshop_id,
      };
      setSubmitting(true);
      if (editing) {
        await teamService.update(editing.id, payload);
        showToast.success({ message: "Cập nhật tổ thành công" });
      } else {
        await teamService.create(payload);
        showToast.success({ message: "Thêm tổ thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      showToast.error({
        message: "Lưu tổ thất bại",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canDelete) return;
    try {
      await teamService.remove(id);
      showToast.success({ message: "Đã xoá tổ" });
      await loadData();
    } catch (err) {
      showToast.error({
        message: "Xoá tổ thất bại",
        description: extractQlsxMutationError(err),
      });
    }
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows: filtered,
      sheetName: "To san xuat",
      fileNamePrefix: "DanhMuc_To",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        { header: "Tên tổ", width: 28, value: (r) => r.name },
        { header: "Mã tổ", width: 16, value: (r) => r.code },
        {
          header: "Thuộc xưởng",
          width: 26,
          value: (r) => r.workshop?.name || r.workshop_name || "",
        },
      ],
    });
  };

  const columns: ColumnsType<TeamRow> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Tên tổ",
      dataIndex: "name",
      width: "38%",
      align: "left",
      render: (name: string) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {name}
        </span>
      ),
    },
    { title: "Mã tổ", dataIndex: "code", width: "24%", align: "center" },
    {
      title: "Thuộc xưởng",
      key: "workshop",
      align: "left",
      render: (_, record) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {record.workshop?.name || record.workshop_name || ""}
        </span>
      ),
    },
  ];

  const workshopOptions = workshopService.toOptions(workshops);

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
            placeholder="Tìm tên/mã tổ..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 220 }}
          />
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Thuộc xưởng"
            value={workshopFilter}
            onChange={(v) => {
              setWorkshopFilter(v);
              setCurrentPage(1);
            }}
            options={workshopOptions}
            style={{ width: 220 }}
          />
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Tải lại
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={filtered.length === 0}
          >
            Xuất Excel
          </Button>
        </Space>

        {canAdd && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm tổ
          </Button>
        )}
      </div>

      <Table<TeamRow>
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
          showTotal: (t) => `Tổng ${t} tổ`,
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
                  confirm: {
                    title:
                      "Xoá tổ này? (Không thể xoá tổ đã có dữ liệu năng suất, lỗi hoặc định mức liên quan)",
                  },
                  onClick: () => handleDelete(record.id),
                },
              ]
            : []),
        ]}
      />

      <Modal
        title={editing ? "Cập nhật tổ" : "Thêm tổ"}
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
            name="name"
            label="Tên tổ"
            rules={[{ required: true, message: "Vui lòng nhập tên tổ" }]}
          >
            <Input placeholder="Nhập tên tổ" />
          </Form.Item>
          <Form.Item
            name="code"
            label="Mã tổ"
            rules={[{ required: true, message: "Vui lòng nhập mã tổ" }]}
          >
            <Input placeholder="Nhập mã tổ" />
          </Form.Item>
          <Form.Item
            name="workshop_id"
            label="Thuộc xưởng"
            rules={[{ required: true, message: "Vui lòng chọn xưởng" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn xưởng"
              options={workshopOptions}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
