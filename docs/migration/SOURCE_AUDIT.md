# SOURCE AUDIT — Hệ thống QLSX (Vinh Gia Pottery)

## 1. Tổng quan công nghệ Vue hiện tại
- **Tên package**: `vue-antd-starter` (`v0.0.1`)
- **Framework**: Vue `^3.4.0` (Composition API `<script setup>` và một số component Options/Script setup hỗn hợp)
- **Build Tool**: Vite `^5.0.0`, `@vitejs/plugin-vue ^5.0.4`, `less ^4.4.1` (`modifyVars` `#c06252`, `border-radius-base: 4px`)
- **UI Library**: `ant-design-vue 3.2.20`
- **State Management**: `pinia ^2.2.0` (`src/stores/auth.js`)
- **Router**: `vue-router ^4.3.0` (`createWebHistory`, `src/router/index.js`, `src/router/guards.js`)
- **HTTP Client**: `axios ^1.7.0` với 2 instance độc lập (`src/plugins/axios.js`, `src/plugins/productionApi.js`)
- **Biểu đồ**: `echarts ^5.6.0` + `vue-echarts ^7.0.3` (CanvasRenderer, BarChart, LineChart, PieChart)
- **Excel**: `xlsx ^0.18.5`
- **Xử lý ngày giờ**: `dayjs ^1.11.18`
- **Biến môi trường** (`.env` / `.env.production`):
  - `VITE_USER_URL` (fallback `http(s)://userqlsx.vinhgiapottery.com/api`)
  - `VITE_USER_STORAGE_URL` (fallback `http(s)://userqlsx.vinhgiapottery.com`)
  - `VITE_PRODUCTION_API_URL` (fallback `http(s)://apidashboard.vinhgiapottery.com/api`)
  - `VITE_PRODUCTION_STORAGE_URL` (fallback `http(s)://apidashboard.vinhgiapottery.com`)

## 2. Cấu trúc thư mục nguồn Vue (`src/`)
- `src/main.js`: Khởi tạo Pinia, Antd, ECharts tree-shaking (`<v-chart />`), hydrate `auth.loadAuthFromLocalStorage()`, mount `#app`.
- `src/plugins/`: `axios.js` (User API + refresh token queue), `productionApi.js` (Production API, không có refresh queue, 401 -> hard logout).
- `src/stores/auth.js`: Lưu `auth_token`, `auth_user`, `auth_my_modules`, `auth_my_modules_roles` trong `localStorage`.
- `src/router/`:
  - `modules/auth.js`: `/login` (`guestOnly`), `/change-password-first-time` (`isForceChangePage`)
  - `modules/home.js`: `/` (`Home`)
  - `modules/profile.js`: `/profile` (`Profile`)
  - `modules/settings.js`: `/settings` (`requiresAdmin`), 6 route con (`user`, `departments`, `positions`, `roles`, `access-control`, `user-roles`)
  - `modules/production.js`: `/san-xuat` (`danh-muc`, `nang-suat`, `dau-vao-loi`, `bao-cao-nang-suat`, `bao-cao-layout`)
- `src/layouts/MainLayout.vue`: Sidebar desktop + Drawer mobile (`< 768px`), Header, Breadcrumb, Footer, FullScreenLoader khi chuyển route.
- `src/services/`:
  - `auth.js` (9 hàm Auth & `/me`)
  - `user_service/` (`userService.js`, `departmentService.js`, `positionService.js`, `roleService.js`, `moduleService.js`, `permissionService.js`)
  - `production_service/` (`workshopService.js`, `teamService.js`, `stageService.js`, `errorCodeService.js`, `standardCoefficientService.js`, `layoutCoefficientService.js`, `standardDailyProductivityService.js`, `layoutStandardProductivityService.js`, `standardProductAreaService.js`, `productivityEntryService.js`, `dataErrorService.js`)
- `src/utils/`: `env.js`, `storage.js`, `itemRuleHelper.js`, `layoutRatioHelper.js`.

## 3. Phân quyền & Bảo mật
- Không có WebSocket/SignalR.
- Cơ chế Token: Bearer JWT lưu ở `localStorage.getItem('auth_token')`.
- Route Guard (`src/router/guards.js`):
  1. Đồng bộ `auth_token` từ `localStorage`.
  2. Nếu có token và chưa `meLoaded`, gọi `GET /me` (`auth.fetchMe()`).
  3. Chặn route `requiresAuth` nếu thiếu token -> redirect `/login?redirect=...`.
  4. Chặn route `guestOnly` nếu đã có token -> redirect `/settings`.
  5. Chặn route `requiresAdmin` nếu `is_admin` không phải `true | 1 | "1"` -> warning notification + redirect `/`.
  6. Ép đổi mật khẩu lần đầu nếu `is_first_password_changed` là `0 | "0" | false` -> redirect `/change-password-first-time?redirect=...`.
- Phân quyền module (RBAC):
  - `user?.modules` từ `/me` (dùng trong `danh-muc`, `nang-suat`, `du-lieu-loi`).
  - Quyền Admin bypass mọi kiểm tra `can(code)`.
  - Sidebar hiện tại hiển thị menu tĩnh (không ẩn theo `moduleCodes`), kiểm tra quyền thực hiện ở cấp từng trang/tab và Backend.

## 4. Ghi nhận các lỗi/bất cập tồn tại trong Source Vue gốc (không tự ý đổi nghiệp vụ)
1. `src/views/settings/pages/userSetting/UserFormDrawer.vue`, `DepartmentFormModal.vue`, `PermissionAssignModal.vue`: cha truyền `v-model:visible`, con khai báo `open` / `update:open` (lệch prop đồng bộ đóng/mở trong Vue 3).
2. `src/views/settings/pages/roleSetting/RoleManagement.vue`: template bind `@reload="reload"` nhưng `reload` chưa được định nghĩa trong `<script setup>`.
3. `src/views/settings/pages/userRoleSetting/components/UserRoleAssignModal.vue`: file nháp cũ chưa hoàn thiện, không được import ở đâu.
4. `src/views/profile/Profile.vue`: template bind `:src="signatureUrl"` nhưng biến `signatureUrl` chưa được khai báo; route `src/router/modules/profile.js` import lowercase `profile.vue` thay vì `Profile.vue`.
5. `src/views/module/production/nang-suat/components/ProductivityTable.vue`: dòng 10–16 trong mobile card thiếu thẻ mở `<TableActionButtons`.
6. `src/views/home/index.vue`: lỗi cú pháp CSS `width: 30   0px;`.
7. `src/views/settings/pages/accessControl/components/ModuleFormModal.vue`: regex `/^[A-Z0-9_\\-]+$/` chứa thừa ký tự `\`.
8. `src/views/settings/pages/userSetting/UserManagement.vue`: truyền `record.avatar` trực tiếp mà không qua `resolveStoragePath`.
9. `src/views/module/production/danh-muc/nang-suat-theo-ngay/components/StandardDailyForm.vue` và `nang-suat-chuan-theo-layout/components/LayoutStdForm.vue`: tồn tại trên đĩa nhưng không được `index.vue` sử dụng.

*Các lỗi kỹ thuật UI/binding thuần túy ở trên (như prop đồng bộ modal/drawer, `signatureUrl` qua `resolveStoragePath`, hàm `reload` ở RoleManagement, thẻ mở `TableActionButtons`) được sửa đúng trong bản React mà không làm thay đổi logic nghiệp vụ hay API.*
