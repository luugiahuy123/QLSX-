# FRONTEND ARCHITECTURE — QLSX React + TypeScript

## 1. Kiến trúc tổng thể (Feature-Based Architecture)
```text
react-app/src/
├── app/router/             # Route-based lazy code splitting & Auth/Admin/ForcePassword guards
├── assets/images/          # Brand assets (logo.png, avatar.png, BG.jpg, accept.png, reject.png)
├── components/common/      # Shared UI (PageHeader, TableActionButtons, EChart, FullScreenLoader, ChangePasswordModal)
├── config/env.ts           # Vite env normalization (USER_API_URL, PRODUCTION_API_URL, STORAGE_URLs)
├── features/
│   ├── auth/               # LoginPage, ChangePasswordFirstTimePage
│   ├── home/               # HomePage
│   ├── profile/            # ProfilePage (avatar & signature upload)
│   ├── settings/           # SettingsLayout + 6 Admin CRUD/RBAC pages
│   ├── danh-muc/           # DanhMucPage + 9 RBAC-gated master data tabs
│   ├── productivity/       # ProductivityPage + calc utils + Excel Import/Export
│   ├── data-error/         # DataErrorPage + bundleConversion + smart 2-row header Excel Import/Export
│   └── reports/            # ProductivityReportPage + LayoutErrorReportPage + pure aggregators
├── layouts/                # MainLayout, Sidebar, AppHeader, AppFooter
├── services/               # Dual Axios clients (userApiClient + refresh queue, productionApiClient) & 15 domain services
├── stores/authStore.ts     # Zustand auth + RBAC store (persists exact localStorage keys)
├── theme/                  # Design tokens (#c06252), Ant Design v5 ConfigProvider theme, global CSS
├── types/models.ts         # Strong TypeScript domain interfaces
└── utils/                  # itemRuleHelper, layoutRatioHelper, storage, errors
```

## 2. Thiết kế UI/UX Doanh nghiệp (Design System)
- **Màu thương hiệu**: `#0e6481` (Vinh Gia Corporate Blue, đồng bộ với `HR-VG`, `V-eSign`, `PORTALVG`), nền tổng thể `#f4f8fa`, bề mặt card `#ffffff`, viền `#dfe9ed`.
- **Typography**: `Be Vietnam Pro` hỗ trợ tiếng Việt đầy đủ dấu, `tabular-nums` cho tất cả cột số liệu, căn phải cho số lượng/tỷ lệ, căn giữa cho mã/ngày/trạng thái/thao tác, căn trái cho tên.
- **Responsive**: Sidebar Desktop thu gọn/mở rộng (`240px` <-> `68px`), tự chuyển Drawer trên `< 768px`, bảng dữ liệu lớn bật `scroll.x` chống vỡ bố cục.
- **Tối ưu hiệu năng**:
  - Code-splitting theo route (`React.lazy` + `Suspense`).
  - Manual Vite chunking (`vendor-react`, `vendor-antd`, `vendor-echarts`, `vendor-xlsx`).
  - Tree-shaking ECharts (`echarts/core` chỉ nạp `BarChart`, `LineChart`, `PieChart`, `CanvasRenderer`).
  - ResizeObserver + cleanup tự động trên wrapper `EChart.tsx`.
