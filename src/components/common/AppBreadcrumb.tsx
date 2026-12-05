import React from "react";
import { Breadcrumb } from "antd";
import { Link, useLocation } from "react-router-dom";

const ROUTE_TITLES: Record<string, string> = {
  "/": "Trang chủ",
  "/profile": "Thông tin cá nhân",
  "/settings": "Cài đặt hệ thống",
  "/settings/user": "Quản lý người dùng",
  "/settings/departments": "Phòng ban",
  "/settings/positions": "Chức vụ",
  "/settings/roles": "Chức năng",
  "/settings/access-control": "Vai trò & Phân quyền",
  "/settings/user-roles": "Gán vai trò cho người dùng",
  "/san-xuat": "Quản lý sản xuất",
  "/san-xuat/danh-muc": "Danh mục",
  "/san-xuat/nang-suat": "Dữ liệu năng suất",
  "/san-xuat/dau-vao-loi": "Dữ liệu đầu vào lỗi",
  "/san-xuat/bao-cao-nang-suat": "Báo cáo năng suất",
  "/san-xuat/bao-cao-layout": "Báo cáo layout",
};

export const AppBreadcrumb: React.FC = () => {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);

  const items: Array<{ title: React.ReactNode }> = [
    {
      title: <Link to="/">Trang chủ</Link>,
    },
  ];

  let acc = "";
  segments.forEach((seg, idx) => {
    acc += `/${seg}`;
    const label = ROUTE_TITLES[acc] || seg;
    const isLast = idx === segments.length - 1;
    const linkTarget = acc === "/san-xuat" ? "/san-xuat/danh-muc" : acc;
    items.push({
      title: isLast ? <span>{label}</span> : <Link to={linkTarget}>{label}</Link>,
    });
  });

  return <Breadcrumb items={items} />;
};
