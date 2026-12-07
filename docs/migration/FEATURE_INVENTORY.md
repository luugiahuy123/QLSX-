# FEATURE INVENTORY — Danh mục toàn bộ phân hệ & chức năng

## 1. Authentication, Shell & Profile
- **Đăng nhập (`/login`)**: Form `email`, `password`, `remember`, quên mật khẩu (thông báo chưa kích hoạt), gọi `POST /login` + `GET /me`, lưu token/user vào `localStorage`, điều hướng về `redirect || '/settings'`.
- **Đổi mật khẩu lần đầu (`/change-password-first-time`)**: Đo độ mạnh mật khẩu (5 tiêu chí, thang 0–5), bắt buộc >= 8 ký tự, xác nhận khớp, gọi `POST /change-password-first-time`, cập nhật `is_first_password_changed = 1`, đăng xuất nhanh.
- **Layout chính (`MainLayout`)**: Sidebar thu gọn/mở rộng (Desktop Sider + Mobile Drawer `<768px`), Header dropdown (Profile, Settings [Admin only], Đổi mật khẩu modal, Đăng xuất), Breadcrumb tự động, Footer, FullScreenLoader.
- **Trang chủ (`/`)**: Hiển thị logo công ty + tổng quan điều hướng nhanh.
- **Thông tin cá nhân (`/profile`)**: Xem hồ sơ, tải lên ảnh đại diện (`<= 2MB`, png/jpg/jpeg/webp), tải lên chữ ký (`<= 2MB`), thông tin liên hệ & tổ chức.

## 2. Cài đặt hệ thống (`/settings`, chỉ Admin)
- **Quản lý người dùng (`/settings/user`)**: Bảng 11 cột, tìm kiếm đa trường (`name`, `msnv`, `email`, `phone`), lọc phòng ban / bộ phận / quyền Admin, Drawer thêm/sửa 2 nhóm (Cơ bản & Công việc), xoá có xác nhận.
- **Phòng ban (`/settings/departments`)**: Tìm kiếm, thêm/sửa/xoá, tự động viết hoa mã phòng ban.
- **Chức vụ (`/settings/positions`)**: Tìm kiếm, thêm/sửa/xoá.
- **Chức năng / Vai trò (`/settings/roles`)**: Tìm kiếm, tải lại, thêm/sửa/xoá (mã tự viết hoa).
- **Vai trò & Phân quyền (`/settings/access-control`)**:
  - Card 1: CRUD danh sách Module (`name`, `code`, `description`) + phân trang & tìm kiếm.
  - Card 2: Bảng ma trận Role-Module-Permissions (`RolePermissionTable`), sửa quyền theo Role+Module (`PermissionAssignModal` checkbox group), xoá sạch quyền cặp Role+Module.
- **Gán vai trò cho người dùng (`/settings/user-roles`)**: Chọn Vai trò -> tải danh sách Module của vai trò (có cache) -> chọn nhiều Module -> Transfer 2 chiều (`Chưa gán` / `Đã gán` theo giao tập user có role ở TẤT CẢ module đang chọn) -> Lưu diff (`DELETE /user-roles/:id` & `POST /add-user-roles`).

## 3. Quản lý sản xuất — Danh mục (`/san-xuat/danh-muc`)
Gồm 9 tab phân quyền theo mã `*-VIEW`:
1. **Mã lỗi (`ma-loi`, `ML-*`)**: Tìm kiếm, sắp xếp theo mã, CRUD mã lỗi + dạng lỗi.
2. **Xưởng (`xuong`, `XUONG-*`)**: Tìm kiếm, sắp xếp theo mã, CRUD xưởng (`name`, `code`).
3. **Tổ (`to`, `TO-*`)**: Tìm kiếm từ khoá + lọc theo xưởng, CRUD tổ (`name`, `code`, `workshop_id`).
4. **Công đoạn (`cong-doan`, `CD-*`)**: Tìm kiếm, sắp xếp theo mã, CRUD công đoạn (`name`, `code`).
5. **Hệ số chuẩn (`he-so-chuan`, `HSC-*`)**: Tìm kiếm, sắp xếp theo mã hàng, CRUD (`item_code`, `coefficient` 4 chữ số thập phân), nút **"Danh sách mã thiếu"** kèm badge đếm đối chiếu `productivity-entries` vs `standard-coefficients`.
6. **Hệ số layout (`layout`, `HSL-*`)**: Tìm kiếm, CRUD với quy tắc có điều kiện (`canEditDims`: ký tự thứ 10 là `'0'` hoặc cặp 10–11 là `'S1'` -> nhập `L, W, H`; ngược lại nhập `coefficient`), nút **"Tạo mã theo bộ S (xem trước)"** (`GeneratePreviewModal` hiển thị tạo mới / ghi đè / lỗi + Áp dụng), nút **"Tính Diện tích sản phẩm chuẩn"**, nút **"Tính lại hệ số layout"**.
7. **Năng suất theo nhân công (`nang-suat-theo-ngay`, `NSTN-*`)**: Upsert theo `team_id` (`std_qty` 4 chữ số thập phân), khoá chọn tổ đã có dữ liệu khi thêm mới, xoá theo `team_id`.
8. **Năng suất chuẩn theo layout (`nang-suat-chuan-theo-layout`, `NSL-*`)**: Upsert theo `team_id` (`layout_std_qty` 4 chữ số thập phân), khoá chọn tổ đã có dữ liệu khi thêm mới, xoá theo `team_id`.
9. **Diện tích chuẩn (`dien-tich-chuan`, `DTC-*`)**: Danh sách diện tích sản phẩm chuẩn (`standard_area` 4 chữ số thập phân), thêm mới, chọn mặc định (`PUT /standard-product-areas/:id/select`).

