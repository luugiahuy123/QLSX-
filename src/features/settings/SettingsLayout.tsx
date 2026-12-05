import React from "react";
import { Card, Grid, Menu, Typography } from "antd";
import type { MenuProps } from "antd";
import {
  ApartmentOutlined,
  IdcardOutlined,
  KeyOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const SETTINGS_MENU: Array<{
  key: string;
  label: string;
  icon: React.ReactNode;
}> = [
  { key: "/settings/user", label: "Người dùng", icon: <UserOutlined /> },
  {
    key: "/settings/departments",
    label: "Phòng ban",
    icon: <ApartmentOutlined />,
  },
  { key: "/settings/positions", label: "Chức vụ", icon: <IdcardOutlined /> },
  { key: "/settings/roles", label: "Chức năng", icon: <KeyOutlined /> },
  {
    key: "/settings/access-control",
    label: "Vai trò & Phân quyền",
    icon: <SafetyCertificateOutlined />,
  },
  {
    key: "/settings/user-roles",
    label: "Gán vai trò cho người dùng",
    icon: <TeamOutlined />,
  },
];

const TITLES: Record<string, string> = {
  "/settings/user": "Quản lý người dùng",
  "/settings/departments": "Phòng ban",
  "/settings/positions": "Chức vụ",
  "/settings/roles": "Chức năng",
  "/settings/access-control": "Vai trò & Phân quyền",
  "/settings/user-roles": "Gán vai trò cho người dùng",
};

export const SettingsLayout: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isCompact = !screens.lg;

  const activeKey =
    SETTINGS_MENU.find((m) => pathname.startsWith(m.key))?.key ||
    "/settings/user";
  const pageTitle = TITLES[activeKey] || "Cài đặt hệ thống";

  const menuItems: MenuProps["items"] = SETTINGS_MENU.map((m) => ({
    key: m.key,
    icon: m.icon,
    label: m.label,
  }));

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: isCompact ? "1fr" : "248px 1fr",
        gap: 16,
        alignItems: "start",
      }}
    >
      <Card
        className="vg-card"
        style={isCompact ? {} : { position: "sticky", top: 76 }}
        styles={{ body: { padding: 8 } }}
      >
        <div style={{ padding: "8px 12px 10px" }}>
          <Text
            type="secondary"
            style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: 0.4 }}
          >
            QUẢN TRỊ HỆ THỐNG
          </Text>
        </div>
        <Menu
          mode={isCompact ? "horizontal" : "inline"}
          selectedKeys={[activeKey]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0, borderBottom: 0 }}
        />
      </Card>

      <div style={{ minWidth: 0 }}>
        <Card className="vg-card" styles={{ body: { padding: 20 } }}>
          <div
            style={{
              marginBottom: 16,
              paddingBottom: 12,
              borderBottom: "1px solid #e2e8f0",
            }}
          >
            <Title level={4} style={{ margin: 0 }}>
              {pageTitle}
            </Title>
          </div>
          <Outlet />
        </Card>
      </div>
    </div>
  );
};

export default SettingsLayout;
