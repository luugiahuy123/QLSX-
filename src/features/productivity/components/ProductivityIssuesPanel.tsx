import React, { useMemo } from "react";
import { Alert, Collapse, Space, Tag, Typography } from "antd";

const { Text } = Typography;

export interface ProductivityIssueRow {
  item_code: string;
  layout_key11?: string | null;
  _std_coefficient?: number | null;
  std_coefficient?: number | null;
  standard_coefficient?: number | null;
  stdCoeff?: number | null;
  layout_ratio?: number | null;
  ratio?: number | null;
  reason?: string | null;
  qty_layout_output?: string | number | null;
  qty_actual?: number | null;
  missing_standard?: boolean;
  missing_layout?: boolean;
  row_count?: number;
}

interface UnifiedIssue {
  key: string;
  item_code: string;
  layout_key11: string;
  stdMissing: boolean;
  layoutMissing: boolean;
  reasons: string[];
}

interface ProductivityIssuesPanelProps {
  stdMissingList: ProductivityIssueRow[];
  layoutIssueList: ProductivityIssueRow[];
}

export const ProductivityIssuesPanel: React.FC<ProductivityIssuesPanelProps> = ({
  stdMissingList,
  layoutIssueList,
}) => {
  const unified = useMemo(() => {
    const map = new Map<string, UnifiedIssue>();

    const merge = (r: ProductivityIssueRow, source: "std" | "layout") => {
      const itemCode = String(r.item_code ?? "").trim().toUpperCase();
      const key11 = String(
        r.layout_key11 || itemCode.substring(0, 11),
      ).trim().toUpperCase();
      const k = `${itemCode}__${key11}`;

      const rawSaved = r.qty_layout_output;
      const saved =
        rawSaved === null || rawSaved === undefined || rawSaved === ""
          ? NaN
          : Number(rawSaved);
      const qtyActual = Number(r.qty_actual ?? 0);
      const reasonStr = String(r.reason ?? "").trim();

      const stdMissing = source === "std" || Boolean(r.missing_standard);
      const layoutMissing =
        source === "layout" ||
        Boolean(r.missing_layout) ||
        reasonStr.includes("Thiếu hệ số layout") ||
        reasonStr.includes("SL theo SP Layout = 0") ||
        (Number.isFinite(saved) && saved === 0 && qtyActual > 0);

      if (!stdMissing && !layoutMissing) return;

      const existing = map.get(k);
      if (existing) {
        existing.stdMissing = existing.stdMissing || stdMissing;
        existing.layoutMissing = existing.layoutMissing || layoutMissing;
        if (reasonStr && !existing.reasons.includes(reasonStr)) {
          existing.reasons.push(reasonStr);
        }
      } else {
        map.set(k, {
          key: k,
          item_code: itemCode,
          layout_key11: key11,
          stdMissing,
          layoutMissing,
          reasons: reasonStr ? [reasonStr] : [],
        });
      }
    };

    stdMissingList.forEach((r) => merge(r, "std"));
    layoutIssueList.forEach((r) => merge(r, "layout"));

    return Array.from(map.values());
  }, [stdMissingList, layoutIssueList]);

  if (unified.length === 0) return null;

  return (
    <Collapse
      defaultActiveKey={[]}
      items={[
        {
          key: "issues",
          label: (
            <Space>
              <Tag color="warning">Cảnh báo hệ số ({unified.length} mã hàng)</Tag>
              <Text type="secondary" style={{ fontSize: 12.5 }}>
                Nhấn để xem các mã hàng đang thiếu hệ số chuẩn hoặc hệ số layout
              </Text>
            </Space>
          ),
          children: (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {unified.map((u) => (
                <Alert
                  key={u.key}
                  type="warning"
                  showIcon
                  style={{ padding: "6px 10px" }}
                  message={
                    <Space size={6} wrap>
                      <Text strong>{u.item_code || "—"}</Text>
                      {u.stdMissing && <Tag color="red">Thiếu HS chuẩn</Tag>}
                      {u.layoutMissing && (
                        <Tag color="orange">
                          {u.reasons[0] || "Thiếu HS layout"}
                        </Tag>
                      )}
                    </Space>
                  }
                />
              ))}
            </div>
          ),
        },
      ]}
    />
  );
};
