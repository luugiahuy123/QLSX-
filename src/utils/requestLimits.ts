import type { Dayjs } from "dayjs";

export const MAX_REPORT_DATE_RANGE_DAYS = 366;
export const MAX_BULK_INSERT_BATCH_SIZE = 5000;
export const MAX_PAGE_SIZE = 500;
export const MAX_SEARCH_PARAM_LENGTH = 100;
export const MAX_IMPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export function validateImportFileSize(
  file: Pick<File, "size">,
  maxBytes = MAX_IMPORT_FILE_SIZE_BYTES,
): string | null {
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return `Dung lượng file vượt quá giới hạn tối đa ${maxMb} MB.`;
  }
  return null;
}

export function validateDateRangeLimit(
  from: Dayjs,
  to: Dayjs,
  maxDays = MAX_REPORT_DATE_RANGE_DAYS,
): string | null {
  if (from.isAfter(to, "day")) {
    return "Từ ngày không được lớn hơn Đến ngày.";
  }

  const totalDays = to.startOf("day").diff(from.startOf("day"), "day") + 1;
  if (totalDays > maxDays) {
    return `Khoảng thời gian tối đa là ${maxDays} ngày. Vui lòng thu hẹp khoảng ngày.`;
  }

  return null;
}

export function chunkArray<T>(
  items: readonly T[],
  chunkSize = MAX_BULK_INSERT_BATCH_SIZE,
): T[][] {
  if (items.length === 0) return [];
  const size = Math.max(1, Math.trunc(chunkSize));
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
