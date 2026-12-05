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
import { standardDailyProductivityService } from "@/services/standardDailyProductivityService";
import { teamService } from "@/services/teamService";
import type { StandardDailyProductivity, Team } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";

function formatNumber(val: unknown, digits = 4): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("vi-VN", { maximumFractionDigits: digits });
}

export const StandardDailyTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("NSTN-ADD");
  const canEdit = hasPermission("NSTN-EDIT");
  const canDelete = hasPermission("NSTN-DELETE");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<StandardDailyProductivity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StandardDailyProductivity | null>(
    null,
  );
  const [form] = Form.useForm<{ team_id: number; std_qty: number | null }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, teamList] = await Promise.all([
        standardDailyProductivityService.listAll(),
        teamService.listAll(),
      ]);
      setTeams(teamList);
      setRows(list);
    } catch (err) {
      notification.error({
        message: "Không thể tải năng suất theo nhân công",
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

  const openEdit = (r: StandardDailyProductivity) => {
    if (!canEdit) {
      message.warning("Bạn không có quyền sửa.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      team_id: r.team_id,
      std_qty: r.std_qty != null ? Number(r.std_qty) : null,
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
      await standardDailyProductivityService.upsert({
        team_id: Number(values.team_id),
        std_qty: values.std_qty ?? null,
      });
      notification.success({ message: "Lưu năng suất theo nhân công thành công" });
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

  const handleDelete = (row: StandardDailyProductivity) => {
    if (!canDelete) return;
    Modal.confirm({
      title: "Xác nhận xoá",
      content: `Xoá năng suất chuẩn của tổ ${row.team?.name || row.team_id}?`,
      okText: "Xoá",
      okType: "danger",
      cancelText: "Huỷ",
      async onOk() {
        try {
          await standardDailyProductivityService.deleteByTeam(row.team_id);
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

  const columns: ColumnsType<StandardDailyProductivity> = [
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
      title: "Số lượng chuẩn",
      key: "std_qty",
      dataIndex: "std_qty",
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
            Thêm năng suất chuẩn
          </Button>
        )}
      </div>

      <Table<StandardDailyProductivity>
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
            ? "Cập nhật năng suất theo nhân công"
            : "Thêm năng suất theo nhân công"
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
          <Form.Item name="std_qty" label="Số lượng chuẩn">
            <InputNumber
              precision={4}
              step={0.0001}
              style={{ width: "100%" }}
              placeholder="Nhập số lượng chuẩn"
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
