import React, { useState } from "react";
import { Avatar, Dropdown, Space } from "antd";
import { useQuery } from "@tanstack/react-query";
import { showToast } from "@/utils/toast";
import type { MenuProps } from "antd";
import { ChevronDown, KeyRound, LogOut, Settings, User } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/stores/authStore";
import { authService } from "@/services/authService";
import { hrProfileService } from "@/services/hrProfileService";
import { resolveHrAvatarUrl, resolveStoragePath } from "@/utils/storage";
import { ChangePasswordModal } from "@/components/common/ChangePasswordModal";
import defaultAvatar from "@/assets/images/avatar.png";

interface AppHeaderProps {
  leftNode?: React.ReactNode;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ leftNode }) => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const authUser = useAuthStore((s) => s.authUser);
  const authorization = useAuthStore((s) => s.authorization);
  const roles = useAuthStore((s) => s.rolesList);
  const isAdmin = useAuthStore((s) => s.isAdmin());
  const logoutStore = useAuthStore((s) => s.logout);
  const [changePassOpen, setChangePassOpen] = useState(false);

  const employeeCode = (
    authorization?.employeeCode ||
    authUser?.employeeCode ||
    authUser?.employee_code ||
    authUser?.employeeRef ||
    authUser?.employee_ref ||
    authUser?.msnv ||
    user?.msnv ||
    ""
  ).trim();

  const { data: hrProfile } = useQuery({
    queryKey: ["hr-employee-profile", employeeCode],
    queryFn: () => hrProfileService.getEmployeeByCode(employeeCode),
    enabled: Boolean(employeeCode),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const avatarSrc =
    resolveHrAvatarUrl(hrProfile?.avatarPath) ||
    resolveStoragePath(user?.avatar_url || user?.avatar) ||
    defaultAvatar;

  const displayName =
    hrProfile?.fullName ||
    authUser?.displayName ||
    user?.name ||
    authUser?.email ||
    "Tài khoản";
  const roleSubtitle =
    hrProfile?.currentAssignment?.jobPositionName ||
    hrProfile?.currentAssignment?.jobTitleName ||
    (roles.length > 0
      ? roles.map((r) => r.name).join(", ")
      : isAdmin
        ? "Quản trị hệ thống"
        : authUser?.activeCompanyName || authUser?.email || "QLSX");

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore remote logout failure
    } finally {
      logoutStore();
      showToast.success({
        message: "Đăng xuất thành công",
      });
      navigate("/login", { replace: true });
    }
  };

  const menuItems: MenuProps["items"] = [
    {
      key: "profile",
      icon: <User size={15} />,
      label: "Thông tin cá nhân",
      onClick: () => navigate("/profile"),
    },
    ...(isAdmin
      ? [
          {
            key: "settings",
            icon: <Settings size={15} />,
            label: "Cài đặt hệ thống",
            onClick: () => navigate("/settings"),
          },
        ]
      : []),
    {
      key: "change-password",
      icon: <KeyRound size={15} />,
      label: "Đổi mật khẩu",
      onClick: () => setChangePassOpen(true),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogOut size={15} />,
      label: "Đăng xuất",
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <header
      style={{
        height: 60,
        background: "#ffffff",
        borderBottom: "1px solid #dfe9ed",
        padding: "0 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 40,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {leftNode}
      </div>

      <Dropdown
        menu={{ items: menuItems }}
        trigger={["click"]}
        placement="bottomRight"
      >
        <button
          type="button"
          aria-label="Tùy chọn tài khoản"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            cursor: "pointer",
            padding: "4px 10px",
            borderRadius: 10,
            border: "1px solid transparent",
            background: "transparent",
            transition: "background 150ms ease, border-color 150ms ease",
          }}
        >
          <Avatar size={34} src={avatarSrc} />
          <Space
            direction="vertical"
            size={0}
            style={{ lineHeight: 1.25, textAlign: "left" }}
          >
            <span style={{ fontWeight: 600, fontSize: 13, color: "#17212b" }}>
              {displayName}
            </span>
            <span style={{ fontSize: 11.5, color: "#64748b" }}>
              {roleSubtitle}
            </span>
          </Space>
          <ChevronDown size={14} color="#64748b" aria-hidden="true" />
        </button>
      </Dropdown>

      <ChangePasswordModal
        open={changePassOpen}
        onClose={() => setChangePassOpen(false)}
      />
    </header>
  );
};
