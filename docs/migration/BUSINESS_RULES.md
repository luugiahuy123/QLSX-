# BUSINESS RULES — Quy tắc nghiệp vụ & Công thức tính toán (Single Source of Truth)

## 1. Quy tắc mã hàng (`src/utils/itemRuleHelper.js`)
- `itemCode` trim chuỗi; bắt buộc tối thiểu **11 ký tự**.
- Ký tự thứ 10 (`s[9]`, 0-based) là `group`, chỉ chấp nhận: `'0' | 'S' | 'L' | 'B' | 'X' | 'F'`.
- Nếu `group === '0'`: ký tự thứ 11 (`s[10]`) phải thuộc `'1'..'6'` (`01..06`).
- Nếu `group` thuộc `S/L/B/X/F`: cặp 2 ký tự `s.slice(9, 11)` phải khớp:
  - `S`: `S1..S6`
  - `L`: `L2..L5` (cấm `L1`, `L6`)
  - `B`: `B2..B5` (cấm `B1`, `B6`)
  - `X`: `X1..X6`
  - `F`: `F1`

## 2. Quy tắc hệ số layout & tính sản lượng (`layoutRatioHelper.js` & `nang-suat`)
- **Khóa tra cứu layout 11 ký tự**: `toLayoutKey(code) = String(code ?? '').trim().toUpperCase().substring(0, 11)`.
- **Khóa tra cứu hệ số chuẩn**: `toCode(code) = String(code ?? '').trim().toUpperCase()`.
- **Tính SL theo SP chuẩn (`nang-suat/index.vue`)**:
  - Dùng `qty_actual` (bộ), **không** dùng `qty_actual_converted`.
  - `qty_standard_product = Math.round(Number(qty_actual) * Number(coefficient))`.
- **Tính SL theo SP Layout (`nang-suat/index.vue` & `bao-cao/nang-suat`)**:
  - Dùng `qty_actual` (bộ), tra `layoutRatioMap` theo `toLayoutKey(item_code)`.
  - `product = Number(qty_actual) * Number(layout_ratio)`.
  - Làm tròn: nếu `product > 0` thì `Math.max(1, Math.round(product))`; ngược lại `Math.round(product)`.
  - Lưu hàng loạt qua `saveCalcsBulkChunked(rows, 300, onProgress)` (tối đa 300 dòng/batch, tuần tự).
- **Quy tắc hiển thị trên bảng Năng suất (`FIX_DB_DISPLAY_V11`)**:
  - Luôn hiển thị giá trị đã lưu từ DB (`qty_actual_converted`, `qty_standard_product`, `qty_layout_output`), không tự fallback tính toán đè lên cột hiển thị khi chưa bấm Lưu tính toán.
- **Quy tắc nhập kích thước `LayoutCoeffModal`**:
  - Cho phép sửa `L, W, H` (`canEditDims`) **chỉ khi** ký tự thứ 10 (`code[9]`) là `'0'` HOẶC cặp ký tự 10–11 (`code.slice(9, 11)`) là `'S1'` (không phân biệt hoa thường).
  - Khi `canEditDims = true`: gửi `{ item_code, l, w, h }` (3 chữ số thập phân, khóa **chữ thường** `l`, `w`, `h`).
  - Khi `canEditDims = false`: khoá `L, W, H`, cho nhập `coefficient` (4 chữ số thập phân) và gửi `{ item_code, coefficient }`.
- **Quy đổi Bộ → Cái trên `DateErrorModal` (`convertedQtyPreview`)**:
  - `extractBundleCode(itemCode)`: tách theo `'-'`, trim bỏ phần tử rỗng; nếu `parts.length >= 4` lấy `parts[parts.length - 2]`; nếu `parts.length === 3` lấy `parts[2]`; ngược lại `null`.
  - `bundlePieceCountMap`: `S1:1, B1:1, L1:1, S2..S6:2..6, L2..L5:2..5, B2..B5:2..5, X1:2, X2:2, X3:2, X4:3, X5:3, X6:4`, mặc định `1`.
  - `error_qty_converted = Math.round(actual * pieceCount * 10000) / 10000` (chỉ hiển thị preview; backend tự tính khi lưu).

