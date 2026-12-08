const VN_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function hasExplicitTimeZone(raw: string): boolean {
  return /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw.trim());
}

/**
 * Định dạng thời gian theo múi giờ Việt Nam (UTC+7): DD/MM/YYYY HH:mm:ss.
 */
export function formatVietnamDateTime(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";

  let date: Date;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === "number") {
    date = new Date(value);
  } else {
    const raw = String(value).trim();
    if (!raw) return "—";
    // Chuỗi ISO không có offset từ BE .NET thường là UTC
    const normalized =
      /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(raw) &&
      !hasExplicitTimeZone(raw)
        ? `${raw.replace(" ", "T")}Z`
        : raw;
    date = new Date(normalized);
  }

  if (Number.isNaN(date.getTime())) return "—";

  const parts = VN_DATE_TIME_FORMATTER.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") {
      map[p.type] = p.value;
    }
  }
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.day}/${map.month}/${map.year} ${hour}:${map.minute}:${map.second}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
