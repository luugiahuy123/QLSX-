import React, { useEffect, useMemo, useState } from "react";
import { Menu } from "antd";
import type { MenuProps } from "antd";
import {
  AlertTriangle,
  BarChart3,
  Database,
  Factory,
  Home,
  LineChart,
  PieChart,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import logoImg from "@/assets/images/logo.png";

interface SidebarProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onNavigate }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const activeKey = useMemo(() => {
    const p = location.pathname;
    if (p === "/") return "home";
    if (p.startsWith("/san-xuat/danh-muc")) return "production-danh-muc";
    if (p.startsWith("/san-xuat/nang-suat")) return "production-nang-suat";
    if (p.startsWith("/san-xuat/dau-vao-loi")) return "production-dau-vao-loi";
    if (p.startsWith("/san-xuat/bao-cao-nang-suat")) return "report-nang-suat";
    if (p.startsWith("/san-xuat/bao-cao-layout")) return "report-layout";
    return "";
  }, [location.pathname]);

  const routeOpenKeys = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith("/san-xuat/bao-cao")) return ["production", "report"];
    if (p.startsWith("/san-xuat")) return ["production"];
    return [];
  }, [location.pathname]);

  const [openKeys, setOpenKeys] = useState<string[]>(routeOpenKeys);

  useEffect(() => {
    if (!collapsed && routeOpenKeys.length > 0) {
      setOpenKeys((prev) => Array.from(new Set([...prev, ...routeOpenKeys])));
    }
  }, [collapsed, routeOpenKeys]);

  const items: MenuProps["items"] = [
    {
      key: "home",
      icon: <Home size={16} />,
      label: "Trang chủ",
    },
    {
      key: "production",
      icon: <Factory size={16} />,
      label: "Quản lý sản xuất",
      children: [
        {
          key: "production-danh-muc",
          icon: <Database size={15} />,
          label: "Danh mục",
        },
        {
          key: "production-nang-suat",
          icon: <LineChart size={15} />,
          label: "Dữ liệu năng suất",
        },
        {
          key: "production-dau-vao-loi",
          icon: <AlertTriangle size={15} />,
          label: "Dữ liệu lỗi",
        },
        {
          key: "report",
          icon: <BarChart3 size={15} />,
          label: "Báo cáo",
          children: [
            {
              key: "report-nang-suat",
              icon: <LineChart size={14} />,
              label: "Năng suất",
            },
            {
              key: "report-layout",
              icon: <PieChart size={14} />,
              label: "Thống kê lỗi",
            },
          ],
        },
      ],
    },
  ];

  const keyToPath: Record<string, string> = {
    home: "/",
    "production-danh-muc": "/san-xuat/danh-muc",
    "production-nang-suat": "/san-xuat/nang-suat",
    "production-dau-vao-loi": "/san-xuat/dau-vao-loi",
    "report-nang-suat": "/san-xuat/bao-cao-nang-suat",
    "report-layout": "/san-xuat/bao-cao-layout",
  };

  const handleClick: MenuProps["onClick"] = ({ key }) => {
    const target = keyToPath[key];
    if (target) {
      navigate(target);
      onNavigate?.();
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          navigate("/");
          onNavigate?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            navigate("/");
            onNavigate?.();
          }
        }}
        style={{
          height: 60,
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "flex-start",
          gap: 10,
          padding: collapsed ? "0 8px" : "0 16px",
          borderBottom: "1px solid rgba(255,255,255,0.08)",
          cursor: "pointer",
          background: "#0a141a",
        }}
      >
        <img
          src={logoImg}
          alt="Vinh Gia Logo"
          style={{
            height: 32,
            width: 32,
            objectFit: "contain",
            borderRadius: 6,
            background: "#fff",
            padding: 2,
          }}
        />
        {!collapsed && (
          <div style={{ overflow: "hidden" }}>
            <div
              style={{
                color: "#ffffff",
                fontWeight: 700,
                fontSize: 14,
                lineHeight: 1.2,
                whiteSpace: "nowrap",
              }}
            >
              VINH GIA QLSX
            </div>
            <div
              style={{
                color: "#94a3b8",
                fontSize: 11,
                whiteSpace: "nowrap",
              }}
            >
              Production ERP
            </div>
          </div>
        )}
      </div>

      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={activeKey ? [activeKey] : []}
        openKeys={collapsed ? [] : openKeys}
        onOpenChange={(keys) => setOpenKeys(keys)}
        onClick={handleClick}
        items={items}
        style={{ flex: 1, borderRight: 0, paddingTop: 8 }}
      />
    </div>
  );
};