## 3. Quy tắc Báo cáo Năng suất (`bao-cao/nang-suat`)
- Nhóm dữ liệu theo khóa `${workshop_id}::${team_id}::${item_code}` (bỏ qua dòng không có `item_code`).
- Tính `calculateStandardQty` (`Math.round(qty_actual * coeff)`) và `calculateLayoutQty` (`product > 0 ? Math.max(1, Math.round(product)) : Math.round(product)`) **cho từng dòng trước khi cộng dồn**.
- Nếu nhóm không có bất kỳ dòng nào tra được hệ số chuẩn -> `slsp_nang_suat = null` và gắn ghi chú `'Không tìm thấy hệ số chuẩn cho mã hàng'`; tương tự cho layout -> `'Không tìm thấy hệ số layout cho mã hàng'`.
- Số ngày có dữ liệu (`dataDays`): đếm số ngày duy nhất (`YYYY-MM-DD`) theo cặp `${workshop_id}::${team_id}`, lấy từ trường đầu tiên có giá trị trong `[work_date, working_date, entry_date, production_date, report_date, date, created_at]`.
- `ns_chuan_khoang = ns_ngay * dataDays` (chỉ khi `ns_ngay` hữu hạn và `dataDays > 0`).
- `ty_le_pct = (tong / ns_chuan_khoang) * 100`.
- Biểu đồ Donut KPI: `ratio = (total / kpi) * 100`; `achieved = Math.min(ratio, 100)`, `shortage = Math.max(100 - ratio, 0)`, `over = Math.max(ratio - 100, 0)`.

## 4. Quy tắc Báo cáo Lỗi / Layout (`bao-cao/layout`)
- **Ưu tiên lấy số lượng (`reportQuantityUtils.js`)**:
  - `getActualQty(row)`: ưu tiên `qty_actual_converted` (kể cả bằng `0`!), fallback `qty_actual`, `actual`.
  - `getErrorQty(row)`: ưu tiên `error_qty_converted` (kể cả bằng `0`!), fallback `error_qty`, `defect_qty`, `qty_error`, `scrap_qty`, `cancel_qty`, `canceled_qty`.
- **Phân bổ không sai số (`allocateQuantity(total, items)`)**: chia đều `share = total / n`, phần tử cuối nhận `total - share * (n - 1)`.
- **Tỷ lệ lỗi theo công đoạn (`StageErrorRatePie`)**:
  - Mẫu số `denominatorActual`: tổng `getActualQty` theo `teamId` (không lọc theo công đoạn).
  - **Không chia đều theo công đoạn**: mỗi công đoạn duy nhất xuất hiện trong 1 dòng được cộng **toàn bộ `qty`** của dòng đó; `totalErrors` = tổng lát các công đoạn.
- **Lỗi theo dạng lỗi (`TeamErrorCodeBar`)**:
  - Tổng lỗi mỗi tổ tính 1 lần/dòng; chia đều bằng `allocateQuantity` cho các dạng lỗi duy nhất trong dòng; lấy `topN` tổ và `maxTypes` dạng lỗi lớn nhất, phần còn lại gộp `'Khác'`.
- **Tỷ lệ lỗi theo tổ (`TeamErrorRatePie`)**:
  - Tổng `totalActual` tính trên **toàn bộ các tổ có `actual > 0` (bao gồm tổ 0 lỗi)**.
- **Tỷ lệ hàng hủy (`TeamCancelledOrdersBar`)**:
  - Lọc dòng có `is_scrapped` là `true | 1 | 'true'`. Nếu tổng `getErrorQty > 0` theo tổ bằng 0 thì fallback đếm số cặp duy nhất `${order_no}__${item_code}`. Giữ cả tổ có `0%` nếu `actual > 0`.
- **Tỷ lệ lỗi theo mã hàng (`ItemErrorRateTable`)**:
  - Chia đều `qty` theo các cặp `(stage, code)` duy nhất trong dòng bằng `allocateQuantity`.
  - **Công thức chặn trần 100%**: `rate = actual > 0 ? (Math.min(errors, actual) / actual) * 100 : 0` (cột `errors` vẫn giữ nguyên số lượng lỗi đầy đủ).

## 5. Quy tắc Phân quyền & Import Excel
- **Import Năng suất**: 6 cột bắt buộc (`ngay_san_xuat`, `xuong`, `to_nhom`, `don_hang`/`đon_hang`, `ma_hang`, `slsx_thuc_te`), không cho ngày tương lai, bắt buộc đạt `validateItemCodeRule`, cấm trùng `${production_date}__${item_code}__${order_no}__${team_code}` trong file.
- **Import Dữ liệu lỗi**: Tự quét 5 dòng đầu tìm dòng header (`hit >= 4`), gộp header 2 dòng và tự đánh số `Công đoạn PS 1..3` theo `Mã lỗi 1..3`; bắt buộc hợp lệ cột `Hủy` (`''` hoặc `'huy'`), không có `Công đoạn PS` mà thiếu `Mã lỗi`, không trùng mã lỗi hoặc cặp `(công đoạn, mã lỗi)` trên cùng dòng; precheck khớp `workshop`, `team`, `errorCode`, `stage` trước khi `bulk-insert`.
- **Gán vai trò cho người dùng (`UserRoleIndex`)**: Giao tập `targetKeys` chứa các user đang có `roleId` trên **tất cả** `selectedModuleIds`; khi Lưu tính diff thêm/xoá theo phạm vi `(roleId, selectedModuleIds)`.
