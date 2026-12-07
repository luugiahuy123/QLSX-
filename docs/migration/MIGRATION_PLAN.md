# MIGRATION PLAN — Lộ trình chuyển đổi Vue 3 → React + TypeScript

## 1. Nguyên tắc an toàn
- Tạo nhánh Git độc lập `migration/vue-to-react`.
- **Không sửa hoặc xoá** source Vue gốc tại `src/`, `package.json`, `vite.config.js`, `index.html`.
- Xây dựng ứng dụng React Production hoàn chỉnh trong thư mục `react-app/`.

## 2. Stack công nghệ mục tiêu
- **Core**: React 18 + TypeScript 5 (strict) + Vite 5
- **Routing**: React Router v6 (`lazy` route-based code splitting)
- **UI & Design System**: Ant Design v5 (`ConfigProvider` + Design Tokens `#c06252`) + `@ant-design/icons` + `lucide-react`
- **State**: Zustand (Auth & RBAC state) + TanStack Query (Data fetching/caching khi phù hợp)
- **HTTP**: Axios (2 client tách biệt: User Service có Refresh Queue & Production Service)
- **Chart & Excel & Date**: ECharts 5 (tree-shaken wrapper), SheetJS (`xlsx`), Day.js (`customParseFormat`, `utc`, `locale/vi`)
- **Testing & Quality**: Vitest + React Testing Library + ESLint 9 + TypeScript `tsc --noEmit`

## 3. Các giai đoạn thực thi
1. **Phase 1**: Audit & lập 6 tài liệu trong `docs/migration/`.
2. **Phase 2–3**: Khởi tạo `react-app/`, cấu hình Vite/TS/ESLint/Vitest, Design Tokens & Layout chuẩn doanh nghiệp.
3. **Phase 4–6**: Chuyển đổi Auth, Guards, Profile, 6 màn hình Settings, 9 tab Danh mục.
4. **Phase 7**: Chuyển đổi `Năng suất`, `Dữ liệu lỗi`, `Báo cáo năng suất`, `Báo cáo layout` với 100% logic & công thức gốc.
5. **Phase 8–11**: Unit/Regression tests cho toàn bộ công thức/helpers, static check (`typecheck`, `lint`, `test`, `build`), hoàn thiện báo cáo QA & hướng dẫn triển khai/rollback.
