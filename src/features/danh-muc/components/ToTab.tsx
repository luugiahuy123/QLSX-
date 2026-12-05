import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { teamService } from "@/services/teamService";
import { workshopService } from "@/services/workshopService";
import type { Team, Workshop } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

interface TeamRow extends Team {
  workshop_name: string;
  workshop_code: string;
}

export const ToTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("TO-ADD");
  const canEdit = hasPermission("TO-EDIT");
  const canDelete = hasPermission("TO-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<TeamRow[]>([]);
  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [keyword, setKeyword] = useState("");
  const [workshopFilter, setWorkshopFilter] = useState<number | undefined>();
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TeamRow | null>(null);
  const [form] = Form.useForm<{
    name: string;
    code: string;
    workshop_id: number;
  }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [teamList, wsList] = await Promise.all([
        teamService.listAll(),
        workshopService.listAll(),
      ]);
      setWorkshops(wsList);
      setRows(
        teamList.map((r) => ({
          ...r,
          workshop_name: r.workshop?.name || "",
          workshop_code: r.workshop?.code || "",
        })),
      );
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách tổ",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return rows.filter((r) => {
      if (workshopFilter !== undefined && Number(r.workshop_id) !== workshopFilter) {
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
      message.warning("Bạn không có quyền thêm tổ.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: TeamRow) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa tổ.");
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
        notification.success({ message: "Cập nhật tổ thành công" });
      } else {
        await teamService.create(payload);
        notification.success({ message: "Thêm tổ thành công" });
      }
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "errorFields" in err) {
        return;
      }
      notification.error({
        message: "Lưu tổ thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!canDelete) return;
    try {
      await teamService.remove(id);
      notification.success({ message: "Đã xoá tổ" });
      await loadData();
    } catch (err) {
      notification.error({
        message: "Xoá tổ thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<TeamRow> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    { title: "Tên tổ", dataIndex: "name" },
    { title: "Mã tổ", dataIndex: "code", width: 160, align: "center" },
    {
      title: "Thuộc xưởng",
      key: "workshop",
      width: 240,
      render: (_, record) => record.workshop?.name || record.workshop_name || "",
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
          confirmTitle="Xoá tổ này?"
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record.id)}
        />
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
