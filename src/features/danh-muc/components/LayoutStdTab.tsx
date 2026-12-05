import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  InputNumber,
  Modal,
  Select,
  Table,
  message,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { layoutStandardProductivityService } from "@/services/layoutStandardProductivityService";
import { teamService } from "@/services/teamService";
import type { LayoutStandardProductivity, Team } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

function formatNumber(val: unknown, digits = 4): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("vi-VN", { maximumFractionDigits: digits });
}

export const LayoutStdTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("NSL-ADD");
  const canEdit = hasPermission("NSL-EDIT");
  const canDelete = hasPermission("NSL-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<LayoutStandardProductivity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LayoutStandardProductivity | null>(
    null,
  );
  const [form] = Form.useForm<{
    team_id: number;
    layout_std_qty: number | null;
  }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, teamList] = await Promise.all([
        layoutStandardProductivityService.listAll(),
        teamService.listAll(),
      ]);
      const teamMap = new Map<number, Team>(
        teamList.map((t) => [Number(t.id), t]),
      );
      setTeams(teamList);
      setRows(
        list.map((r) => ({
          ...r,
          team: r.team ?? teamMap.get(Number(r.team_id)) ?? null,
        })),
      );
    } catch (err) {
      notification.error({
        message: "Không thể tải năng suất chuẩn theo layout",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const usedTeamIds = useMemo(
    () => new Set(rows.map((r) => Number(r.team_id))),
    [rows],
  );

  const openCreate = () => {
    if (!canAdd) {
      message.warning("Bạn không có quyền thêm.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: LayoutStandardProductivity) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      team_id: r.team_id,
      layout_std_qty:
        r.layout_std_qty != null ? Number(r.layout_std_qty) : null,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = form.getFieldsValue();
    if (!values.team_id) {
      message.warning("Vui lòng chọn tổ.");
      return;
    }
    setSubmitting(true);
    try {
      await layoutStandardProductivityService.upsert({
        team_id: Number(values.team_id),
        layout_std_qty: values.layout_std_qty ?? null,
      });
      notification.success({
        message: "Lưu năng suất chuẩn theo layout thành công",
      });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      notification.error({
        message: "Lưu thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (row: LayoutStandardProductivity) => {
    if (!canDelete) return;
    Modal.confirm({
      title: "Xác nhận xoá",
      content: `Xoá năng suất chuẩn layout của tổ ${row.team?.name || row.team_id}?`,
      okText: "Xoá",
      okType: "danger",
      cancelText: "Huỷ",
      async onOk() {
        try {
          await layoutStandardProductivityService.deleteByTeam(row.team_id);
          notification.success({ message: "Đã xoá bản ghi" });
          await loadData();
        } catch (err) {
          notification.error({
            message: "Xoá thất bại",
            description: extractAxiosErrorMessage(err),
          });
        }
      },
    });
  };

  const columns: ColumnsType<LayoutStandardProductivity> = [
    {
      title: "Tổ",
      key: "team",
      align: "center",
      render: (_, record) =>
        record.team?.name
          ? `${record.team.name} (${record.team.code})`
          : record.team_id,
    },
    {
      title: "SL chuẩn layout",
      key: "layout_std_qty",
      dataIndex: "layout_std_qty",
      align: "right",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatNumber(v, 4)}</span>
      ),
    },
    {
      title: "Người cập nhật",
      key: "updated_by",
      dataIndex: "updated_by",
      align: "center",
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Cập nhật lúc",
      key: "updated_at",
      dataIndex: "updated_at",
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "—",
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 130,
      align: "center",
      render: (_, record) => (
        <TableActionButtons
          showView={false}
          showEdit={canEdit}
          showDelete={canDelete}
          confirmOnDelete={false}
          onEdit={() => openEdit(record)}
          onDelete={() => handleDelete(record)}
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
        <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
          Tải lại
        </Button>
        {canAdd && (
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm SL chuẩn layout
          </Button>
        )}
      </div>

      <Table<LayoutStandardProductivity>
        rowKey="team_id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={rows}
        pagination={{ pageSize: 20, showSizeChanger: true }}
      />

      <Modal
        title={
          editing
            ? "Cập nhật năng suất chuẩn theo layout"
            : "Thêm năng suất chuẩn theo layout"
        }
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Huỷ"
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <Form.Item name="team_id" label="Tổ" required>
            <Select
              showSearch
              allowClear
              optionFilterProp="label"
              disabled={Boolean(editing)}
              placeholder="Chọn tổ"
              options={teams.map((t) => ({
                label: `${t.name} (${t.code})`,
                value: t.id,
                disabled: !editing && usedTeamIds.has(Number(t.id)),
              }))}
            />
          </Form.Item>
          <Form.Item name="layout_std_qty" label="SL chuẩn layout">
            <InputNumber
              precision={4}
              step={0.0001}
              style={{ width: "100%" }}
              placeholder="Nhập SL chuẩn layout"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
