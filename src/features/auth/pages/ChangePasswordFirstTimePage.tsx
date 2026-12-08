import React, { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Progress,
  Typography,
} from "antd";
import { showToast } from "@/utils/toast";
import { LockOutlined, LogoutOutlined } from "@ant-design/icons";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authService } from "@/services/authService";
import { userService } from "@/services/userService";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import { sanitizeRedirectPath } from "@/utils/redirect";
import logoImg from "@/assets/images/logo.png";

const { Title, Text } = Typography;

interface FormValues {
  password: string;
  password_confirmation: string;
}

function calcStrengthScore(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (pw.length >= 12) score++;
  return Math.min(score, 5);
}

const SCORE_PERCENTS = [0, 25, 45, 65, 85, 100];
const SCORE_LABELS = [
  "Rất yếu",
  "Yếu",
  "Trung bình",
  "Khá",
  "Mạnh",
  "Rất mạnh",
];

export const ChangePasswordFirstTimePage: React.FC = () => {
  const [form] = Form.useForm<FormValues>();
  const password = Form.useWatch("password", form) || "";
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const patchUser = useAuthStore((s) => s.patchUser);
  const logout = useAuthStore((s) => s.logout);

  const score = useMemo(() => calcStrengthScore(password), [password]);
  const percent = SCORE_PERCENTS[score] ?? 0;
  const label = SCORE_LABELS[score] ?? "Rất yếu";
  const status: "exception" | "active" | "success" =
    score <= 1 ? "exception" : score <= 3 ? "active" : "success";

  const onFinish = async (values: FormValues) => {
    setLoading(true);
    try {
      await userService.changePasswordFirstTime({
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      patchUser({ is_first_password_changed: 1 });
      showToast.success({
        message: "Cập nhật mật khẩu thành công",
        description: "Bạn có thể bắt đầu sử dụng hệ thống.",
      });
      const redirect = sanitizeRedirectPath(searchParams.get("redirect"));
      navigate(redirect, { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 422) {
        const fieldErrors = err.response.data?.errors as
          | Record<string, string[]>
          | undefined;
        if (fieldErrors) {
          form.setFields(
            Object.entries(fieldErrors).map(([name, errs]) => ({
              name: name as keyof FormValues,
              errors: errs,
            })),
          );
          return;
        }
      }
      showToast.error({
        message: "Đổi mật khẩu thất bại",
        description: extractAxiosErrorMessage(err),
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
        background: "linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)",
      }}
    >
      <Card
        style={{
          width: "100%",
          maxWidth: 460,
          borderRadius: 12,
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.08)",
        }}
        styles={{ body: { padding: "28px" } }}
      >
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <img
            src={logoImg}
            alt="Logo"
            style={{ height: 48, objectFit: "contain", marginBottom: 8 }}
          />
          <Title level={4} style={{ margin: 0 }}>
            Đổi mật khẩu lần đầu
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Vui lòng thiết lập mật khẩu mới để bảo vệ tài khoản của bạn
          </Text>
        </div>

        <Alert
          type="info"
          showIcon
          message="Mật khẩu mới phải có tối thiểu 8 ký tự."
          style={{ marginBottom: 18 }}
        />

        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item
            name="password"
            label="Mật khẩu mới"
            validateTrigger={["onBlur", "onSubmit"]}
            rules={[
              { required: true, message: "Vui lòng nhập mật khẩu mới" },
              { min: 8, message: "Mật khẩu phải có ít nhất 8 ký tự" },
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu mới"
            />
          </Form.Item>

          {password && (
            <div style={{ marginBottom: 16 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 12,
                  marginBottom: 4,
                }}
              >
                <Text type="secondary">Độ mạnh mật khẩu</Text>
                <Text strong>{label}</Text>
              </div>
              <Progress percent={percent} status={status} showInfo={false} />
            </div>
          )}

          <Form.Item
            name="password_confirmation"
            label="Xác nhận mật khẩu mới"
            dependencies={["password"]}
            validateTrigger={["onBlur", "onSubmit"]}
            rules={[
              { required: true, message: "Vui lòng xác nhận mật khẩu" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("password") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(
                    new Error("Mật khẩu xác nhận không khớp"),
                  );
                },
              }),
            ]}
          >
            <Input.Password
              size="large"
              prefix={<LockOutlined />}
              placeholder="Nhập lại mật khẩu mới"
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            size="large"
            block
            loading={loading}
          >
            Xác nhận đổi mật khẩu
          </Button>
        </Form>

        <div style={{ textAlign: "center", marginTop: 16 }}>
          <Button
            type="link"
            icon={<LogoutOutlined />}
            onClick={async () => {
              try {
                await authService.logout();
              } catch {
                // ignore remote logout error
              } finally {
                logout();
                navigate("/login", { replace: true });
              }
            }}
          >
            Đăng xuất
          </Button>
        </div>
      </Card>
    </div>
  );
};

export default ChangePasswordFirstTimePage;
