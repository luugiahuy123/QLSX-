import React, { useEffect, useState } from "react";
import { Button, Drawer, Grid, Layout } from "antd";
import {
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
} from "@ant-design/icons";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { AppHeader } from "./AppHeader";
import { AppFooter } from "./AppFooter";
import { AppBreadcrumb } from "@/components/common/AppBreadcrumb";

const { Sider, Content } = Layout;
const { useBreakpoint } = Grid;

export const MainLayout: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = screens.md === false;
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!isMobile) {
      setDrawerOpen(false);
    }
  }, [isMobile]);

  const leftToggle = isMobile ? (
    <Button
      type="text"
      icon={<MenuOutlined />}
      onClick={() => setDrawerOpen(true)}
      aria-label="Mở menu điều hướng"
    />
  ) : (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <Button
        type="text"
        icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        onClick={() => setCollapsed((c) => !c)}
        aria-label="Thu gọn/Mở rộng thanh điều hướng"
      />
      <AppBreadcrumb />
    </div>
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      {!isMobile && (
        <Sider
          collapsible
          collapsed={collapsed}
          trigger={null}
          width={256}
          collapsedWidth={72}
          style={{
            position: "sticky",
            top: 0,
            height: "100vh",
            overflowY: "auto",
            background: "#0b4d63",
            zIndex: 50,
          }}
        >
          <Sidebar collapsed={collapsed} />
        </Sider>
      )}

      {isMobile && (
        <Drawer
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          width={256}
          styles={{ body: { padding: 0, background: "#0b4d63" } }}
          closable={false}
        >
          <Sidebar collapsed={false} onNavigate={() => setDrawerOpen(false)} />
        </Drawer>
      )}

      <Layout style={{ minWidth: 0 }}>
        <AppHeader leftNode={leftToggle} />
        <Content
          style={{
            padding: isMobile ? "12px" : "20px 24px",
            flex: 1,
            minWidth: 0,
          }}
        >
          <Outlet />
        </Content>
        {!isMobile && <AppFooter />}
      </Layout>
    </Layout>
  );
};
