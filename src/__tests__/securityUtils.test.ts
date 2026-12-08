import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { extractAxiosErrorMessage, extractQlsxMutationError } from "@/utils/errors";
import { sanitizeRedirectPath } from "@/utils/redirect";
import { resolveHrAvatarUrl, resolveStoragePath } from "@/utils/storage";

describe("securityUtils", () => {
  describe("sanitizeRedirectPath", () => {
    it("allows safe internal paths", () => {
      expect(sanitizeRedirectPath("/san-xuat/nang-suat?page=2")).toBe(
        "/san-xuat/nang-suat?page=2",
      );
      expect(sanitizeRedirectPath(" /profile ")).toBe("/profile");
    });

    it("rejects protocol-relative, external, backslash, and control-char paths", () => {
      expect(sanitizeRedirectPath("//evil.com")).toBe("/");
      expect(sanitizeRedirectPath("https://evil.com")).toBe("/");
      expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/");
      expect(sanitizeRedirectPath("/foo\\bar")).toBe("/");
      expect(sanitizeRedirectPath("/foo\nbar")).toBe("/");
      expect(sanitizeRedirectPath(null)).toBe("/");
    });
  });

  describe("resolveStoragePath & resolveHrAvatarUrl", () => {
    it("allows https, safe data:image, blob, and relative paths", () => {
      expect(resolveHrAvatarUrl("https://cdn.example.com/a.png")).toBe(
        "https://cdn.example.com/a.png",
      );
      expect(
        resolveStoragePath("data:image/png;base64,iVBORw0KGgo="),
      ).toBe("data:image/png;base64,iVBORw0KGgo=");
      expect(resolveStoragePath("blob:https://app.local/123")).toBe(
        "blob:https://app.local/123",
      );
      expect(resolveHrAvatarUrl("/uploads/a.png")).toBe("/gateway/hr/uploads/a.png");
    });

    it("blocks javascript:, data:image/svg+xml, protocol-relative //, and external http://", () => {
      expect(resolveStoragePath("javascript:alert(1)")).toBe("");
      expect(resolveStoragePath("data:image/svg+xml;base64,PHN2Zz4=")).toBe("");
      expect(resolveHrAvatarUrl("//evil.com/x.png")).toBe("");
      expect(resolveHrAvatarUrl("http://evil.com/x.png")).toBe("");
    });
  });

  describe("error extraction (429 & 400/422)", () => {
    it("formats HTTP 429 with Retry-After seconds", () => {
      const err = new AxiosError(
        "Too Many Requests",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          status: 429,
          statusText: "Too Many Requests",
          headers: new AxiosHeaders({ "retry-after": "30" }),
          config: { headers: new AxiosHeaders() },
          data: {},
        },
      );
      expect(extractAxiosErrorMessage(err)).toContain("thử lại sau 30 giây");
      expect(extractQlsxMutationError(err)).toContain("thử lại sau 30 giây");
    });

    it("extracts ProblemDetails detail/errors on 400/422", () => {
      const err = new AxiosError(
        "Unprocessable Entity",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          status: 422,
          statusText: "Unprocessable Entity",
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
          data: { detail: "Khoảng thời gian vượt quá 366 ngày." },
        },
      );
      expect(extractQlsxMutationError(err)).toBe(
        "Khoảng thời gian vượt quá 366 ngày.",
      );
    });
  });
});
