import React, { Suspense, useEffect } from "react";
import { FullScreenLoader } from "@/components/common/FullScreenLoader";

export const PageTitle: React.FC<{
  title?: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  useEffect(() => {
    const base = "Trang chủ";
    document.title = title ? `${title} • ${base}` : base;
  }, [title]);

  return (
    <Suspense fallback={<FullScreenLoader tip="Đang tải trang..." />}>
      {children}
    </Suspense>
  );
};
