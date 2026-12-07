import React from "react";
import { Card, Grid, Menu, Typography } from "antd";
import type { MenuProps } from "antd";
import {
  AppstoreOutlined,
  IdcardOutlined,
  KeyOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { ShieldCheck } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const SETTINGS_MENU: Array<{
  key: string;
  label: string;
  icon: React.ReactNode;
}> = [
  {
    key: "/settings/user",
    label: "Nhân viên QLSX",
    icon: <TeamOutlined />,
  },
  {
    key: "/settings/menus",
    label: "Module & Quyền",
    icon: <AppstoreOutlined />,
  },
  {
    key: "/settings/roles",
    label: "Quản lý Role",
    icon: <IdcardOutlined />,
  },
  {
    key: "/settings/access-control",
    label: "Phân quyền cho Role",
    icon: <SafetyCertificateOutlined />,
  },
  {
    key: "/settings/user-roles",
    label: "Gán Role nhân viên",
    icon: <KeyOutlined />,
  },
];

const TITLES: Record<string, string> = {
  "/settings/user": "Nhân viên được phép vào QLSX",
  "/settings/menus": "Quản lý Module, Action & Permission",
  "/settings/roles": "Quản lý Role",
  "/settings/access-control": "Phân quyền cho Role",
  "/settings/user-roles": "Gán Role cho nhân viên",
};

export const SettingsLayout: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const screens = useBreakpoint();
  const isCompact = !screens.lg;

  const activeKey =
    SETTINGS_MENU.find(
      (m) => pathname === m.key || pathname.startsWith(`${m.key}/`),
    )?.key || "/settings/user";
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
        gridTemplateColumns: isCompact ? "1fr" : "256px 1fr",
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
            QUẢN TRỊ PHÂN QUYỀN QLSX
          </Text>
        </div>
        <Menu
          className="vg-settings-menu"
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
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 16,
              paddingBottom: 14,
              borderBottom: "1px solid #e2edf2",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                className="vg-page-header__icon"
                style={{ width: 36, height: 36, borderRadius: 9 }}
              >
                <ShieldCheck size={18} />
              </div>
              <Title level={4} style={{ margin: 0, color: "#0b3a4b" }}>
                {pageTitle}
              </Title>
            </div>
          </div>
          <Outlet />
        </Card>
      </div>
    </div>
  );
};

export default SettingsLayout;
