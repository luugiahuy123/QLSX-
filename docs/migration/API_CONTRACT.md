# API CONTRACT — Đặc tả tích hợp Backend (Không thay đổi BE)

## 1. Cấu hình Base URL & Clients
- **User Service Client** (`VITE_USER_URL`, fallback `http(s)://userqlsx.vinhgiapottery.com/api`, timeout `10000ms`):
  - Header: `Authorization: Bearer <localStorage.auth_token>`
  - Interceptor 401: tự động refresh bằng `POST /refresh` (instance `refreshClient` riêng, hàng đợi tránh gọi trùng), bỏ qua các path `/login`, `/refresh`, `/forgot-password`, `/reset-password`. Nếu refresh thất bại hoặc retry vẫn 401 -> xoá `auth_token`, `auth_user` và redirect `/login?redirect=...`.
- **Production Service Client** (`VITE_PRODUCTION_API_URL`, fallback `http(s)://apidashboard.vinhgiapottery.com/api`, timeout `10000ms`, riêng `save-calcs-bulk` `60000ms`):
  - Header: `Authorization: Bearer <localStorage.auth_token>`
  - Interceptor 401: xoá `auth_token`, `auth_user` và redirect `/login?redirect=...`.
- **Storage URLs**: `VITE_USER_STORAGE_URL` (`resolveStoragePath` tự ghép `/storage/...` nếu path tương đối).

## 2. Endpoints — User & Auth Service (`VITE_USER_URL`)

| Nhóm | Method | Endpoint | Params / Payload | Response |
|---|---|---|---|---|
| Auth | POST | `/login` | `{ email, password, remember }` | `{ token \| access_token, user }` |
| Auth | POST | `/logout` | — | `{ message }` |
| Auth | POST | `/refresh` | Header Bearer token | `{ token \| access_token, user? }` |
| Auth | GET | `/me` | — | `User` (kèm `modules`, `roles`, `department`, `position`, `is_admin`, `is_first_password_changed`) |
| Auth | GET | `/me/modules` | — | `[{ id, name, code }]` |
| Auth | GET | `/me/modules-with-roles` | — | `[{ id, name, code, roles }]` |
| Auth | POST | `/change-password` | `{ current_password, new_password, new_password_confirmation }` | `{ message }` |
| Auth | POST | `/change-password-first-time` | `{ password, password_confirmation }` | `{ message }` |
| Auth | POST | `/forgot-password` | `{ email }` | — |
| Auth | POST | `/reset-password` | `{ ... }` | — |
| Users | GET | `/users` | `params` (`ids`, ...), supports `AbortSignal` | `User[]` |
| Users | GET | `/users/:id` | — | `User` |
| Users | POST | `/users` | `{ name, msnv, email, phone?, address?, department_id?, position_id?, position_detail?, is_admin?, division? }` | `{ user } \| User` |
| Users | PUT | `/users/:id` | Same as create | `{ user } \| User` |
| Users | DELETE | `/users/:id` | — | — |
| Users | POST | `/users/:id/assign-role` | `{ role_ids: number[] }` | — |
| Users | POST | `/users/user/avatar` | `FormData(avatar)` | `{ ... }` |
| Users | POST | `/users/user/signature` | `FormData(signature)` | `{ ... }` |
| Users | GET | `/users/find-by-name` | `{ name }` | — |
| Users | GET | `/managers` | — | — |
| Depts | GET/POST/PUT/DELETE | `/departments`, `/departments/:id` | `{ name, code, description? }` | `Department[]` / `{ department }` |
| Positions | GET/POST/PUT/DELETE | `/positions`, `/positions/:id` | `{ name }` | `Position[]` / `{ position }` |
| Roles | GET/POST/PUT/DELETE | `/roles`, `/roles/:id` | `{ name, code }` | `Role[]` / `{ role }` |
| Modules | GET/POST/PUT/DELETE | `/modules`, `/modules/:id` | `{ name, code, description? }` | `Module[]` / `{ module }` |
| Perms | GET | `/actions` | `params` | `Action[]` |
| Perms | GET/POST | `/permissions` | `params` / `payload` | `Permission[]` |
| Perms | GET | `/permissions/by-module/:moduleId` | — | `Permission[]` |
| Perms | GET/POST | `/role-permissions` | `params` / `{ roleId, permissionIds }` | `RolePermission[]` |
| Perms | POST | `/permissions/update-role-permission` | `{ roleId, moduleId, permissionIds: number[] }` | — |
| Perms | GET | `/user-roles` | `params` | `[{ id, user_id, role_id, module_id }]` |
| Perms | POST | `/add-user-roles` | `{ user_id, role_id, module_id }` | — |
| Perms | DELETE | `/user-roles/:id` | — | — |
| Perms | GET | `/roles/:roleId/modules` | — | `[{ id, name }]` |

