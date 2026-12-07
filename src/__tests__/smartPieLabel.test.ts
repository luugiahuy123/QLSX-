import { describe, expect, it } from "vitest";
import { computeSmartPieLabelLayout } from "@/components/charts/SmartPieLabel";

describe("SmartPieLabel layout solver", () => {
  it("prevents overlapping labels on clustered tiny slices", () => {
    const items = [
      { value: 1.75, label: "Phun: 1.75%", color: "#0e6481" },
      { value: 1.14, label: "Bỏ lưới: 1.14%", color: "#0ea5e9" },
      { value: 0.76, label: "Làm đáy, làm miệng: 0.76%", color: "#10b981" },
      { value: 0.34, label: "Tháo ráp khuôn: 0.34%", color: "#f59e0b" },
      { value: 0.33, label: "Lỗi khuôn: 0.33%", color: "#8b5cf6" },
      { value: 0.28, label: "Lỗi khách quan khác (...): 0.28%", color: "#ef4444" },
      { value: 0.06, label: "Sửa hàng: 0.06%", color: "#14b8a6" },
      { value: 0.03, label: "Liếc lòng chậu: 0.03%", color: "#f97316" },
      { value: 0, label: "Hồ dầu: 0%", color: "#6366f1" },
    ];

    const minGap = 18;
    const topBound = 24;
    const bottomBound = 310;

    const layout = computeSmartPieLabelLayout(items, {
      cx: 320,
      cy: 167,
      outerRadius: 94,
      startAngle: 90,
      endAngle: -270,
      paddingAngle: 3,
      minGap,
      topBound,
      bottomBound,
    });

    expect(layout).toHaveLength(items.length);

    for (const side of ["left", "right"] as const) {
      const sideItems = layout
        .filter((l) => l.side === side)
        .sort((a, b) => a.labelY - b.labelY);

      for (let i = 0; i < sideItems.length; i++) {
        expect(sideItems[i].labelY).toBeGreaterThanOrEqual(topBound);
        expect(sideItems[i].labelY).toBeLessThanOrEqual(bottomBound);
        if (i > 0) {
          expect(sideItems[i].labelY - sideItems[i - 1].labelY).toBeGreaterThanOrEqual(
            minGap - 0.001,
          );
        }
      }
    }
  });
});
