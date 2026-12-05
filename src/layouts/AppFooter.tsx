import React from "react";

export const AppFooter: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer
      style={{
        textAlign: "center",
        padding: "14px 16px",
        fontSize: 12,
        color: "#64748b",
        borderTop: "1px solid #dfe9ed",
        background: "#ffffff",
      }}
    >
      © {year} Vinh Gia Co., Ltd · Thiết kế &amp; phát triển bởi Phòng CNTT
    </footer>
  );
};
