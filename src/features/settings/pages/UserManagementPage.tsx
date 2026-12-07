import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Button,
  Card,
  Col,
  Input,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  KeyOutlined,
  ReloadOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { rbacService } from "@/services/rbacService";
import type { RbacUserDto } from "@/types/rbac";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { showToast } from "@/utils/toast";

const { Text } = Typography;

export const UserManagementPage: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<RbacUserDto[]>([]);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const list = await rbacService.getUsers();
      setUsers(list);
    } catch (err) {
      showToast.error({
        message: "Không thể tải danh sách nhân viên QLSX",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.employeeCode || "").toLowerCase().includes(q) ||
        (u.displayName || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q),
    );
  }, [users, search]);

  const columns: ColumnsType<RbacUserDto> = [
    {
      title: "STT",
      key: "stt",
      width: 70,
      align: "center",
      render: (_, __, idx) => (
        <span className="tabular-nums">
          {(currentPage - 1) * pageSize + idx + 1}
        </span>
      ),
    },
    {
      title: "Mã nhân viên",
      dataIndex: "employeeCode",
      width: 150,
      align: "center",
      render: (code: string) => (
        <Tag color="blue" className="tabular-nums" style={{ margin: 0 }}>
          {code || "—"}
        </Tag>
      ),
    },
    {
      title: "Họ tên",
      key: "displayName",
      align: "left",
      render: (_, r) => (
        <Space size={10}>
          <Avatar size={32} style={{ background: "#0e6481", flexShrink: 0 }}>
            {(r.displayName || r.username || r.employeeCode || "U")
              .charAt(0)
              .toUpperCase()}
          </Avatar>
          <span
            style={{
              fontWeight: 600,
              color: "#0f172a",
              whiteSpace: "normal",
              wordBreak: "break-word",
            }}
          >
            {r.displayName || r.username || "—"}
          </span>
        </Space>
      ),
    },
    {
      title: "Tài khoản",
      dataIndex: "username",
      width: 180,
      align: "left",
      render: (val?: string | null) => (
        <Text style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {val || "—"}
        </Text>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      align: "left",
      render: (val?: string | null) => (
        <span style={{ whiteSpace: "normal", wordBreak: "break-word" }}>
          {val || "—"}
        </span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      render: (_, r) => (
        <Button
          size="small"
          icon={<KeyOutlined />}
          disabled={!r.employeeCode}
          onClick={() =>
            navigate(
              `/settings/user-roles?employeeCode=${encodeURIComponent(r.employeeCode)}`,
            )
          }
        >
          Gán Role
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12}>
          <Card size="small" style={{ background: "#f8fbfd" }}>
            <Statistic
              title="Tổng nhân viên được phép vào QLSX"
              value={users.length}
              valueStyle={{ color: "#0b4d63", fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12}>
          <Card size="small" style={{ background: "#f8fbfd" }}>
            <Statistic
              title="Kết quả lọc hiện tại"
              value={filteredData.length}
              valueStyle={{ color: "#0e6481", fontWeight: 700 }}
            />
          </Card>
        </Col>
      </Row>

      <div
        className="vg-filter-bar"
        style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}
      >
        <Input
          allowClear
          prefix={<SearchOutlined style={{ color: "#94a3b8" }} />}
          placeholder="Tìm theo MSNV (VD: VGNV00162), họ tên, tài khoản, email…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
          style={{ width: 380, maxWidth: "100%" }}
        />

        <Button icon={<ReloadOutlined />} onClick={loadUsers} loading={loading}>
          Tải lại
        </Button>
      </div>

      <Table<RbacUserDto>
        rowKey={(r) => `${r.employeeCode}-${r.username || ""}`}
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={filteredData}
        scroll={{ x: 780 }}
        pagination={{
          current: currentPage,
          pageSize,
          showSizeChanger: true,
          pageSizeOptions: [20, 50, 100],
          showTotal: (t) => `Tổng ${t} nhân viên`,
          onChange: (p, ps) => {
            setCurrentPage(p);
            setPageSize(ps);
          },
        }}
      />
    </Space>
  );
};

export default UserManagementPage;
