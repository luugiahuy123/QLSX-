import React, { startTransition, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Database,
  Factory,
  Home,
  LineChart,
  LogOut,
  PieChart,
  Settings,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { authService } from "@/services/authService";
import { showToast } from "@/utils/toast";
import logoImg from "@/assets/images/logo-white.png";
import { VMesWordmark } from "@/components/common/VMesWordmark";
import "./Sidebar.css";

interface SidebarProps {
  collapsed: boolean;
  onNavigate?: () => void;
}

interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

const DANH_MUC_VIEW_PERMS = [
  "error-codes.view",
  "workshops.view",
  "teams.view",
  "stages.view",
  "standard-coefficients.view",
  "layout-coefficients.view",
  "standard-daily-productivities.view",
  "layout-standard-productivities.view",
  "standard-product-areas.view",
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onNavigate }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const logoutStore = useAuthStore((s) => s.logout);
  const isAdmin = useAuthStore((s) => s.isAdmin());
  const hasPermission = useAuthStore((s) => s.hasPermission);
  useAuthStore((s) => s.authorization);

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    production: true,
    report: true,
    admin: true,
  });

  const toggleGroup = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const go = (path: string) => {
    startTransition(() => {
      navigate(path);
    });
    onNavigate?.();
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore remote logout error
    } finally {
      logoutStore();
      showToast.success({ message: "Đăng xuất thành công" });
      navigate("/login", { replace: true });
      onNavigate?.();
    }
  };

  const canViewDanhMuc =
    isAdmin || DANH_MUC_VIEW_PERMS.some((perm) => hasPermission(perm));
  const canViewEntries = hasPermission("productivity-entries.view");
  const canViewErrors = hasPermission("data-errors.view");
  const canViewProductivityReport = hasPermission("productivity-reports.view");
  const canViewErrorReport = canViewErrors && canViewEntries;

  const productionItems: NavItem[] = [
    ...(canViewDanhMuc
      ? [{ path: "/san-xuat/danh-muc", label: "Danh mục", icon: Database }]
      : []),
    ...(canViewEntries
      ? [
          {
            path: "/san-xuat/nang-suat",
            label: "Dữ liệu năng suất",
            icon: LineChart,
          },
        ]
      : []),
    ...(canViewErrors
      ? [
          {
            path: "/san-xuat/dau-vao-loi",
            label: "Dữ liệu lỗi",
            icon: AlertTriangle,
          },
        ]
      : []),
  ];

  const reportItems: NavItem[] = [
    ...(canViewProductivityReport
      ? [
          {
            path: "/san-xuat/bao-cao-nang-suat",
            label: "Báo cáo năng suất",
            icon: LineChart,
          },
        ]
      : []),
    ...(canViewErrorReport
      ? [
          {
            path: "/san-xuat/bao-cao-layout",
            label: "Thống kê lỗi",
            icon: PieChart,
          },
        ]
      : []),
  ];

  const groups: Array<{
    key: string;
    label: string;
    icon: LucideIcon;
    items: NavItem[];
  }> = [
    ...(productionItems.length > 0
      ? [
          {
            key: "production",
            label: "QUẢN LÝ SẢN XUẤT",
            icon: Factory,
            items: productionItems,
          },
        ]
      : []),
    ...(reportItems.length > 0
      ? [
          {
            key: "report",
            label: "BÁO CÁO",
            icon: BarChart3,
            items: reportItems,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            key: "admin",
            label: "QUẢN TRỊ",
            icon: Settings,
            items: [
              {
                path: "/settings",
                label: "Cài đặt hệ thống",
                icon: Settings,
              },
            ],
          },
        ]
      : []),
  ];

  const isPathActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  return (
    <aside
      className={`vg-sidebar ${collapsed ? "vg-sidebar--collapsed" : ""}`}
      aria-label="Menu điều hướng chính"
    >
      {/* Brand Header */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => go("/")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            go("/");
          }
        }}
        className={`vg-sidebar-brand ${collapsed ? "vg-sidebar-brand--collapsed" : ""}`}
      >
        <div className="vg-sidebar-logo-wrap">
          <img src={logoImg} alt="Vinh Gia Logo" />
        </div>
        {!collapsed && (
          <>
            <VMesWordmark variant="dark" size="sm" />
            <div className="vg-sidebar-brand-sub">
              HỆ THỐNG QUẢN LÝ SẢN XUẤT
            </div>
          </>
        )}
      </div>

      {/* Navigation Sections */}
      <nav className="vg-sidebar-nav">
        <button
          type="button"
          onClick={() => go("/")}
          title={collapsed ? "Trang chủ" : undefined}
          className={`vg-sidebar-overview-btn ${isPathActive("/") ? "is-active" : ""}`}
        >
          <Home size={17} style={{ flexShrink: 0 }} />
          {!collapsed && <span>TRANG CHỦ</span>}
        </button>

        {groups.map((group) => {
          const GroupIcon = group.icon;
          const isOpen = Boolean(openGroups[group.key]);

          return (
            <div key={group.key}>
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                title={collapsed ? group.label : undefined}
                aria-expanded={isOpen}
                className="vg-sidebar-group-btn"
              >
                <GroupIcon size={17} style={{ flexShrink: 0 }} />
                {!collapsed && (
                  <>
                    <span style={{ flex: 1 }}>{group.label}</span>
                    {isOpen ? (
                      <ChevronUp size={15} />
                    ) : (
                      <ChevronDown size={15} />
                    )}
                  </>
                )}
              </button>

              {(collapsed || isOpen) && (
                <div className="vg-sidebar-group-items">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isPathActive(item.path);
                    return (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => go(item.path)}
                        title={collapsed ? item.label : undefined}
                        className={`vg-sidebar-item-btn ${active ? "is-active" : ""}`}
                      >
                        <Icon size={16} />
                        {!collapsed && <span>{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer Actions */}
      <div className="vg-sidebar-footer">
        <button
          type="button"
          onClick={() => go("/profile")}
          title={collapsed ? "Hồ sơ cá nhân" : undefined}
          className={`vg-sidebar-footer-btn ${isPathActive("/profile") ? "is-active" : ""}`}
        >
          <UserCircle2 size={17} style={{ flexShrink: 0 }} />
          {!collapsed && <span>Hồ sơ cá nhân</span>}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? "Đăng xuất" : undefined}
          className="vg-sidebar-footer-btn vg-sidebar-footer-btn--logout"
        >
          <LogOut size={17} style={{ flexShrink: 0 }} />
          {!collapsed && <span>Đăng xuất</span>}
        </button>
      </div>
    </aside>
  );
};
