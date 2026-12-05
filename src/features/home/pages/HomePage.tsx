import React from "react";
import { Card, Col, Row, Typography } from "antd";
import {
  AlertTriangle,
  BarChart3,
  Database,
  LineChart,
  PieChart,
  Settings,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { isAdminFlag, useAuthStore } from "@/stores/authStore";
import logoImg from "@/assets/images/logo.png";

const { Title, Text } = Typography;

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isAdminFlag(user?.is_admin);

  const cards = [
    {
      title: "Danh mục sản xuất",
      desc: "Quản lý mã lỗi, xưởng, tổ, công đoạn, hệ số chuẩn & layout.",
      path: "/san-xuat/danh-muc",
      icon: <Database size={20} color="#0e6481" />,
    },
    {
      title: "Dữ liệu năng suất",
      desc: "Nhập liệu, tính toán SLSP chuẩn/layout, nhập & xuất Excel.",
      path: "/san-xuat/nang-suat",
      icon: <LineChart size={20} color="#0e6481" />,
    },
    {
      title: "Dữ liệu đầu vào lỗi",
      desc: "Theo dõi lỗi phát sinh theo công đoạn, quy đổi & hàng hủy.",
      path: "/san-xuat/dau-vao-loi",
      icon: <AlertTriangle size={20} color="#0e6481" />,
    },
    {
      title: "Báo cáo năng suất",
      desc: "Phân tích sản lượng theo xưởng, tổ, mã hàng và KPI ngày.",
      path: "/san-xuat/bao-cao-nang-suat",
      icon: <BarChart3 size={20} color="#0e6481" />,
    },
    {
      title: "Báo cáo thống kê lỗi",
      desc: "Biểu đồ tỷ lệ lỗi theo công đoạn, dạng lỗi, tổ và mã hàng.",
      path: "/san-xuat/bao-cao-layout",
      icon: <PieChart size={20} color="#0e6481" />,
    },
    ...(isAdmin
      ? [
          {
            title: "Cài đặt hệ thống",
            desc: "Quản trị người dùng, phòng ban, chức vụ, vai trò & phân quyền.",
            path: "/settings",
            icon: <Settings size={20} color="#0e6481" />,
          },
        ]
      : []),
  ];

  return (
    <div className="vg-page-shell">
      <Card
        className="vg-card"
        styles={{ body: { padding: "32px 24px", textAlign: "center" } }}
      >
        <img
          src={logoImg}
          alt="Vinh Gia Pottery"
          style={{
            width: 210,
            maxWidth: "80%",
            height: "auto",
            marginBottom: 14,
          }}
        />
        <Title level={4} style={{ margin: "0 0 6px", color: "#17212b" }}>
          Hệ thống Quản Lý Sản Xuất — Vinh Gia Pottery
        </Title>
        <Text type="secondary">
          Xin chào {user?.name || "bạn"} — Chọn phân hệ bên dưới hoặc từ thanh
          điều hướng bên trái để bắt đầu làm việc.
        </Text>
      </Card>

      <Row gutter={[16, 16]}>
        {cards.map((c) => (
          <Col xs={24} sm={12} lg={8} key={c.path}>
            <Card
              hoverable
              className="vg-card"
              onClick={() => navigate(c.path)}
              styles={{ body: { padding: 20 } }}
            >
              <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: "#edf8fb",
                    border: "1px solid #b8e1e9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {c.icon}
                </div>
                <div>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 15,
                      color: "#17212b",
                      marginBottom: 4,
                    }}
                  >
                    {c.title}
                  </div>
                  <div
                    style={{
                      fontSize: 13,
                      color: "#475569",
                      lineHeight: 1.45,
                    }}
                  >
                    {c.desc}
                  </div>
                </div>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
};

export default HomePage;
