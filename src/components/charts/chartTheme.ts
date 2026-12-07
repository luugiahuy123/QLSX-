import type React from "react";

export const CHART_PALETTE = [
  "#0e6481",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#f97316",
  "#6366f1",
  "#ec4899",
] as const;

export const AXIS_TICK_STYLE = {
  fontSize: 12,
  fill: "#475569",
  fontFamily: "inherit",
} as const;

export const GRID_PROPS = {
  strokeDasharray: "4 4",
  stroke: "#e2edf2",
  vertical: false,
} as const;

export const LEGEND_STYLE: React.CSSProperties = {
  fontSize: 12,
  paddingTop: 6,
};
