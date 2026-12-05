import React, { useState } from "react";
import { Button, Checkbox, Form, Input, notification } from "antd";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  LineChart,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import pageBgImg from "@/assets/images/2aOboRHIkjmneUqmuqkk5jjo6CZl15SrtlzCqCjg.jpg";
import showcaseBgImg from "@/assets/images/2aOboQxMIKKcOF5vPwXKZ5u9fDiwiiZuHtZPpZAm.jpg";
import logoImg from "@/assets/images/logo.png";
import "./LoginPage.css";

interface LoginFormValues {
  email: string;
  password: string;
  remember: boolean;
}

const SHOWCASE_MODULES = [
  { icon: LineChart, label: "Năng suất sản xuất" },
  { icon: AlertTriangle, label: "Kiểm soát lỗi" },
  { icon: BarChart3, label: "Báo cáo & KPI" },
];

export const LoginPage: React.FC = () => {
  const [form] = Form.useForm<LoginFormValues>();
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const year = new Date().getFullYear();

  const onFinish = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      const res = await authService.login({
        email: values.email.trim(),
        password: values.password,
        remember: values.remember,
      });

      const token = res.data?.token || res.data?.access_token;
      const rawUser = res.data?.user || null;
      if (!token) {
        throw new Error("Không nhận được token đăng nhập từ máy chủ.");
      }

      setAuth(token, rawUser);

      try {
        const meRes = await authService.me();
        if (meRes.data) {
          setAuth(token, meRes.data);
          useAuthStore.setState({ meLoaded: true });
        }
      } catch (meErr) {
        console.warn("Không thể tải /me ngay sau đăng nhập:", meErr);
      }

      notification.success({
        message: "Đăng nhập thành công",
        description: "Chào mừng bạn quay lại hệ thống Quản lý sản xuất.",
      });

      const redirectTarget = searchParams.get("redirect") || "/settings";
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        if (status === 422) {
          notification.warning({
            message: "Thông tin không hợp lệ",
            description: extractAxiosErrorMessage(
              err,
              "Vui lòng kiểm tra lại email và mật khẩu.",
            ),
          });
        } else if (status === 401) {
          notification.error({
            message: "Đăng nhập thất bại",
            description: "Email hoặc mật khẩu không đúng.",
          });
        } else {
          notification.error({
            message: "Lỗi kết nối",
            description: extractAxiosErrorMessage(
              err,
              "Không thể kết nối đến máy chủ.",
            ),
          });
        }
      } else {
        notification.error({
          message: "Đăng nhập thất bại",
          description: extractAxiosErrorMessage(err),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="vg-auth-stage">
      <div
        className="vg-auth-bg-photo"
        style={{ backgroundImage: `url(${pageBgImg})` }}
        aria-hidden="true"
      />
      <div className="vg-auth-ambient" aria-hidden="true" />

      <main className="vg-auth-shell" aria-labelledby="login-heading">
        {/* Left Visual Showcase Pane */}
        <section
          className="vg-auth-showcase"
          style={{ backgroundImage: `url(${showcaseBgImg})` }}
          aria-label="Giới thiệu hệ thống Vinh Gia QLSX"
        >
          <div className="vg-auth-showcase-top">
            <div className="vg-auth-brand-pill">
              <img src={logoImg} alt="Vinh Gia Pottery" />
              <span>VINH GIA POTTERY</span>
            </div>
            <div className="vg-auth-live-badge">
              <span className="vg-auth-live-dot" aria-hidden="true" />
              <span>Hệ thống nội bộ</span>
            </div>
          </div>

          <div className="vg-auth-showcase-bottom">
            <span className="vg-auth-showcase-eyebrow">
              Production ERP Platform
            </span>
            <h2 className="vg-auth-showcase-title">Quản Lý Sản Xuất</h2>
            <p className="vg-auth-showcase-desc">
              Theo dõi sản lượng theo tổ, kiểm soát phát sinh lỗi theo công đoạn
              và tổng hợp báo cáo KPI tại xưởng theo thời gian thực.
            </p>

            <div className="vg-auth-bento-strip">
              {SHOWCASE_MODULES.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div className="vg-auth-bento-tile" key={mod.label}>
                    <div className="vg-auth-bento-icon" aria-hidden="true">
                      <Icon size={15} strokeWidth={2} />
                    </div>
                    <span className="vg-auth-bento-label">{mod.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Right Clean White Form Pane */}
        <section className="vg-auth-form-pane">
          <div>
            <div className="vg-auth-form-header">
              <div className="vg-auth-form-badge">
                <Sparkles size={13} aria-hidden="true" />
                <span>Cổng đăng nhập Vinh Gia</span>
              </div>
              <h1 id="login-heading" className="vg-auth-form-title">
                Chào mừng trở lại
              </h1>
              <p className="vg-auth-form-subtitle">
                Đăng nhập bằng tài khoản được cấp để truy cập hệ thống
              </p>
            </div>

            <Form
              form={form}
              layout="vertical"
              initialValues={{
                email: "",
                password: "",
                remember: true,
              }}
              onFinish={onFinish}
              requiredMark={false}
            >
              <Form.Item
                name="email"
                label={
                  <span style={{ fontWeight: 600, color: "#17212b" }}>
                    Email
                  </span>
                }
                rules={[
                  { required: true, message: "Vui lòng nhập email" },
                  { type: "email", message: "Định dạng email không hợp lệ" },
                ]}
              >
                <Input
                  className="vg-auth-input"
                  prefix={
                    <Mail
                      size={16}
                      strokeWidth={1.9}
                      style={{ color: "#64748b", marginRight: 6 }}
                      aria-hidden="true"
                    />
                  }
                  placeholder="name@vinhgiapottery.com"
                  autoComplete="email"
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={
                  <span style={{ fontWeight: 600, color: "#17212b" }}>
                    Mật khẩu
                  </span>
                }
                rules={[{ required: true, message: "Vui lòng nhập mật khẩu" }]}
              >
                <Input.Password
                  className="vg-auth-input"
                  prefix={
                    <Lock
                      size={16}
                      strokeWidth={1.9}
                      style={{ color: "#64748b", marginRight: 6 }}
                      aria-hidden="true"
                    />
                  }
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                />
              </Form.Item>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 22,
                }}
              >
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox style={{ color: "#475569" }}>
                    Ghi nhớ đăng nhập
                  </Checkbox>
                </Form.Item>
                <Button
                  type="link"
                  size="small"
                  style={{ padding: 0, fontWeight: 600 }}
                  onClick={() =>
                    notification.info({
                      message: "Thông báo",
                      description:
                        "Chức năng quên mật khẩu sẽ được bổ sung sau.",
                    })
                  }
                >
                  Quên mật khẩu?
                </Button>
              </div>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={loading}
                className="vg-auth-submit"
              >
                <span>Đăng nhập</span>
                {!loading && <ArrowRight size={17} aria-hidden="true" />}
              </Button>
            </Form>
          </div>

          <div className="vg-auth-form-footer">
            <span className="vg-auth-security-note">
              <ShieldCheck size={14} color="#15803d" aria-hidden="true" />
              <span>Bảo mật phiên nội bộ</span>
            </span>
            <span>Phòng CNTT Vinh Gia</span>
          </div>
        </section>
      </main>

      <footer className="vg-auth-stage-copyright">
        © {year} Vinh Gia Co., Ltd · Production ERP System
      </footer>
    </div>
  );
};

export default LoginPage;
