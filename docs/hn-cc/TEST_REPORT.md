# TEST REPORT — HN COST CONTROL v1.0 (Giai đoạn 1)

Môi trường: máy chủ tĩnh cục bộ + Supabase giả lập (`tests/mock-supabase.js`, có RLS chủ thầu / giám sát như máy chủ thật) + Chromium (máy tính 1280×900, iPhone 14 giả lập). **Không dùng dữ liệu thật.** 3 công trình DEMO: khoán nhân công, phần thô, trọn gói.
Chạy: `node mock-supabase.js` (cổng 8766), phục vụ `xaydung/` ở cổng 8765 (bản ổn định ở 8767 cho TEST 12), rồi `node cost-control.test.js <thư mục có ảnh pf-GF_01.jpg>`.

## Kết quả theo yêu cầu

| Test | Nội dung | Kết quả |
|---|---|---|
| 01 | Khoán NC, CĐT cấp 50 tr vật tư | ✅ theo dõi số lượng, giá vốn không tăng, không tạo nợ phải trả |
| 02 | NC 10 tr đã xác nhận, trả 4 tr | ✅ chi phí 10 tr · thực chi 4 tr · còn phải trả 6 tr |
| 03 | Trả tiếp 6 tr | ✅ chi phí vẫn 10 tr, công nợ 0 |
| 04 | CĐT tạm ứng 100 tr chưa nghiệm thu | ✅ thực thu +100 tr, doanh thu nghiệm thu không tăng |
| 05 | Đặt 30 tr → nhận → dùng → thanh toán | ✅ chi phí chỉ 30 tr (đặt = cam kết; nhận = tồn + nợ; dùng = chi phí; trả = dòng tiền); 1 phiếu duy nhất, có lịch sử |
| 06 | Khoán 100 tr, nghiệm thu 40 tr, tạm ứng 10 tr | ✅ chi phí 40 tr · thực chi 10 tr · phải trả 30 tr · chưa hoàn thành 60 tr; tạm ứng trước nghiệm thu chưa là chi phí |
| 07 | DT 1 tỷ, đã chi 300 tr, còn 500 tr (gồm 100 tr cam kết) | ✅ chi phí dự báo 800 tr · lợi nhuận 200 tr · biên 20% |
| 08 | Khách / gọi API trực tiếp / đổi URL | ✅ bản chụp link chủ nhà không có ngân sách, chi phí, tổ đội, NCC, lương; không đăng nhập → 0 bản ghi; tài khoản giám sát được giao công trình gọi API → 0 bản ghi chi phí, dự án không có `fin` |
| 09 | Tạo phiếu, tải lại, máy thứ 2 | ✅ số bản ghi bằng nhau, không trùng mã; sửa trên máy 2 → máy 1 cập nhật đúng bản ghi; lợi nhuận dự báo khớp |
| 10 | Chức năng cũ trước / sau | ✅ 33 bộ hồi quy (t…t31 trừ t22 lỗi kịch bản có sẵn, + công trình mẫu t34, t35) đạt. t20 lỗi 1 lần khi chạy ngay sau t19, chạy riêng 3/3 đạt (chập chờn của kịch bản, cũng gặp trên bản main ngày 02/12) |
| 11 | Thiếu chi phí còn lại / giá vốn tương ứng | ✅ hiển thị "chưa đủ dữ liệu", không ra lợi nhuận |
| 12 | Khôi phục bản trước nâng cấp | ✅ file sao lưu của bản mới mở được ở bản `backup/stable-2026-12-02` (đủ dữ liệu, mọi màn hình không lỗi, giữ nguyên `fin`); nhập lại vào bản mới → số liệu tài chính khớp 100%. Ghi nhận: bản cũ cộng cả vật tư CĐT cấp vào "tổng chi" → rollback ưu tiên tắt cờ |

## Kiểm tra thêm (cost-control.test.js, 38 mục đạt)
- Cờ mặc định tắt: màn Chi phí cũ giữ nguyên; bật → menu "Tài chính"; tắt lại → màn cũ, tổng chi đúng (không cộng trả nợ / CĐT cấp).
- Ba loại hợp đồng lưu đúng; công trình cũ giữ "chưa phân loại".
- Ngân sách gốc ghi lịch sử; cảnh báo đỏ vượt ngân sách; công trình đỏ lên đầu tổng quan; bấm cảnh báo mở đúng dữ liệu.
- Nghi nhập trùng: cảnh báo, không tự xóa. Hủy phiếu đã xác nhận: giữ bản ghi + lý do, không còn tính chi phí. Nháp không tính.
- Ảnh chứng từ vào Hồ sơ "Chứng từ chi phí", liên kết phiếu. Xuất Excel đối chiếu.
- iPhone: nút + → số tiền, nhóm, nội dung → Lưu.

## Lỗi kiểm thử bắt được và đã sửa
1. Trả tạm ứng tổ đội **trước khi nghiệm thu** bị ghi thành "ứng trước" chung, không gắn vào hợp đồng khoán → nay gắn vào hợp đồng đang trả.
2. Sau khi tải lại trang menu vẫn ghi "Chi phí" tới khi mở tab → nay tên menu cập nhật theo cờ trước mỗi lần vẽ.
