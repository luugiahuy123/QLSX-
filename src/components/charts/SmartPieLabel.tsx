import React from "react";

const RADIAN = Math.PI / 180;

export interface SmartPieLabelItem {
  value: number;
  label: string;
  color: string;
}

export interface SmartPieLabelLayoutOptions {
  cx: number;
  cy: number;
  outerRadius: number;
  startAngle?: number;
  endAngle?: number;
  paddingAngle?: number;
  minGap?: number;
  elbowOffset?: number;
  labelOffset?: number;
  topBound?: number;
  bottomBound?: number;
}

export interface ComputedSmartPieLabel {
  index: number;
  side: "left" | "right";
  midAngle: number;
  elbowX: number;
  elbowY: number;
  labelX: number;
  labelY: number;
  label: string;
  color: string;
}

interface SideEntry {
  index: number;
  midAngle: number;
  naturalY: number;
  y: number;
  label: string;
  color: string;
}

function relaxVerticalPositions(
  entries: SideEntry[],
  minGap: number,
  topBound: number,
  bottomBound: number,
): void {
  if (entries.length === 0) return;
  entries.sort((a, b) => a.naturalY - b.naturalY);

  const count = entries.length;
  const available = Math.max(0, bottomBound - topBound);

  if (count > 1 && (count - 1) * minGap > available) {
    const step = available / (count - 1);
    for (let i = 0; i < count; i++) {
      entries[i].y = topBound + i * step;
    }
    return;
  }

  // Pass 1: push downward to enforce minimum spacing
  entries[0].y = Math.max(topBound, entries[0].naturalY);
  for (let i = 1; i < count; i++) {
    entries[i].y = Math.max(entries[i].naturalY, entries[i - 1].y + minGap);
  }

  // Pass 2: clamp bottom and push upward if needed
  if (entries[count - 1].y > bottomBound) {
    entries[count - 1].y = bottomBound;
    for (let i = count - 2; i >= 0; i--) {
      entries[i].y = Math.min(entries[i].y, entries[i + 1].y - minGap);
    }
  }

  if (entries[0].y < topBound) {
    entries[0].y = topBound;
    for (let i = 1; i < count; i++) {
      entries[i].y = Math.max(entries[i].y, entries[i - 1].y + minGap);
    }
  }
}

export function computeSmartPieLabelLayout(
  items: SmartPieLabelItem[],
  options: SmartPieLabelLayoutOptions,
): ComputedSmartPieLabel[] {
  const {
    cx,
    cy,
    outerRadius,
    startAngle = 90,
    endAngle = -270,
    paddingAngle = 3,
    minGap = 18,
    elbowOffset = 14,
    labelOffset = 24,
    topBound = Math.max(14, cy - outerRadius - 34),
    bottomBound = cy + outerRadius + 34,
  } = options;

  if (items.length === 0) return [];

  const totalValue = items.reduce(
    (sum, item) => sum + Math.max(0, Number(item.value) || 0),
    0,
  );
  const deltaAngle = endAngle - startAngle;
  const direction = deltaAngle >= 0 ? 1 : -1;
  const totalPadding =
    items.length > 1 ? direction * items.length * paddingAngle : 0;
  const effectiveSpan = deltaAngle - totalPadding;

  const rightSide: SideEntry[] = [];
  const leftSide: SideEntry[] = [];

  let curAngle = startAngle;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const val = Math.max(0, Number(item.value) || 0);
    const sliceSpan =
      totalValue > 0
        ? (val / totalValue) * effectiveSpan
        : effectiveSpan / items.length;

    const midAngle = curAngle + sliceSpan / 2;
    curAngle += sliceSpan + (items.length > 1 ? direction * paddingAngle : 0);

    const cos = Math.cos(-midAngle * RADIAN);
    const sin = Math.sin(-midAngle * RADIAN);
    const naturalY = cy + (outerRadius + elbowOffset) * sin;

    const entry: SideEntry = {
      index: i,
      midAngle,
      naturalY,
      y: naturalY,
      label: item.label,
      color: item.color,
    };

    if (cos >= 0) {
      rightSide.push(entry);
    } else {
      leftSide.push(entry);
    }
  }

  relaxVerticalPositions(rightSide, minGap, topBound, bottomBound);
  relaxVerticalPositions(leftSide, minGap, topBound, bottomBound);

  const results: ComputedSmartPieLabel[] = new Array(items.length);

  const assignSide = (entries: SideEntry[], side: "left" | "right") => {
    const sign = side === "right" ? 1 : -1;
    for (const e of entries) {
      const dy = Math.min(outerRadius + labelOffset, Math.abs(e.y - cy));
      const arcReach = Math.sqrt(
        Math.max(0, (outerRadius + elbowOffset) ** 2 - dy ** 2),
      );
      const elbowX = cx + sign * Math.max(outerRadius + 6, arcReach);
      const labelX = cx + sign * (outerRadius + labelOffset);
      results[e.index] = {
        index: e.index,
        side,
        midAngle: e.midAngle,
        elbowX,
        elbowY: e.y,
        labelX,
        labelY: e.y,
        label: e.label,
        color: e.color,
      };
    }
  };

  assignSide(rightSide, "right");
  assignSide(leftSide, "left");

  return results;
}

export interface RechartsPieLabelProps {
  cx?: number | string;
  cy?: number | string;
  midAngle?: number;
  outerRadius?: number | string;
  index?: number;
}

export function createSmartPieLabelRenderer(
  items: SmartPieLabelItem[],
  options: Omit<SmartPieLabelLayoutOptions, "cx" | "cy" | "outerRadius"> = {},
) {
  let cachedKey = "";
  let cachedLayout: ComputedSmartPieLabel[] = [];

  return function renderSmartPieLabel(
    props: RechartsPieLabelProps,
  ): React.ReactElement | null {
    const cx = Number(props.cx);
    const cy = Number(props.cy);
    const outerRadius = Number(props.outerRadius);
    const index = props.index ?? -1;

    if (
      !Number.isFinite(cx) ||
      !Number.isFinite(cy) ||
      !Number.isFinite(outerRadius) ||
      index < 0 ||
      index >= items.length
    ) {
      return null;
    }

    const cacheKey = `${cx}:${cy}:${outerRadius}:${items.length}`;
    if (cacheKey !== cachedKey) {
      cachedKey = cacheKey;
      cachedLayout = computeSmartPieLabelLayout(items, {
        ...options,
        cx,
        cy,
        outerRadius,
      });
    }

    const layout = cachedLayout[index];
    if (!layout) return null;

    const midAngle = Number.isFinite(props.midAngle)
      ? Number(props.midAngle)
      : layout.midAngle;
    const startX = cx + outerRadius * Math.cos(-midAngle * RADIAN);
    const startY = cy + outerRadius * Math.sin(-midAngle * RADIAN);

    const textX = layout.labelX + (layout.side === "right" ? 4 : -4);

    return (
      <g>
        <polyline
          points={`${startX},${startY} ${layout.elbowX},${layout.elbowY} ${layout.labelX},${layout.labelY}`}
          fill="none"
          stroke="#94a3b8"
          strokeWidth={1}
        />
        <text
          x={textX}
          y={layout.labelY}
          fill={layout.color}
          textAnchor={layout.side === "right" ? "start" : "end"}
          dominantBaseline="central"
          fontSize={12}
        >
          {layout.label}
        </text>
      </g>
    );
  };
}
