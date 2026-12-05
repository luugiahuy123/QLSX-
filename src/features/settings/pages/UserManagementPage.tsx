import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  notification,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { userService, type UserPayload } from "@/services/userService";
import { departmentService } from "@/services/departmentService";
import { positionService } from "@/services/positionService";
import type { Department, Position, User } from "@/types/models";
import { resolveStoragePath } from "@/utils/storage";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { TableActionButtons } from "@/components/common/TableActionButtons";
import {
  UserFormDrawer,
  type UserFormRow,
} from "../components/UserFormDrawer";
import defaultAvatar from "@/assets/images/avatar.png";

const { Text } = Typography;

interface UserRow {
  id: number;
  name: string;
  email: string;
  msnv: string;
  phone: string;
  address: string;
  position: string;
  position_id: number | null;
  positionDetail: string;
  department: string;
  department_id: number | null;
  unit: string;
  isAdmin: boolean;
  avatar: string;
}

function toNum(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toRow(u: User): UserRow {
  const deptId = toNum(u.department_id ?? u.department?.id);
  const posId = toNum(u.position_id ?? u.position?.id);
  return {
    id: u.id,
    name: u.name || "",
    email: u.email || "",
    msnv: u.msnv || "",
    phone: u.phone || "",
    address: u.address || "",
    position: u.position?.name || "",
    position_id: posId,
    positionDetail: u.position_detail || "",
    department: u.department?.name || "",
    department_id: deptId,
    unit: u.division || "",
    isAdmin: u.is_admin === true || u.is_admin === 1 || u.is_admin === "1",
    avatar: resolveStoragePath(u.avatar_url || u.avatar),
  };
}

function toApiPayload(row: UserFormRow): UserPayload {
  return {
    name: row.name.trim(),
    msnv: row.msnv.trim(),
    email: row.email.trim(),
    phone: row.phone?.trim() || null,
    address: row.address?.trim() || null,
    department_id: row.department ?? null,
    position_id: row.position ?? null,
    position_detail: row.positionDetail?.trim() || null,
    is_admin: Boolean(row.isAdmin),
    division: row.unit?.trim() || null,
  };
}

export const UserManagementPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);

  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState<number | undefined>();
  const [unitFilter, setUnitFilter] = useState("");
  const [adminFilter, setAdminFilter] = useState<boolean | undefined>();
  const [currentPage, setCurrentPage] = useState(1);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<UserFormRow | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [posRes, deptRes, userRes] = await Promise.all([
        positionService.list(),
        departmentService.list(),
        userService.list(),
      ]);
      setPositions(Array.isArray(posRes.data) ? posRes.data : []);
      setDepartments(Array.isArray(deptRes.data) ? deptRes.data : []);
      setRows((Array.isArray(userRes.data) ? userRes.data : []).map(toRow));
    } catch (err) {
      notification.error({
        message: "Không thể tải danh sách người dùng",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const hit =
          r.name.toLowerCase().includes(q) ||
          r.msnv.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (deptFilter !== undefined && r.department_id !== deptFilter) {
        return false;
      }
      if (unitFilter && r.unit !== unitFilter) {
        return false;
      }
      if (adminFilter !== undefined && r.isAdmin !== adminFilter) {
        return false;
      }
      return true;
    });
  }, [rows, search, deptFilter, unitFilter, adminFilter]);

  const handleOpenCreate = () => {
    setEditing(null);
    setDrawerOpen(true);
  };

  const handleOpenEdit = (r: UserRow) => {
    setEditing({
      id: r.id,
      name: r.name,
      email: r.email,
      msnv: r.msnv,
      phone: r.phone,
      address: r.address,
      position: r.position_id ?? undefined,
      positionDetail: r.positionDetail,
      department: r.department_id ?? undefined,
      unit: r.unit,
      isAdmin: r.isAdmin,
    });
    setDrawerOpen(true);
  };

  const handleSubmit = async (values: UserFormRow) => {
    setSubmitting(true);
    try {
      const payload = toApiPayload(values);
      if (values.id) {
        await userService.update(values.id, payload);
        const { data: fresh } = await userService.show(values.id);
        const mapped = toRow(fresh);
        setRows((prev) => prev.map((r) => (r.id === values.id ? mapped : r)));
        notification.success({ message: "Cập nhật người dùng thành công" });
      } else {
        const { data: created } = await userService.create(payload);
        const createdId = created?.user?.id ?? created?.id;
        if (createdId) {
          const { data: fresh } = await userService.show(createdId);
          setRows((prev) => [toRow(fresh), ...prev]);
        } else {
          await loadAll();
        }
        notification.success({ message: "Thêm người dùng thành công" });
      }
      setDrawerOpen(false);
    } catch (err) {
      notification.error({
        message: "Lưu người dùng thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await userService.remove(id);
      setRows((prev) => prev.filter((r) => r.id !== id));
      notification.success({ message: "Đã xoá người dùng" });
    } catch (err) {
      notification.error({
        message: "Xoá người dùng thất bại",
        description: extractAxiosErrorMessage(err),
      });
    }
  };

  const columns: ColumnsType<UserRow> = [
    {
      title: "STT",
      key: "stt",
      width: 68,
      align: "center",
      fixed: "left",
      render: (_, __, idx) => (currentPage - 1) * 10 + idx + 1,
    },
    {
      title: "Người dùng",
      key: "user",
      width: 260,
      fixed: "left",
      render: (_, r) => (
        <Space size={10}>
          <Avatar src={r.avatar || defaultAvatar} size={36}>
            {(r.name || "U").charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>{r.name}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.email}
            </Text>
          </div>
        </Space>
      ),
    },
    { title: "MSNV", dataIndex: "msnv", width: 110, align: "center" },
    { title: "SĐT", dataIndex: "phone", width: 120 },
    {
      title: "Địa chỉ",
      dataIndex: "address",
      width: 220,
    },
    { title: "Chức vụ", dataIndex: "position", width: 140 },
    {
      title: "Chi tiết chức vụ",
      dataIndex: "positionDetail",
      width: 200,
    },
    { title: "Phòng ban", dataIndex: "department", width: 150 },
    { title: "Bộ phận", dataIndex: "unit", width: 140 },
    {
      title: "Quyền",
      dataIndex: "isAdmin",
      width: 100,
      align: "center",
      render: (isAdmin: boolean) => (
        <Tag color={isAdmin ? "green" : "red"}>{isAdmin ? "Admin" : "User"}</Tag>
      ),
    },
    {
      title: "Thao tác",
      key: "action",
      width: 110,
      align: "center",
      fixed: "right",
      render: (_, r) => (
        <TableActionButtons
          showView={false}
          confirmTitle="Xoá người dùng này?"
          onEdit={() => handleOpenEdit(r)}
          onDelete={() => handleDelete(r.id)}
        />
      ),
    },
  ];

  return (
    <div>
      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", marginBottom: 16 }}
      >
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
            placeholder="Tìm tên, mã NV, email, SĐT…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 240 }}
          />
          <Select
            allowClear
            placeholder="Lọc phòng ban"
            value={deptFilter}
            onChange={(v) => {
              setDeptFilter(v);
              setCurrentPage(1);
            }}
            style={{ width: 180 }}
            options={departments.map((d) => ({ label: d.name, value: d.id }))}
          />
          <Input
            allowClear
            placeholder="Lọc bộ phận"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setCurrentPage(1);
            }}
            style={{ width: 160 }}
          />
          <Select
            allowClear
            placeholder="Quyền"
            value={adminFilter}
            onChange={(v) => {
              setAdminFilter(v);
              setCurrentPage(1);
            }}
            style={{ width: 130 }}
            options={[
              { label: "Admin", value: true },
              { label: "User", value: false },
            ]}
          />
        </Space>

        <Space>
          <Button icon={<ReloadOutlined />} onClick={loadAll} loading={loading}>
            Tải lại
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleOpenCreate}
          >
            Thêm người dùng
          </Button>
        </Space>
      </div>

      <Table<UserRow>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filteredData}
        scroll={{ x: 1450 }}
        pagination={{
          current: currentPage,
          pageSize: 10,
          showSizeChanger: false,
          showTotal: (t) => `Tổng ${t} người dùng`,
          onChange: (p) => setCurrentPage(p),
        }}
      />

      <UserFormDrawer
        open={drawerOpen}
        initialValue={editing}
        departments={departments}
        positions={positions}
        submitting={submitting}
        onClose={() => setDrawerOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  );
};

export default UserManagementPage;
