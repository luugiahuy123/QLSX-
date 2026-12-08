import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import {
  chunkArray,
  MAX_BULK_INSERT_BATCH_SIZE,
  MAX_IMPORT_FILE_SIZE_BYTES,
  MAX_PAGE_SIZE,
  MAX_REPORT_DATE_RANGE_DAYS,
  MAX_SEARCH_PARAM_LENGTH,
  validateDateRangeLimit,
  validateImportFileSize,
} from "@/utils/requestLimits";

describe("requestLimits", () => {
  it("matches backend resource limits", () => {
    expect(MAX_BULK_INSERT_BATCH_SIZE).toBe(5000);
    expect(MAX_PAGE_SIZE).toBe(500);
    expect(MAX_SEARCH_PARAM_LENGTH).toBe(100);
  });

  describe("validateDateRangeLimit", () => {
    it("allows a single day range", () => {
      const d = dayjs("2026-06-15");
      expect(validateDateRangeLimit(d, d)).toBeNull();
    });

    it("allows exactly MAX_REPORT_DATE_RANGE_DAYS (366 days)", () => {
      const from = dayjs("2024-01-01");
      const to = dayjs("2024-12-31"); // 2024 is leap year => 366 days inclusive
      expect(validateDateRangeLimit(from, to)).toBeNull();
    });

    it("rejects ranges exceeding 366 days", () => {
      const from = dayjs("2024-01-01");
      const to = dayjs("2025-01-01"); // 367 days inclusive
      expect(validateDateRangeLimit(from, to)).toContain(
        `${MAX_REPORT_DATE_RANGE_DAYS} ngày`,
      );
    });

    it("rejects inverted date ranges", () => {
      const from = dayjs("2026-05-10");
      const to = dayjs("2026-05-01");
      expect(validateDateRangeLimit(from, to)).toBe(
        "Từ ngày không được lớn hơn Đến ngày.",
      );
    });
  });

  describe("chunkArray", () => {
    it("returns empty array for empty input", () => {
      expect(chunkArray([])).toEqual([]);
    });

    it("returns single chunk when length <= chunkSize", () => {
      expect(chunkArray([1, 2, 3], MAX_BULK_INSERT_BATCH_SIZE)).toEqual([
        [1, 2, 3],
      ]);
    });

    it("splits array into fixed-size batches", () => {
      expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    });
  });

  describe("validateImportFileSize", () => {
    it("allows files within 10 MB limit", () => {
      expect(validateImportFileSize({ size: MAX_IMPORT_FILE_SIZE_BYTES })).toBeNull();
    });

    it("rejects files larger than 10 MB", () => {
      expect(
        validateImportFileSize({ size: MAX_IMPORT_FILE_SIZE_BYTES + 1 }),
      ).toContain("10 MB");
    });
  });
});
