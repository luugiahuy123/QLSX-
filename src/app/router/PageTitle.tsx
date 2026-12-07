import React, { Suspense, useEffect } from "react";
import { Spin } from "antd";

const ContentFallback: React.FC = () => (
  <div
    style={{
      minHeight: 240,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
    role="status"
    aria-live="polite"
  >
    <Spin size="default" />
  </div>
);

export const PageTitle: React.FC<{
  title?: string;
  children: React.ReactNode;
}> = ({ title, children }) => {
  useEffect(() => {
    const base = "QLSX";
    document.title = title ? `${title} - ${base}` : base;
  }, [title]);

  return <Suspense fallback={<ContentFallback />}>{children}</Suspense>;
};
