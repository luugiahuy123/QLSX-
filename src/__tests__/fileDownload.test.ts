import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { extractBlobAxiosErrorMessage } from "@/utils/errors";
import {
  extractFilenameFromContentDisposition,
  getContentDispositionHeader,
  triggerBlobDownload,
} from "@/utils/fileDownload";

describe("fileDownload & blob error helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("extracts RFC 5987 UTF-8 filename from Content-Disposition", () => {
    const header =
      "attachment; filename=\"fallback.xlsx\"; filename*=UTF-8''B%C3%A1o%20c%C3%A1o%20n%C4%83ng%20su%E1%BA%A5t.xlsx";
    expect(
      extractFilenameFromContentDisposition(header, "default.xlsx"),
    ).toBe("Báo cáo năng suất.xlsx");
  });

  it("extracts quoted and unquoted filename from Content-Disposition and sanitizes paths", () => {
    expect(
      extractFilenameFromContentDisposition(
        'attachment; filename="../dir/BaoCao.xlsx"',
        "default.xlsx",
      ),
    ).toBe("BaoCao.xlsx");

    expect(
      extractFilenameFromContentDisposition(
        "attachment; filename=BaoCao2.xlsx; size=100",
        "default.xlsx",
      ),
    ).toBe("BaoCao2.xlsx");

    expect(
      extractFilenameFromContentDisposition(undefined, "default.xlsx"),
    ).toBe("default.xlsx");
  });

  it("reads Content-Disposition header case-insensitively or from AxiosHeaders", () => {
    const axiosHeaders = new AxiosHeaders({
      "Content-Disposition": 'attachment; filename="test.xlsx"',
    });
    expect(getContentDispositionHeader(axiosHeaders)).toBe(
      'attachment; filename="test.xlsx"',
    );
    expect(
      getContentDispositionHeader({
        "content-disposition": 'attachment; filename="lower.xlsx"',
      }),
    ).toBe('attachment; filename="lower.xlsx"');
  });

  it("triggers blob download and revokes object URL", () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn().mockReturnValue("blob:mock-url");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(window.URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window.URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const blob = new Blob(["test"]);
    triggerBlobDownload(blob, "report.xlsx");

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-url");
  });

  it("extracts message from JSON blob and ProblemDetails blob errors", async () => {
    const jsonBlob = new Blob([JSON.stringify({ message: "Không có quyền xuất báo cáo" })], {
      type: "application/json",
    });
    const err1 = new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 403,
      statusText: "Forbidden",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: jsonBlob,
    });
    await expect(extractBlobAxiosErrorMessage(err1)).resolves.toBe(
      "Không có quyền xuất báo cáo",
    );

    const problemBlob = new Blob(
      [JSON.stringify({ title: "Bad Request", detail: "Khoảng ngày không hợp lệ" })],
      { type: "application/problem+json" },
    );
    const err2 = new AxiosError("Bad Request", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: problemBlob,
    });
    await expect(extractBlobAxiosErrorMessage(err2)).resolves.toBe(
      "Khoảng ngày không hợp lệ",
    );

    const emptyBlob = new Blob([""], { type: "application/octet-stream" });
    const err3 = new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 403,
      statusText: "Forbidden",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: emptyBlob,
    });
    await expect(extractBlobAxiosErrorMessage(err3)).resolves.toBe(
      "Không có quyền thực hiện thao tác này hoặc CSRF token không hợp lệ.",
    );
  });
});