## 4. Quản lý sản xuất — Dữ liệu năng suất (`/san-xuat/nang-suat`)
- Quyền: `DLNS-ADD`, `DLNS-EDIT`, `DLNS-DELETE`.
- Lọc khoảng ngày (mặc định đầu tháng -> cuối tháng hiện tại), Xưởng <-> Tổ liên kết, Đơn hàng, Mã hàng, Người tạo.
- Bảng dữ liệu hiển thị giá trị DB (`SL thực tế`, `SL quy đổi bộ → cái`, `SL theo SP chuẩn`, `SL theo SP Layout`), hỗ trợ tính & lưu 1 dòng (`save-calcs`) và lưu hàng loạt theo chunk 300 dòng (`save-calcs-bulk`) với thanh tiến trình.
- Panel cảnh báo mã hàng thiếu hệ số chuẩn / hệ số layout (`ProductivityIssuesPanel`).
- Thêm/Sửa/Xoá bản ghi (không cho chọn ngày tương lai).
- Xuất Excel 12 cột (fallback CSV BOM UTF-8).
- Nhập Excel/CSV (`ImportExcelModal`) có kiểm tra quy tắc mã hàng (`itemRuleHelper`), ngày sản xuất, trùng lặp trong file, gửi `bulk-insert`.

## 5. Quản lý sản xuất — Dữ liệu lỗi (`/san-xuat/dau-vao-loi`)
- Quyền: `ERROR-ADD`, `ERROR-EDIT`, `ERROR-DELETE`.
- Phân trang server (`page`, `per_page`), lọc thủ công (Đơn hàng, Mã hàng, Xưởng, Tổ, Từ ngày, Đến ngày).
- Thêm/Sửa/Xoá bản ghi lỗi (tối đa 3 cặp `Mã lỗi` + `Công đoạn PS`, cờ `Hủy`, xem trước `SL lỗi quy đổi` ngay trên modal).
- Nút **"Tính lại SL quy đổi"** (`POST /data-errors/recalculate-converted-qty`).
- Xuất Excel 15 cột (tự động phân trang gom toàn bộ dữ liệu khớp bộ lọc).
- Nhập Excel/CSV (`ImportExcelModal`) tự nhận diện header gộp 2 dòng, tự gán chỉ số `Công đoạn PS 1..3`, kiểm tra hợp lệ "Hủy", kiểm tra trùng mã lỗi & cặp `(công đoạn, mã lỗi)` trong dòng, precheck danh mục master trước khi gửi `bulk-insert`.

## 6. Báo cáo Sản xuất
- **Báo cáo năng suất (`/san-xuat/bao-cao-nang-suat`)**:
  - Lọc khoảng ngày (tự hoán đổi nếu từ > đến), Xưởng, Tổ, Mã hàng.
  - Bảng tổng hợp theo `Xưởng + Tổ + Mã hàng` (ghi chú đỏ nếu thiếu hệ số).
  - Bảng tổng theo Tổ (`TeamTotalsTable`) có dòng tổng cộng.
  - 2 khối biểu đồ ECharts Combo (Bar + Line) & Donut KPI (`TeamDailySummaryTable` cho NS chuẩn/ngày và `TeamLayoutSummaryTable` cho NS layout) với bộ lọc Xưởng/Tổ cho Donut.
- **Báo cáo lỗi / layout (`/san-xuat/bao-cao-layout`)**:
  - Bộ lọc Xưởng (bắt buộc), Từ ngày, Đến ngày, 5 checkbox chọn biểu đồ.
  - 5 thành phần trực quan hoá:
    1. `StageErrorRatePie`: Tỷ lệ lỗi theo công đoạn (lọc Tổ & nhiều Công đoạn, giữ nguyên `qty` trên mỗi công đoạn không chia đều, báo lỗi thiếu/trùng mã trong dòng).
    2. `TeamErrorCodeBar`: Top Tổ có tỷ lệ lỗi cao theo Dạng lỗi (thanh ngang xếp chồng, chia đều `allocateQuantity` theo các dạng lỗi trong dòng, gom phần còn lại vào `'Khác'`).
    3. `TeamErrorRatePie`: Donut tỷ lệ lỗi theo Tổ + Card tổng hợp (mẫu số bao gồm cả Tổ không có lỗi).
    4. `TeamCancelledOrdersBar`: Cột dọc tỷ lệ hàng hủy theo Tổ (`is_scrapped`, fallback đếm cặp `order_no__item_code`).
    5. `ItemErrorRateTable`: Bảng tỷ lệ lỗi theo Mã hàng (lọc Tổ, Công đoạn, Mã lỗi, Tìm mã hàng, Chỉ mã có lỗi; tỷ lệ chặn trần 100%; hàng mở rộng chi tiết theo Tổ và `(Công đoạn, Mã lỗi)`).
