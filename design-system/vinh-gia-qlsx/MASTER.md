# Vinh Gia QLSX — Design System Master Specification

> Generated with `ui-ux-pro-max` + `frontend-ui-engineering` · Style: **Vinh Gia Corporate Blue Enterprise**

## 1. Visual Direction
- **Brand Identity**: Xanh dương doanh nghiệp Vinh Gia (`#0e6481`) đồng bộ với hệ thống `HR-VG`, `V-eSign`, `PORTALVG`, kết hợp nền sáng sạch (`#f4f8fa`) và chữ mực (`#17212b`) theo tinh thần **Minimalism & Swiss Enterprise + Data-Dense Dashboard**.
- **Anti-Patterns Rejected**:
  - Không dùng gradient tím/indigo chung chung.
  - Không dùng nền autofill xanh nhạt mặc định của trình duyệt.
  - Không dùng emoji thay thế icon; toàn bộ icon điều hướng/thao tác dùng SVG (`lucide-react` / `@ant-design/icons`).

## 2. Color Tokens
| Token | Hex | Mục đích |
|---|---|---|
| `--color-primary` | `#0e6481` | Xanh chủ đạo, nút chính, trạng thái active |
| `--color-primary-hover` | `#0a526a` | Hover nút chính |
| `--color-primary-active` | `#083f52` | Active / pressed |
| `--color-primary-soft` | `#edf8fb` | Nền nhấn nhẹ / hover dòng bảng |
| `--color-bg-page` | `#f4f8fa` | Nền trang |
| `--color-bg-surface` | `#ffffff` | Bề mặt Card, Modal, Header |
| `--color-bg-subtle` | `#f8fbfc` | Header bảng, khối thống kê |
| `--color-bg-sidebar` | `#0f1c24` | Sidebar Deep Navy-Slate |
| `--color-border` | `#dfe9ed` | Viền tinh tế |
| `--color-text-primary` | `#17212b` | Văn bản chính |
| `--color-text-secondary` | `#475569` | Văn bản phụ |
| `--color-text-muted` | `#64748b` | Nhãn phụ / metadata |
| `--color-success` | `#15803d` | Trạng thái đạt |
| `--color-warning` | `#b45309` | Cảnh báo |
| `--color-error` | `#b91c1c` | Lỗi / thao tác nguy hiểm |
| `--color-info` | `#1d4ed8` | Thông tin |

## 3. Typography, Spacing & Radius Scale
- **Font**: `'Be Vietnam Pro'`, line-height `1.5`, `tabular-nums` cho tất cả số liệu.
- **Spacing scale**: `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`.
- **Border Radius**: `6px` (tags/small controls), `8px` (buttons/inputs), `12px` (cards/panels/login inputs), `24px` (showcase login shell).

## 4. Accessibility & Motion
- Độ tương phản tối thiểu `4.5:1` cho chữ thường.
- Hỗ trợ `:focus-visible` rõ nét (`2px solid #0e6481`, `outline-offset: 2px`).
- Cho phép password manager và paste (`autocomplete` chuẩn).
- Tôn trọng `@media (prefers-reduced-motion: reduce)`.
