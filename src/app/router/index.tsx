import { lazy } from "react";
import { Navigate, createBrowserRouter } from "react-router-dom";
import { MainLayout } from "@/layouts/MainLayout";
import { PageTitle } from "./PageTitle";
import {
  ForcePasswordGuard,
  GuestOnly,
  RequireAdmin,
  RequireAuth,
} from "./guards";

const LoginPage = lazy(() => import("@/features/auth/pages/LoginPage"));
const ChangePasswordFirstTimePage = lazy(
  () => import("@/features/auth/pages/ChangePasswordFirstTimePage"),
);
const HomePage = lazy(() => import("@/features/home/pages/HomePage"));
const ProfilePage = lazy(() => import("@/features/profile/pages/ProfilePage"));

const SettingsLayout = lazy(
  () => import("@/features/settings/SettingsLayout"),
);
const UserManagementPage = lazy(
  () => import("@/features/settings/pages/UserManagementPage"),
);
const DepartmentManagementPage = lazy(
  () => import("@/features/settings/pages/DepartmentManagementPage"),
);
const PositionManagementPage = lazy(
  () => import("@/features/settings/pages/PositionManagementPage"),
);
const RoleManagementPage = lazy(
  () => import("@/features/settings/pages/RoleManagementPage"),
);
const AccessControlPage = lazy(
  () => import("@/features/settings/pages/AccessControlPage"),
);
const UserRolePage = lazy(
  () => import("@/features/settings/pages/UserRolePage"),
);

const DanhMucPage = lazy(
  () => import("@/features/danh-muc/pages/DanhMucPage"),
);
const ProductivityPage = lazy(
  () => import("@/features/productivity/pages/ProductivityPage"),
);
const DataErrorPage = lazy(
  () => import("@/features/data-error/pages/DataErrorPage"),
);
const ProductivityReportPage = lazy(
  () => import("@/features/reports/pages/ProductivityReportPage"),
);
const LayoutErrorReportPage = lazy(
  () => import("@/features/reports/pages/LayoutErrorReportPage"),
);

export const router = createBrowserRouter([
  {
    element: <GuestOnly />,
    children: [
      {
        path: "/login",
        element: (
          <PageTitle title="Đăng nhập">
            <LoginPage />
          </PageTitle>
        ),
      },
    ],
  },
  {
    element: <ForcePasswordGuard />,
    children: [
      {
        path: "/change-password-first-time",
        element: (
          <PageTitle title="Đổi mật khẩu lần đầu">
            <ChangePasswordFirstTimePage />
          </PageTitle>
        ),
      },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        path: "/",
        element: <MainLayout />,
        children: [
          {
            index: true,
            element: (
              <PageTitle title="Trang chủ">
                <HomePage />
              </PageTitle>
            ),
          },
          {
            path: "profile",
            element: (
              <PageTitle title="Thông tin cá nhân">
                <ProfilePage />
              </PageTitle>
            ),
          },
          {
            path: "settings",
            element: <RequireAdmin />,
            children: [
              {
                element: (
                  <PageTitle title="Cài đặt hệ thống">
                    <SettingsLayout />
                  </PageTitle>
                ),
                children: [
                  {
                    index: true,
                    element: <Navigate to="/settings/user" replace />,
                  },
                  {
                    path: "user",
                    element: (
                      <PageTitle title="Quản lý người dùng">
                        <UserManagementPage />
                      </PageTitle>
                    ),
                  },
                  {
                    path: "departments",
                    element: (
                      <PageTitle title="Phòng ban">
                        <DepartmentManagementPage />
                      </PageTitle>
                    ),
                  },
                  {
                    path: "positions",
                    element: (
                      <PageTitle title="Chức vụ">
                        <PositionManagementPage />
                      </PageTitle>
                    ),
                  },
                  {
                    path: "roles",
                    element: (
                      <PageTitle title="Chức năng">
                        <RoleManagementPage />
                      </PageTitle>
                    ),
                  },
                  {
                    path: "access-control",
                    element: (
                      <PageTitle title="Vai trò & Phân quyền">
                        <AccessControlPage />
                      </PageTitle>
                    ),
                  },
                  {
                    path: "user-roles",
                    element: (
                      <PageTitle title="Gán vai trò cho người dùng">
                        <UserRolePage />
                      </PageTitle>
                    ),
                  },
                ],
              },
            ],
          },
          {
            path: "san-xuat",
            children: [
              {
                index: true,
                element: <Navigate to="/san-xuat/danh-muc" replace />,
              },
              {
                path: "danh-muc",
                element: (
                  <PageTitle title="Danh mục">
                    <DanhMucPage />
                  </PageTitle>
                ),
              },
              {
                path: "nang-suat",
                element: (
                  <PageTitle title="Dữ liệu năng suất">
                    <ProductivityPage />
                  </PageTitle>
                ),
              },
              {
                path: "dau-vao-loi",
                element: (
                  <PageTitle title="Dữ liệu đầu vào lỗi">
                    <DataErrorPage />
                  </PageTitle>
                ),
              },
              {
                path: "bao-cao-nang-suat",
                element: (
                  <PageTitle title="Báo cáo năng suất">
                    <ProductivityReportPage />
                  </PageTitle>
                ),
              },
              {
                path: "bao-cao-layout",
                element: (
                  <PageTitle title="Báo cáo layout">
                    <LayoutErrorReportPage />
                  </PageTitle>
                ),
              },
            ],
          },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
