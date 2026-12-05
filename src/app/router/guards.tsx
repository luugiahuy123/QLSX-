import React, { useEffect, useState } from "react";
import { notification } from "antd";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  isAdminFlag,
  isFirstPasswordNotChanged,
  useAuthStore,
} from "@/stores/authStore";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";

function useHydrateMe() {
  const token = useAuthStore((s) => s.token);
  const meLoaded = useAuthStore((s) => s.meLoaded);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const [checking, setChecking] = useState(
    Boolean(localStorage.getItem("auth_token") && !meLoaded),
  );

  useEffect(() => {
    const lsToken = localStorage.getItem("auth_token");
    if (lsToken && !token) {
      useAuthStore.getState().setToken(lsToken);
    }
    if (lsToken && !meLoaded) {
      setChecking(true);
      fetchMe().finally(() => setChecking(false));
    } else {
      setChecking(false);
    }
  }, [token, meLoaded, fetchMe]);

  return { token: token || localStorage.getItem("auth_token"), checking };
}

export const RequireAuth: React.FC = () => {
  const location = useLocation();
  const { token, checking } = useHydrateMe();
  const user = useAuthStore((s) => s.user);

  if (checking) {
    return <FullScreenLoader tip="Đang xác thực phiên đăng nhập..." />;
  }

  if (!token) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (isFirstPasswordNotChanged(user?.is_first_password_changed)) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return (
      <Navigate
        to={`/change-password-first-time?redirect=${redirect}`}
        replace
      />
    );
  }

  return <Outlet />;
};

export const ForcePasswordGuard: React.FC = () => {
  const location = useLocation();
  const { token, checking } = useHydrateMe();
  const user = useAuthStore((s) => s.user);

  if (checking) {
    return <FullScreenLoader tip="Đang kiểm tra tài khoản..." />;
  }

  if (!token) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (!isFirstPasswordNotChanged(user?.is_first_password_changed)) {
    const params = new URLSearchParams(location.search);
    const back = params.get("redirect") || "/";
    return <Navigate to={back} replace />;
  }

  return <Outlet />;
};

export const GuestOnly: React.FC = () => {
  const { token, checking } = useHydrateMe();
  if (checking) {
    return <FullScreenLoader />;
  }
  if (token) {
    return <Navigate to="/settings" replace />;
  }
  return <Outlet />;
};

export const RequireAdmin: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const meLoaded = useAuthStore((s) => s.meLoaded);
  const isAdmin = isAdminFlag(user?.is_admin);

  useEffect(() => {
    if (meLoaded && !isAdmin) {
      notification.warning({
        message: "Không có quyền truy cập",
        description: "Trang này chỉ dành cho quản trị viên.",
      });
    }
  }, [meLoaded, isAdmin]);

  if (!meLoaded) {
    return <FullScreenLoader />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};
