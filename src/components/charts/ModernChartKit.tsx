import React from "react";

export interface ChartTooltipPayloadItem<T = Record<string, unknown>> {
  name?: string | number;
  value?: number | string | Array<number | string>;
  color?: string;
  dataKey?: string | number;
  payload?: T;
}

export interface ModernTooltipRow {
  label: string;
  value: string;
  color?: string;
}

interface ModernTooltipProps<T = Record<string, unknown>> {
  active?: boolean;
  payload?: ReadonlyArray<ChartTooltipPayloadItem<T>>;
  label?: string | number;
  titleFormatter?: (
    label: string | number | undefined,
    items: ReadonlyArray<ChartTooltipPayloadItem<T>>,
  ) => string;
  rowsFormatter?: (
    items: ReadonlyArray<ChartTooltipPayloadItem<T>>,
  ) => ModernTooltipRow[];
  valueFormatter?: (
    value: number | string | undefined,
    item: ChartTooltipPayloadItem<T>,
  ) => string;
}

export function ModernTooltip<T = Record<string, unknown>>({
  active,
  payload,
  label,
  titleFormatter,
  rowsFormatter,
  valueFormatter,
}: ModernTooltipProps<T>): React.ReactElement | null {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const title = titleFormatter
    ? titleFormatter(label, payload)
    : label !== undefined && label !== ""
      ? String(label)
      : payload[0]?.name !== undefined
        ? String(payload[0].name)
        : "";

  const rows: ModernTooltipRow[] = rowsFormatter
    ? rowsFormatter(payload)
    : payload.map((item) => {
        const rawVal = Array.isArray(item.value) ? item.value[0] : item.value;
        const formatted = valueFormatter
          ? valueFormatter(rawVal, item)
          : typeof rawVal === "number"
            ? rawVal.toLocaleString("vi-VN")
            : String(rawVal ?? "—");
        return {
          label: String(item.name ?? item.dataKey ?? ""),
          value: formatted,
          color: item.color,
        };
      });

  return (
    <div
      style={{
        background: "rgba(255, 255, 255, 0.96)",
        backdropFilter: "blur(8px)",
        border: "1px solid #d5e5ec",
        borderRadius: 10,
        boxShadow:
          "0 10px 25px -5px rgba(14, 100, 129, 0.14), 0 4px 10px -4px rgba(15, 23, 42, 0.06)",
        padding: "10px 14px",
        minWidth: 176,
        maxWidth: 300,
        fontSize: 12,
        color: "#0f172a",
      }}
    >
      {title && (
        <div
          style={{
            fontWeight: 600,
            color: "#0e6481",
            marginBottom: rows.length > 0 ? 6 : 0,
            paddingBottom: rows.length > 0 ? 6 : 0,
            borderBottom: rows.length > 0 ? "1px solid #edf3f7" : undefined,
            lineHeight: 1.35,
          }}
        >
          {title}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {rows.map((r, idx) => (
          <div
            key={`${r.label}-${idx}`}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              lineHeight: 1.4,
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                color: "#475569",
              }}
            >
              {r.color && (
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    backgroundColor: r.color,
                    flexShrink: 0,
                  }}
                />
              )}
              <span>{r.label}</span>
            </span>
            <span
              className="tabular-nums"
              style={{ fontWeight: 600, color: "#0f172a" }}
            >
              {r.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const VgChartGradients: React.FC = () => (
  <defs>
    <linearGradient id="vgGradTeal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#1783a7" stopOpacity={0.98} />
      <stop offset="100%" stopColor="#0e6481" stopOpacity={0.88} />
    </linearGradient>
    <linearGradient id="vgGradSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.95} />
      <stop offset="100%" stopColor="#0284c7" stopOpacity={0.85} />
    </linearGradient>
    <linearGradient id="vgGradSlate" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#94a3b8" stopOpacity={0.9} />
      <stop offset="100%" stopColor="#64748b" stopOpacity={0.82} />
    </linearGradient>
    <linearGradient id="vgGradRed" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#f87171" stopOpacity={0.96} />
      <stop offset="100%" stopColor="#dc2626" stopOpacity={0.86} />
    </linearGradient>
    <linearGradient id="vgGradEmerald" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stopColor="#34d399" stopOpacity={0.95} />
      <stop offset="100%" stopColor="#059669" stopOpacity={0.85} />
    </linearGradient>
  </defs>
);

interface DonutCenterLabelProps {
  value: string;
  subtitle?: string;
  topPercent?: string;
  valueColor?: string;
}

export const DonutCenterLabel: React.FC<DonutCenterLabelProps> = ({
  value,
  subtitle,
  topPercent = "44%",
  valueColor = "#0f172a",
}) => (
  <div
    style={{
      position: "absolute",
      left: "50%",
      top: topPercent,
      transform: "translate(-50%, -50%)",
      zIndex: 1,
      pointerEvents: "none",
      textAlign: "center",
      lineHeight: 1.2,
    }}
  >
    <div
      className="tabular-nums"
      style={{
        fontSize: 18,
        fontWeight: 700,
        color: valueColor,
      }}
    >
      {value}
    </div>
    {subtitle && (
      <div
        style={{
          fontSize: 11,
          color: "#64748b",
          marginTop: 2,
          fontWeight: 500,
        }}
      >
        {subtitle}
      </div>
    )}
  </div>
);