## 3. Endpoints — Production Service (`VITE_PRODUCTION_API_URL`)

| Nhóm | Method | Endpoint | Params / Payload | Response |
|---|---|---|---|---|
| Xưởng | GET/POST/PUT/DELETE | `/workshops`, `/workshops/:id` | `{ name, code }` | `Workshop[]` or `{ data }` |
| Tổ | GET/POST/PUT/DELETE | `/teams`, `/teams/:id` | `{ name, code, workshop_id }` (GET `?workshop_id`) | `Team[]` or `{ data }` |
| Công đoạn | GET/POST/PUT/DELETE | `/stages`, `/stages/:id` | `{ name, code }` | `Stage[]` or `{ data }` |
| Mã lỗi | GET/POST/PUT/DELETE | `/error-codes`, `/error-codes/:id` | `{ code, name }` | `ErrorCode[]` |
| Hệ số chuẩn | GET/POST/PUT/DELETE | `/standard-coefficients`, `/standard-coefficients/:id` | `{ item_code, coefficient }` | `StandardCoefficient[]` or `{ data }` |
| Hệ số layout | GET/POST/PUT/DELETE | `/layout-coefficients`, `/layout-coefficients/:id` | `{ item_code, l, w, h }` OR `{ item_code, coefficient, layout_ratio? }` | `LayoutCoefficient[]` |
| Hệ số layout | POST | `/layout-coefficients/calc-coefficient` | `{}` | `{ updated?, message? }` |
| Hệ số layout | POST | `/layout-coefficients/recalculate` | `{ ... }` | `{ updated?, standard_area?, message? }` |
| Hệ số layout | POST | `/layout-coefficients/generate-from-s-db/preview` | `{}` | `{ to_create, to_update, errors }` |
| Hệ số layout | POST | `/layout-coefficients/generate-from-s-db/apply` | `{}` | `{ created_count, updated_count, errors_count }` |
| NS ngày | GET/POST/DELETE | `/standard-daily-productivities`, `/standard-daily-productivities/:teamId` | `{ team_id, std_qty }` | `StandardDaily[]` |
| NS layout | GET/POST/DELETE | `/layout-standard-productivities`, `/layout-standard-productivities/:teamId` | `{ team_id, layout_std_qty }` | `LayoutStandard[]` |
| DT chuẩn | GET/POST/PUT/DELETE | `/standard-product-areas`, `/standard-product-areas/:id`, `/standard-product-areas/selected` | `{ standard_area, is_selected? }` | `StandardProductArea[]` |
| DT chuẩn | PUT | `/standard-product-areas/:id/select` | — | `StandardProductArea` |
| Năng suất | GET/POST/PUT/DELETE | `/productivity-entries`, `/productivity-entries/:id` | GET `{ date_from, date_to, workshop_id, team_id, order_no, item_code, created_by_name, _ts }`; Body `{ production_date, workshop_id, team_id, order_no, item_code, qty_actual, created_by_name }` | `ProductivityEntry[]` or `{ data }` |
| Năng suất | POST | `/productivity-entries/bulk-insert` | `{ rows: [{ production_date, workshop_code, team_code, order_no, item_code, qty_actual, created_by_name }] }` | `{ inserted?, ... }` |
| Năng suất | POST | `/productivity-entries/:id/save-calcs` | `{ qty_actual, qty_standard_product, qty_layout_output }` | `{ ... }` |
| Năng suất | POST | `/productivity-entries/save-calcs-bulk` | `{ rows: [{ id, qty_actual, qty_standard_product, qty_layout_output }] }` (timeout `60000`) | `{ ... }` |
| Dữ liệu lỗi | GET/POST/PUT/DELETE | `/data-errors`, `/data-errors/:id` | GET `{ order_no, item_code, workshop_id, team_id, date_from, date_to, page, per_page, _ts }`; Body `{ production_date, workshop_id, team_id, order_no, item_code, error_qty, error_code_1..3, error_stage_1..3, is_scrapped }` | Paginator `{ data, current_page, last_page, total }` or array |
| Dữ liệu lỗi | POST | `/data-errors/bulk-insert` | `{ rows: [...] }` | `{ ... }` |
| Dữ liệu lỗi | POST | `/data-errors/recalculate-converted-qty` | `{ order_no, item_code, workshop_id, team_id, date_from, date_to }` | `{ updated?, message? }` |
