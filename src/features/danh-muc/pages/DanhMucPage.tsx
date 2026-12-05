import React, { useEffect, useMemo, useState } from "react";
import { Card, Result, Tabs } from "antd";
import type { TabsProps } from "antd";
import { useAuthStore, isAdminFlag } from "@/stores/authStore";
import { PageHeader } from "@/components/common/PageHeader";
import { MaLoiTab } from "../components/MaLoiTab";
import { XuongTab } from "../components/XuongTab";
import { ToTab } from "../components/ToTab";
import { CongDoanTab } from "../components/CongDoanTab";
import { HeSoChuanTab } from "../components/HeSoChuanTab";
import { LayoutCoeffTab } from "../components/LayoutCoeffTab";
import { StandardDailyTab } from "../components/StandardDailyTab";
import { LayoutStdTab } from "../components/LayoutStdTab";
import { StandardProductAreaTab } from "../components/StandardProductAreaTab";

interface TabDef {
  key: string;
  label: string;
  perm: string;
  render: () => React.ReactNode;
}

const TAB_DEFS: TabDef[] = [
  {
    key: "ma-loi",
    label: "Mã lỗi",
    perm: "ML-VIEW",
    render: () => <MaLoiTab />,
  },
  {
    key: "xuong",
    label: "Xưởng",
    perm: "XUONG-VIEW",
    render: () => <XuongTab />,
  },
  { key: "to", label: "Tổ", perm: "TO-VIEW", render: () => <ToTab /> },
  {
    key: "cong-doan",
    label: "Công đoạn",
    perm: "CD-VIEW",
    render: () => <CongDoanTab />,
  },
  {
    key: "he-so-chuan",
    label: "Hệ số chuẩn",
    perm: "HSC-VIEW",
    render: () => <HeSoChuanTab />,
  },
  {
    key: "layout",
    label: "Hệ số layout",
    perm: "HSL-VIEW",
    render: () => <LayoutCoeffTab />,
  },
  {
    key: "nang-suat-theo-ngay",
    label: "Năng suất theo nhân công",
    perm: "NSTN-VIEW",
    render: () => <StandardDailyTab />,
  },
  {
    key: "nang-suat-chuan-theo-layout",
    label: "Năng suất chuẩn theo layout",
    perm: "NSL-VIEW",
    render: () => <LayoutStdTab />,
  },
  {
    key: "dien-tich-chuan",
    label: "Diện tích chuẩn",
    perm: "DTC-VIEW",
    render: () => <StandardProductAreaTab />,
  },
];

export const DanhMucPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const meLoaded = useAuthStore((s) => s.meLoaded);
  const token = useAuthStore((s) => s.token);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const isAdmin = isAdminFlag(user?.is_admin);

  useEffect(() => {
    if (token && !meLoaded) {
      fetchMe();
    }
  }, [token, meLoaded, fetchMe]);

  const moduleCodes = useMemo(
    () =>
      new Set(
        (user?.modules || [])
          .map((m) => String(m.code ?? "").trim().toUpperCase())
          .filter(Boolean),
      ),
    [user?.modules],
  );

  const allowedTabs = useMemo(
    () =>
      TAB_DEFS.filter(
        (t) => isAdmin || moduleCodes.has(t.perm.toUpperCase()),
      ),
    [isAdmin, moduleCodes],
  );

  const [activeKey, setActiveKey] = useState<string>("ma-loi");

  useEffect(() => {
    if (
      allowedTabs.length > 0 &&
      !allowedTabs.some((t) => t.key === activeKey)
    ) {
      setActiveKey(allowedTabs[0].key);
    }
  }, [allowedTabs, activeKey]);

  const items: TabsProps["items"] = allowedTabs.map((t) => ({
    key: t.key,
    label: t.label,
    children: t.render(),
  }));

  return (
    <div className="vg-page-shell">
      <PageHeader
        title="Danh mục sản xuất"
        subtitle="Quản lý danh mục mã lỗi, xưởng, tổ, công đoạn và các hệ số chuẩn sản xuất"
      />

      <Card className="vg-card" styles={{ body: { padding: "12px 20px 20px" } }}>
        {allowedTabs.length === 0 && meLoaded ? (
          <Result
            status="403"
            title="Không có quyền truy cập"
            subTitle="Tài khoản của bạn chưa được cấp quyền xem bất kỳ danh mục nào."
          />
        ) : (
          <Tabs
            activeKey={activeKey}
            onChange={setActiveKey}
            items={items}
            destroyInactiveTabPane={false}
          />
        )}
      </Card>
    </div>
  );
};

export default DanhMucPage;
