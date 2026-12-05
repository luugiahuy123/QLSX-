import React from "react";

interface FullScreenLoaderProps {
  tip?: string;
}

export const FullScreenLoader: React.FC<FullScreenLoaderProps> = ({
  tip = "Đang tải dữ liệu...",
}) => {
  return (
    <div className="vg-loader-overlay" role="status" aria-live="polite">
      <div className="vg-loader-ring" />
      <span style={{ fontSize: 13, fontWeight: 500, color: "#475569" }}>
        {tip}
      </span>
    </div>
  );
};
