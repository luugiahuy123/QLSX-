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
import { layoutStandardProductivityService } from "@/services/layoutStandardProductivityService";
import { teamService } from "@/services/teamService";
import type { LayoutStandardProductivity, Team } from "@/types/models";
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

export const LayoutStdTab: React.FC = () => {
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAdd = hasPermission("layout-standard-productivities.create");
  const { menuState, closeMenu, getRowProps } =
    useTableContextMenu<LayoutStandardProductivity>();
  const canEdit = hasPermission("layout-standard-productivities.update");
  const canDelete = hasPermission("layout-standard-productivities.delete");

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<LayoutStandardProductivity[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LayoutStandardProductivity | null>(
    null,
  );
  const [form] = Form.useForm<{
    team_id: string;
    layout_std_qty: number | null;
  }>();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, teamList] = await Promise.all([
        layoutStandardProductivityService.listAll(),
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
        message: "Không thể tải năng suất chuẩn theo layout",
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

  const openEdit = (r: LayoutStandardProductivity) => {
    if (!canEdit) {
      showToast.warning("Bạn không có quyền sửa.");
      return;
    }
    setEditing(r);
    form.setFieldsValue({
      team_id: r.team_id,
      layout_std_qty:
        r.layout_std_qty !== null &&
        r.layout_std_qty !== undefined &&
        r.layout_std_qty !== ""
          ? Number(r.layout_std_qty)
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
      await layoutStandardProductivityService.upsert({
        team_id: String(values.team_id),
        layout_std_qty: values.layout_std_qty ?? null,
      });
      showToast.success({
        message: "Lưu năng suất chuẩn theo layout thành công",
      });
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
      sheetName: "NS chuan layout",
      fileNamePrefix: "DanhMuc_NangSuatChuanLayout",
      columns: [
        { header: "STT", width: 8, value: (_, i) => i + 1 },
        {
          header: "Tổ",
          width: 28,
          value: (r) =>
            r.team?.name ? `${r.team.name} (${r.team.code})` : r.team_id,
        },
        {
          header: "SL chuẩn layout",
          width: 18,
          value: (r) => toExportNumber(r.layout_std_qty),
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

  const columns: ColumnsType<LayoutStandardProductivity> = [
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
      title: "SL chuẩn layout",
      key: "layout_std_qty",
      dataIndex: "layout_std_qty",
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
                disabled: !editing && usedTeamIds.has(String(t.id)),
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
