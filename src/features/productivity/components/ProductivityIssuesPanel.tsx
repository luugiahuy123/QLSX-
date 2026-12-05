import React, { useMemo } from "react";
import { Alert, Collapse, Space, Tag, Typography } from "antd";

const { Text } = Typography;

export interface ProductivityIssueRow {
  item_code: string;
  layout_key11?: string;
  _std_coefficient?: number | null;
  std_coefficient?: number | null;
  stdCoeff?: number | null;
  ratio?: number | null;
  reason?: string | null;
  qty_layout_output?: number | null;
  qty_actual?: number | null;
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

    const merge = (r: ProductivityIssueRow) => {
      const itemCode = String(r.item_code ?? "").trim().toUpperCase();
      const key11 = String(
        r.layout_key11 || itemCode.substring(0, 11),
      ).trim().toUpperCase();
      const k = `${itemCode}__${key11}`;

      const stdVal = Number(
        r._std_coefficient ?? r.std_coefficient ?? r.stdCoeff,
      );
      const stdMissing = !(Number.isFinite(stdVal) && stdVal > 0);

      const saved = Number(r.qty_layout_output);
      const qtyActual = Number(r.qty_actual ?? 0);
      const ratioNum =
        r.ratio === null || r.ratio === undefined ? NaN : Number(r.ratio);
      const reasonStr = String(r.reason ?? "");
      const layoutMissing =
        !Number.isFinite(ratioNum) ||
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

    stdMissingList.forEach(merge);
    layoutIssueList.forEach(merge);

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
