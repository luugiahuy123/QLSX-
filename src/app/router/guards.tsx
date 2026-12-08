import React, { useEffect } from "react";
import { showToast } from "@/utils/toast";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { isFirstPasswordNotChanged, useAuthStore } from "@/stores/authStore";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";
import { sanitizeRedirectPath } from "@/utils/redirect";

function useHydrateSession() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);

  useEffect(() => {
    if (!sessionChecked) {
      void hydrateSession();
    }
  }, [sessionChecked, hydrateSession]);

  return { isAuthenticated, checking: !sessionChecked };
}

export const RequireAuth: React.FC = () => {
  const location = useLocation();
  const { isAuthenticated, checking } = useHydrateSession();
  const user = useAuthStore((s) => s.user);

  if (checking) {
    return <FullScreenLoader tip="Đang xác thực phiên đăng nhập..." />;
  }

  if (!isAuthenticated) {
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
  const { isAuthenticated, checking } = useHydrateSession();
  const user = useAuthStore((s) => s.user);

  if (checking) {
    return <FullScreenLoader tip="Đang kiểm tra tài khoản..." />;
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (!isFirstPasswordNotChanged(user?.is_first_password_changed)) {
    const params = new URLSearchParams(location.search);
    const back = sanitizeRedirectPath(params.get("redirect"));
    return <Navigate to={back} replace />;
  }

  return <Outlet />;
};

export const GuestOnly: React.FC = () => {
  const { isAuthenticated, checking } = useHydrateSession();

  if (checking) {
    return <FullScreenLoader />;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export const RequireAdmin: React.FC = () => {
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const isAdmin = useAuthStore((s) => s.isAdmin());

  useEffect(() => {
    if (sessionChecked && !isAdmin) {
      showToast.warning({
        message: "Không có quyền truy cập",
        description: "Trang này chỉ dành cho quản trị viên.",
      });
    }
  }, [sessionChecked, isAdmin]);

  if (!sessionChecked) {
    return <FullScreenLoader />;
  }

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export const DANH_MUC_VIEW_PERMS = [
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

export const DefaultLandingRedirect: React.FC = () => {
  const isAdmin = useAuthStore((s) => s.isAdmin());
  const hasPermission = useAuthStore((s) => s.hasPermission);
  useAuthStore((s) => s.authorization);

  let target = "/profile";
  if (isAdmin || DANH_MUC_VIEW_PERMS.some((p) => hasPermission(p))) {
    target = "/san-xuat/danh-muc";
  } else if (hasPermission("productivity-entries.view")) {
    target = "/san-xuat/nang-suat";
  } else if (hasPermission("data-errors.view")) {
    target = "/san-xuat/dau-vao-loi";
  } else if (hasPermission("productivity-reports.view")) {
    target = "/san-xuat/bao-cao-nang-suat";
  } else if (
    hasPermission("data-errors.view") &&
    hasPermission("productivity-entries.view")
  ) {
    target = "/san-xuat/bao-cao-layout";
  } else if (isAdmin) {
    target = "/settings/user";
  }

  return <Navigate to={target} replace />;
};
