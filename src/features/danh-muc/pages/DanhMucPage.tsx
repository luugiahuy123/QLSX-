import React, { useEffect, useMemo, useState } from "react";
import { Card, Result, Tabs } from "antd";
import type { TabsProps } from "antd";
import { Database } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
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
    perm: "error-codes.view",
    render: () => <MaLoiTab />,
  },
  {
    key: "xuong",
    label: "Xưởng",
    perm: "workshops.view",
    render: () => <XuongTab />,
  },
  { key: "to", label: "Tổ", perm: "teams.view", render: () => <ToTab /> },
  {
    key: "cong-doan",
    label: "Công đoạn",
    perm: "stages.view",
    render: () => <CongDoanTab />,
  },
  {
    key: "he-so-chuan",
    label: "Hệ số chuẩn",
    perm: "standard-coefficients.view",
    render: () => <HeSoChuanTab />,
  },
  {
    key: "layout",
    label: "Hệ số layout",
    perm: "layout-coefficients.view",
    render: () => <LayoutCoeffTab />,
  },
  {
    key: "nang-suat-theo-ngay",
    label: "Năng suất theo nhân công",
    perm: "standard-daily-productivities.view",
    render: () => <StandardDailyTab />,
  },
  {
    key: "nang-suat-chuan-theo-layout",
    label: "Năng suất chuẩn theo layout",
    perm: "layout-standard-productivities.view",
    render: () => <LayoutStdTab />,
  },
  {
    key: "dien-tich-chuan",
    label: "Diện tích chuẩn",
    perm: "standard-product-areas.view",
    render: () => <StandardProductAreaTab />,
  },
];

export const DanhMucPage: React.FC = () => {
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);
  const isAdmin = useAuthStore((s) => s.isAdmin());
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const authorization = useAuthStore((s) => s.authorization);

  useEffect(() => {
    if (!sessionChecked) {
      void hydrateSession();
    }
  }, [sessionChecked, hydrateSession]);

  const allowedTabs = useMemo(
    () => TAB_DEFS.filter((t) => isAdmin || hasPermission(t.perm)),
    [isAdmin, hasPermission, authorization],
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
        icon={<Database size={20} />}
      />

      <Card className="vg-card" styles={{ body: { padding: "12px 20px 20px" } }}>
        {allowedTabs.length === 0 && sessionChecked ? (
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
