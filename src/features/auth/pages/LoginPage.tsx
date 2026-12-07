import React, { useEffect, useState } from "react";
import { Button, Checkbox, Form, Input } from "antd";
import { showToast } from "@/utils/toast";
import { ArrowLeft, ArrowRight, Lock, MailCheck, User } from "lucide-react";
import axios from "axios";
import { useNavigate, useSearchParams } from "react-router-dom";
import { authService } from "@/services/authService";
import { useAuthStore } from "@/stores/authStore";
import { extractAxiosErrorMessage } from "@/utils/errors";
import showcaseBgImg from "@/assets/images/2aOboQxMIKKcOF5vPwXKZ5u9fDiwiiZuHtZPpZAm.jpg";
import logoImg from "@/assets/images/logo-icon.png";
import "./LoginPage.css";

interface LoginFormValues {
  usernameOrEmail: string;
  password: string;
  remember: boolean;
}

interface OtpFormValues {
  otp: string;
}

interface OtpChallengeState {
  loginSessionId: string;
  message: string;
  usernameOrEmail: string;
  password: string;
}

const OTP_RESEND_SECONDS = 60;

export const LoginPage: React.FC = () => {
  const [loginForm] = Form.useForm<LoginFormValues>();
  const [otpForm] = Form.useForm<OtpFormValues>();
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeState | null>(
    null,
  );
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const verifyAndLoadSessionAfterLogin = useAuthStore(
    (s) => s.verifyAndLoadSessionAfterLogin,
  );
  const year = new Date().getFullYear();

  useEffect(() => {
    if (!otpChallenge || resendSeconds <= 0) return;
    const timer = window.setTimeout(() => {
      setResendSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [otpChallenge, resendSeconds]);

  const completeAuthenticatedSession = async () => {
    await verifyAndLoadSessionAfterLogin();
    const currentUser = useAuthStore.getState().user;
    showToast.success({
      message: "Đăng nhập thành công",
      description: currentUser?.name
        ? `Xin chào ${currentUser.name}!`
        : "Chào mừng bạn quay lại hệ thống Quản lý sản xuất.",
    });

    const rawRedirect = searchParams.get("redirect");
    const redirectTarget =
      rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
        ? rawRedirect
        : "/";
    navigate(redirectTarget, { replace: true });
  };

  const handleLoginError = (err: unknown, defaultTitle = "Đăng nhập thất bại") => {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 422 || status === 400) {
        showToast.warning({
          message: "Thông tin không hợp lệ",
          description: extractAxiosErrorMessage(
            err,
            "Vui lòng kiểm tra lại thông tin đăng nhập.",
          ),
        });
      } else if (status === 401 || status === 403) {
        showToast.error({
          message: defaultTitle,
          description: extractAxiosErrorMessage(
            err,
            "Tài khoản, mật khẩu hoặc quyền truy cập QLSX không hợp lệ.",
          ),
        });
      } else {
        showToast.error({
          message: "Lỗi kết nối",
          description: extractAxiosErrorMessage(
            err,
            "Không thể kết nối đến hệ thống xác thực.",
          ),
        });
      }
      return;
    }

    showToast.error({
      message: defaultTitle,
      description: extractAxiosErrorMessage(err),
    });
  };

  const onFinishLogin = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      const res = await authService.login({
        usernameOrEmail: values.usernameOrEmail.trim(),
        password: values.password,
      });

      const data = res.data;
      const status = String(data?.status || "").toUpperCase();
      const secondFactor = String(data?.requiredSecondFactor || "").toUpperCase();

      if (
        status === "OTP_REQUIRED" ||
        (secondFactor === "OTP" && Boolean(data?.loginSessionId))
      ) {
        if (!data?.loginSessionId) {
          throw new Error(
            data?.message || "User Service yêu cầu OTP nhưng thiếu loginSessionId.",
          );
        }
        otpForm.resetFields();
        setResendSeconds(OTP_RESEND_SECONDS);
        setOtpChallenge({
          loginSessionId: data.loginSessionId,
          message:
            data.message ||
            "Mã OTP đã được gửi tới email của bạn. Vui lòng kiểm tra hộp thư.",
          usernameOrEmail: values.usernameOrEmail.trim(),
          password: values.password,
        });
        showToast.info({
          message: "Yêu cầu xác thực OTP",
          description:
            data.message || "Vui lòng nhập mã OTP để hoàn tất đăng nhập.",
        });
        return;
      }

      if (status === "LOGIN_SUCCESS" || (!status && data?.user)) {
        await completeAuthenticatedSession();
        return;
      }

      if (status === "PASSKEY_REQUIRED" || secondFactor === "PASSKEY") {
        showToast.warning({
          message: "Yêu cầu xác thực Passkey",
          description:
            data?.message ||
            "Tài khoản yêu cầu Passkey. Vui lòng liên hệ quản trị hoặc bật OTP.",
        });
        return;
      }

      showToast.error({
        message: "Đăng nhập thất bại",
        description:
          data?.message ||
          `Trạng thái xác thực không hợp lệ (${status || "UNKNOWN"}).`,
      });
    } catch (err) {
      handleLoginError(err);
    } finally {
      setLoading(false);
    }
  };

  const onFinishOtp = async (values: OtpFormValues) => {
    if (!otpChallenge?.loginSessionId) return;

    setLoading(true);
    try {
      const res = await authService.verifyOtp({
        loginSessionId: otpChallenge.loginSessionId,
        otp: values.otp.trim(),
      });

      const data = res.data;
      const status = String(data?.status || "").toUpperCase();

      if (status === "OTP_EXPIRED" || status === "OTP_LOCKED") {
        showToast.error({
          message: "Phiên OTP không còn hiệu lực",
          description:
            data?.message || "Mã OTP đã hết hạn hoặc bị khóa. Vui lòng đăng nhập lại.",
        });
        setOtpChallenge(null);
        return;
      }

      if (status === "OTP_INVALID") {
        showToast.error({
          message: "Mã OTP không chính xác",
          description: data?.message || "Vui lòng kiểm tra và nhập lại mã OTP.",
        });
        return;
      }

      if (
        status === "LOGIN_SUCCESS" ||
        !status ||
        Boolean(data?.user)
      ) {
        setOtpChallenge(null);
        await completeAuthenticatedSession();
        return;
      }

      showToast.error({
        message: "Xác thực OTP thất bại",
        description:
          data?.message ||
          `Trạng thái xác thực không hợp lệ (${status}).`,
      });
    } catch (err) {
      handleLoginError(err, "Xác thực OTP thất bại");
    } finally {
      setLoading(false);
    }
  };

  const onResendOtp = async () => {
    if (!otpChallenge || resendSeconds > 0 || resending || loading) return;

    setResending(true);
    try {
      const res = await authService.login({
        usernameOrEmail: otpChallenge.usernameOrEmail,
        password: otpChallenge.password,
      });
      const data = res.data;
      const status = String(data?.status || "").toUpperCase();
      const secondFactor = String(data?.requiredSecondFactor || "").toUpperCase();

      if (
        (status === "OTP_REQUIRED" || secondFactor === "OTP") &&
        data?.loginSessionId
      ) {
        otpForm.resetFields();
        setResendSeconds(OTP_RESEND_SECONDS);
        setOtpChallenge((prev) =>
          prev
            ? {
                ...prev,
                loginSessionId: data.loginSessionId!,
                message:
                  data.message ||
                  "Mã OTP mới đã được gửi tới email của bạn. Vui lòng kiểm tra hộp thư.",
              }
            : null,
        );
        showToast.success({
          message: "Đã gửi lại mã OTP",
          description: data.message || "Vui lòng kiểm tra hộp thư của bạn.",
        });
        return;
      }

      if (status === "LOGIN_SUCCESS" || (!status && data?.user)) {
        setOtpChallenge(null);
        await completeAuthenticatedSession();
        return;
      }

      showToast.error({
        message: "Không thể gửi lại OTP",
        description:
          data?.message || "Vui lòng quay lại và đăng nhập lại.",
      });
    } catch (err) {
      handleLoginError(err, "Không thể gửi lại OTP");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="vg-auth-stage">
      <div
        className="vg-auth-bg-photo"
        style={{ backgroundImage: `url(${showcaseBgImg})` }}
        aria-hidden="true"
      />
      <div className="vg-auth-ambient" aria-hidden="true" />

      <main className="vg-auth-glass-card" aria-labelledby="login-heading">
        <div className="vg-auth-brand">
          <img
            src={logoImg}
            alt="Vinh Gia Pottery"
            className="vg-auth-brand-logo"
          />
          <div className="vg-auth-brand-wordmark">
            <span className="vg-brand-v">V</span>
            <span className="vg-brand-dash" aria-hidden="true" />
            <span className="vg-brand-name">MES</span>
          </div>
          <div className="vg-auth-brand-sub">
            MANUFACTURING EXECUTION SYSTEM
          </div>
        </div>

        {!otpChallenge ? (
          <>
            <div className="vg-auth-greeting">
              <h1 id="login-heading" className="vg-auth-greeting-title">
                Chào mừng trở lại
              </h1>
              <p className="vg-auth-greeting-sub">
                Đăng nhập để tiếp tục làm việc
              </p>
            </div>

            <Form
              form={loginForm}
              layout="vertical"
              initialValues={{
                usernameOrEmail: "",
                password: "",
                remember: true,
              }}
              onFinish={onFinishLogin}
              requiredMark={false}
              className="vg-auth-form"
            >
              <Form.Item
                name="usernameOrEmail"
                label={<span className="vg-auth-label">Tài khoản</span>}
                rules={[
                  {
                    required: true,
                    message: "Vui lòng nhập tài khoản hoặc email",
                  },
                ]}
              >
                <Input
                  className="vg-auth-input"
                  prefix={
                    <User
                      size={16}
                      strokeWidth={1.9}
                      style={{ color: "#94a3b8", marginRight: 6 }}
                      aria-hidden="true"
                    />
                  }
                  placeholder="Nhập email hoặc tài khoản"
                  autoComplete="username"
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={<span className="vg-auth-label">Mật khẩu</span>}
                rules={[
                  { required: true, message: "Vui lòng nhập mật khẩu" },
                ]}
              >
                <Input.Password
                  className="vg-auth-input"
                  prefix={
                    <Lock
                      size={16}
                      strokeWidth={1.9}
                      style={{ color: "#94a3b8", marginRight: 6 }}
                      aria-hidden="true"
                    />
                  }
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                />
              </Form.Item>

              <div className="vg-auth-options-row">
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox className="vg-auth-remember">
                    Ghi nhớ đăng nhập
                  </Checkbox>
                </Form.Item>
                <Button
                  type="link"
                  size="small"
                  className="vg-auth-forgot"
                  onClick={() =>
                    showToast.info({
                      message: "Hỗ trợ mật khẩu",
                      description:
                        "Vui lòng liên hệ Phòng CNTT (IT Support • Ext. 110) để được cấp lại mật khẩu.",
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
                className="vg-auth-submit-btn"
              >
                <span>ĐĂNG NHẬP</span>
                {!loading && <ArrowRight size={16} aria-hidden="true" />}
              </Button>
            </Form>
          </>
        ) : (
          <div className="vg-otp-panel">
            <div className="vg-otp-icon-badge" aria-hidden="true">
              <MailCheck size={22} strokeWidth={2} />
            </div>

            <h1 id="login-heading" className="vg-otp-title">
              NHẬP MÃ OTP
            </h1>
            <p className="vg-otp-subtitle">{otpChallenge.message}</p>
            <div className="vg-otp-account-pill">
              {otpChallenge.usernameOrEmail}
            </div>

            <Form
              form={otpForm}
              layout="vertical"
              initialValues={{ otp: "" }}
              onFinish={onFinishOtp}
              requiredMark={false}
            >
              <div className="vg-otp-input-wrap">
                <Form.Item
                  name="otp"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng nhập đủ 6 chữ số OTP",
                    },
                    {
                      len: 6,
                      message: "Mã OTP phải gồm đúng 6 chữ số",
                    },
                  ]}
                  style={{ marginBottom: 0 }}
                >
                  <Input.OTP
                    length={6}
                    size="large"
                    className="vg-otp-field"
                    inputMode="numeric"
                    formatter={(str) => str.replace(/\D/g, "")}
                    autoFocus
                  />
                </Form.Item>
              </div>

              <div className="vg-otp-resend-row">
                {resendSeconds > 0 ? (
                  <span className="vg-otp-countdown">
                    Gửi lại mã OTP ({resendSeconds}s)
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={resending || loading}
                    className="vg-otp-resend-btn"
                    onClick={onResendOtp}
                  >
                    {resending ? "Đang gửi lại mã..." : "Gửi lại mã OTP"}
                  </button>
                )}
              </div>

              <Button
                type="primary"
                htmlType="submit"
                block
                loading={loading}
                className="vg-auth-submit-btn vg-otp-submit-btn"
              >
                <span>XÁC NHẬN OTP</span>
              </Button>

              <div className="vg-otp-back-wrap">
                <button
                  type="button"
                  disabled={loading || resending}
                  className="vg-otp-back-btn"
                  onClick={() => {
                    setOtpChallenge(null);
                    setResendSeconds(0);
                    otpForm.resetFields();
                  }}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  <span>Quay lại đăng nhập</span>
                </button>
              </div>
            </Form>
          </div>
        )}

        <div className="vg-auth-support">
          <div className="vg-auth-support-title">CẦN HỖ TRỢ?</div>
          <div className="vg-auth-support-detail">IT Support • Ext. 110</div>
        </div>
      </main>

      <footer className="vg-auth-footer">
        Designed &amp; Developed by IT Department • © {year} Vinh Gia. All rights reserved.
      </footer>
    </div>
  );
};

export default LoginPage;
