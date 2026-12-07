import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Form,
  InputNumber,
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
} from "@ant-design/icons";
import dayjs from "dayjs";
import { standardDailyProductivityService } from "@/services/standardDailyProductivityService";
import { teamService } from "@/services/teamService";
import type { StandardDailyProductivity, Team } from "@/types/models";
import { useAuthStore } from "@/stores/authStore";
import { extractQlsxMutationError } from "@/utils/errors";
import { TableContextMenu } from "@/components/common/TableContextMenu";
import { useTableContextMenu } from "@/hooks/useTableContextMenu";
import { exportToExcel, toExportNumber } from "@/utils/exportExcel";

function formatNumber(val: unknown, digits = 4): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("vi-VN", { maximumFractionDigits: digits });
}

export const StandardDailyTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("standard-daily-productivities.create");
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<StandardDailyProductivity>();
  const canEdit = hasPermission("standard-daily-productivities.update");
  const canDelete = hasPermission("standard-daily-productivities.delete");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<StandardDailyProductivity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StandardDailyProductivity | null>(
    null,
  );
  const [form] = Form.useForm<{ team_id: string; std_qty: number | null }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, teamList] = await Promise.all([
        standardDailyProductivityService.listAll(),
        teamService.listAll(),
      ]);
      const teamMap = new Map<string, Team>(
        teamList.map((t) => [String(t.id), t]),
      );
      setTeams(teamList);
      setRows(
        list.map((r) => ({
          ...r,
          team: r.team ?? teamMap.get(String(r.team_id)) ?? null,
        })),
      );
    } catch (err) {
      showToast.error({
        message: "Không thể tải năng suất theo nhân công",
        description: extractQlsxMutationError(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const usedTeamIds = useMemo(
    () => new Set(rows.map((r) => String(r.team_id))),
    [rows],
  );

  const openCreate = () => {
    if (!canAdd) {
      showToast.warning("Bạn không có quyền thêm.");
      return;
    }
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (r: StandardDailyProductivity) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      team_id: r.team_id,
      std_qty:
        r.std_qty !== null && r.std_qty !== undefined && r.std_qty !== ""
          ? Number(r.std_qty)
          : null,
    });
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (editing && !canEdit) {
      showToast.warning("Bạn không có quyền sửa.");
      return;
    }
    if (!editing && !canAdd) {
      showToast.warning("Bạn không có quyền thêm.");
      return;
    }
    const values = form.getFieldsValue();
    if (!values.team_id) {
      showToast.warning("Vui lòng chọn tổ.");
      return;
    }
    setSubmitting(true);
    try {
      await standardDailyProductivityService.upsert({
        team_id: String(values.team_id),
        std_qty: values.std_qty ?? null,
      });
      showToast.success({ message: "Lưu năng suất theo nhân công thành công" });
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast.error({
        message: "Lưu thất bại",
        description: extractQlsxMutationError(err),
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
          showToast.success({ message: "Đã xoá bản ghi" });
          await loadData();
        } catch (err) {
          showToast.error({
            message: "Xoá thất bại",
            description: extractQlsxMutationError(err),
          });
        }
      },
    });
  };

  const handleExportExcel = () => {
    exportToExcel({
      rows,
      sheetName: "NS nhan cong",
      fileNamePrefix: "DanhMuc_NangSuatNhanCong",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        {
          header: "Tổ",
          width: 28,
          value: (r) =>
            r.team?.name ? `${r.team.name} (${r.team.code})` : r.team_id,
        },
        {
          header: "Số lượng chuẩn",
          width: 18,
          value: (r) => toExportNumber(r.std_qty),
        },
        {
          header: "Người cập nhật",
          width: 22,
          value: (r) => r.updated_by || "",
        },
        {
          header: "Cập nhật lúc",
          width: 18,
          value: (r) =>
            r.updated_at ? dayjs(r.updated_at).format("DD/MM/YYYY HH:mm") : "",
        },
      ],
    });
  };

  const columns: ColumnsType<StandardDailyProductivity> = [
    {
      title: "STT",
      key: "stt",
      width: 80,
      align: "center",
      render: (_, __, idx) => (currentPage - 1) * pageSize + idx + 1,
    },
    {
      title: "Tổ",
      key: "team",
      width: "30%",
      align: "center",
      onCell: () => ({
        style: { whiteSpace: "normal", wordBreak: "break-word" },
      }),
      render: (_, record) =>
        record.team?.name
          ? `${record.team.name} (${record.team.code})`
          : record.team_id,
    },
    {
      title: "Số lượng chuẩn",
      key: "std_qty",
      dataIndex: "std_qty",
      width: "22%",
      align: "center",
      render: (v: unknown) => (
        <span className="tabular-nums">{formatNumber(v, 4)}</span>
      ),
    },
    {
      title: "Người cập nhật",
      key: "updated_by",
      dataIndex: "updated_by",
      width: "24%",
      align: "center",
      onCell: () => ({
        style: { whiteSpace: "normal", wordBreak: "break-word" },
      }),
      render: (v: unknown) => (v as string) || "—",
    },
    {
      title: "Cập nhật lúc",
      key: "updated_at",
      dataIndex: "updated_at",
      width: "20%",
      align: "center",
      render: (v: string | null) =>
        v ? dayjs(v).format("DD/MM/YYYY HH:mm") : "—",
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 14 }}
      >
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={loadData} loading={loading}>
            Tải lại
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExportExcel}
            disabled={rows.length === 0}
          >
            Xuất Excel
          </Button>
        </Space>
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
        onRow={getRowProps}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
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
                  onClick: () => handleDelete(record),
                },
              ]
            : []),
        ]}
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
                disabled: !editing && usedTeamIds.has(String(t.id)),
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
