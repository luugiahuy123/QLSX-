# HƯỚNG DẪN CÀI ĐẶT, TRIỂN KHAI & ROLLBACK

## 1. Phát triển & Kiểm chứng cục bộ (React App)
```bash
cd react-app
npm install
npm run dev        # Khởi chạy Vite dev server
npm run typecheck  # Kiểm tra TypeScript strict
npm run lint       # Kiểm tra ESLint
npm run test       # Chạy Vitest unit & regression tests
npm run build      # Build production ra react-app/dist/
npm run preview    # Xem trước bản build production
```

## 2. Biến môi trường
- File `.env` và `.env.production` đã được cấu hình đồng bộ với source Vue gốc:
  - `VITE_USER_URL=http://192.168.10.20:8090/user/api`
  - `VITE_USER_STORAGE_URL=http://192.168.10.20:8090/user`
  - `VITE_PRODUCTION_API_URL=http://192.168.10.20:8090/production/api`
  - `VITE_PRODUCTION_STORAGE_URL=http://192.168.10.20:8090/production`
- Khi không khai báo biến môi trường, `src/config/env.ts` tự fallback sang `userqlsx.vinhgiapottery.com` và `apidashboard.vinhgiapottery.com` theo đúng protocol (`http`/`https`) của trình duyệt.

## 3. Triển khai Production (IIS / Nginx)
1. Chạy `npm run build` trong `react-app/` để sinh thư mục `react-app/dist/`.
2. Copy toàn bộ nội dung `react-app/dist/` lên thư mục web root (đã bao gồm `web.config` cho IIS URL Rewrite SPA routing).
3. Đảm bảo IIS đã cài **URL Rewrite Module** để mọi đường dẫn SPA (`/san-xuat/*`, `/settings/*`, `/profile`) rewrite về `/index.html`.
4. Kiểm tra kết nối API thật ở môi trường Staging trước khi cắt chuyển Production.

## 4. Quy trình Rollback (Khôi phục về bản Vue gốc)
Source Vue gốc tại thư mục gốc (`src/`, `package.json`, `vite.config.js`, `index.html`) được giữ nguyên vẹn 100%, không bị sửa đổi hay xoá bỏ.
- **Rollback trên Server**: Phục hồi bản build Vue `dist/` trước đó (hoặc chạy `npm run build` tại thư mục gốc và copy `dist/` đè lại lên web root).
- **Rollback Git**:
  ```bash
  git checkout master
  ```
  (hoặc xoá thư mục `react-app/` và `docs/migration/` nếu cần quay về trạng thái ban đầu).
