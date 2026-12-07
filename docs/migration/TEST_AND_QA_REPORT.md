# TEST & QA REPORT — Kiểm chứng Migration Vue → React

## 1. Kết quả kiểm tra tự động (đã chạy trên `react-app/`)
- **TypeScript (`npm run typecheck`)**: PASS (exit code `0`, `tsc --noEmit`, strict mode, 0 lỗi).
- **ESLint (`npm run lint`)**: PASS (exit code `0`, 0 errors, 0 warnings).
- **Unit & Regression Tests (`npm run test`)**: PASS (exit code `0`, Vitest `v2.1.9`, 4 test files, 18/18 tests passed):
  - `src/__tests__/itemRuleHelper.test.ts` (3 tests)
  - `src/__tests__/layoutRatioHelper.test.ts` (5 tests)
  - `src/__tests__/productivityCalc.test.ts` (4 tests)
  - `src/__tests__/reportAggregators.test.ts` (6 tests)
- **Production Build (`npm run build`)**: PASS (exit code `0`, `tsc -b && vite build`, built in `7.42s` -> `react-app/dist/`).

## 2. Phạm vi chưa thể kiểm chứng trực tiếp (NOT VERIFIED)
- **Live API & E2E trên trình duyệt với Backend thật** (`192.168.10.20:8090` / `userqlsx.vinhgiapottery.com` / `apidashboard.vinhgiapottery.com`): Chưa thực thi kiểm thử E2E/API trực tiếp do không có phiên đăng nhập & server BE nội bộ chạy trong sandbox.
- Cần QA chạy `npm run dev` hoặc `npm run preview` trên mạng nội bộ có quyền truy cập BE để đối chiếu trực tiếp toàn bộ 26 dòng trong `MIGRATION_MATRIX.md` trước khi cắt chuyển Production.

## 3. Rà soát UI/UX & Khác biệt sửa lỗi kỹ thuật từ Vue
- Đã áp dụng Design System thống nhất (`#c06252`, Ant Design v5 `ConfigProvider`, `Be Vietnam Pro`, `tabular-nums`, sticky sidebar/header, responsive mobile drawer).
- Đã xử lý triệt để các lỗi binding/code chết tồn tại trong Vue cũ (xem mục 4 trong `SOURCE_AUDIT.md`): đồng bộ trạng thái đóng/mở Drawer/Modal, `signatureUrl` ở Profile, hàm `reload` ở Quản lý chức năng, thẻ mở `TableActionButtons` ở bảng Năng suất mobile, `resolveStoragePath` cho avatar người dùng.
