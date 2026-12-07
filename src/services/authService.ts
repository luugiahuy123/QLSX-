import { APPLICATION_CODE } from "@/config/env";
import qlsxApiClient from "./api/qlsxApiClient";
import userApiClient from "./api/userApiClient";
import type {
  AuthUserInfoDto,
  CentralAuthorization,
  LoginResponseDto,
  RefreshTokenResponseDto,
  VerifyOtpRequest,
  VerifyOtpResponseDto,
} from "@/types/auth";

export interface LoginPayload {
  usernameOrEmail: string;
  password: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  new_password_confirmation: string;
}

export const authService = {
  login(payload: LoginPayload) {
    return userApiClient.post<LoginResponseDto>("/Auth/login", {
      usernameOrEmail: payload.usernameOrEmail.trim(),
      password: payload.password,
      applicationCode: APPLICATION_CODE,
      deviceType: "WEB",
    });
  },

  verifyOtp(payload: VerifyOtpRequest) {
    return userApiClient.post<VerifyOtpResponseDto>("/Auth/verify-otp", {
      loginSessionId: payload.loginSessionId,
      otp: payload.otp.trim(),
    });
  },

  refreshToken() {
    return userApiClient.post<RefreshTokenResponseDto>(
      "/Auth/refresh-token",
      {},
    );
  },

  logout() {
    return userApiClient.post("/Auth/logout", {});
  },

  me() {
    return userApiClient.get<AuthUserInfoDto>("/Auth/me");
  },

  testQlsxAuth() {
    return qlsxApiClient.get("/test-auth");
  },

  getQlsxAuthorization() {
    return qlsxApiClient.get<CentralAuthorization>("/authorization/me");
  },

  changePassword(_data: ChangePasswordPayload) {
    return Promise.reject(
      new Error(
        "Tính năng đổi mật khẩu chưa nằm trong phạm vi tích hợp Giai đoạn 01.",
      ),
    );
  },
};
