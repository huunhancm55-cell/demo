# TEST REPORT — HN Architectural Experience

Môi trường: development. Máy chủ tĩnh cục bộ + Supabase giả lập (`mock-supabase.js`) + Chromium / Playwright (máy tính 1280×720, iPhone 14 giả lập). **Không dùng database thật.**

## 1. Hồi quy app quản lý (nhánh `feature/hn-architectural-experience`, 01/12/2026)

32 bộ kiểm thử Playwright, mỗi bộ chạy với máy chủ giả lập sạch.

| Bộ | Nội dung chính | Kết quả |
|---|---|---|
| t, t2 | In báo giá / hợp đồng, đọc số tiền | ✅ |
| t3, t4, t6 | Hồ sơ PDF, gói dự án, nhập / xuất | ✅ (21, 13 bước) |
| t5 | Báo giá, nhật ký, chi phí | ✅ 50 bước |
| t7–t11 | Tiến độ, thanh toán theo mốc, nghiệm thu | ✅ |
| t12 | Phát sinh + đồng bộ 2 máy | ✅ 35 |
| t13–t15 | Báo cáo tuần, link chủ nhà, đội thợ | ✅ |
| t16, t17 | Tiến độ theo hợp đồng Thanh Vũ | t16 ❌ → **lỗi của PR #28** (dán bảng có ngày bị trừ Tết thêm). Đã sửa, **PR #29**, chạy lại đạt 14/14 |
| t18–t21 | Đăng nhập, quên mật khẩu, giám sát | ✅ |
| t22 | Báo lỗi khi Supabase chưa bật Google | ❌ **cả trên bản stable** — kịch bản cũ không còn khớp máy chủ giả lập hiện tại (đã bật Google). Không phải hồi quy |
| t23–t29 | Duyệt tài khoản, lưu trữ dự án, Hôm nay, báo cáo đơn giản, chèn việc, đồng bộ ngày | ✅ |
| t30 | Nghỉ Tết | ✅ 19 |
| t31 | **Sao lưu → xóa sạch → khôi phục** | ✅ 5/5 (khớp 100%, đủ ảnh) — chạy cả trên `backup/stable-2026-12-01` |
| t32 | **Cinematic Tour Engine** | ✅ 29/29 |

## 2. Cinematic Tour Engine (t32, 29/29)

| Hạng mục | Kết quả đo |
|---|---|
| Khung đen khi chuyển cảnh (chụp liên tục, đo độ sáng TB YAVG 0–255) | Không có. T01: 44 ảnh, thấp nhất 100. Nhiều chặng (4 đoạn): 148 ảnh, thấp nhất 34 (cầu thang tối hơn). Ngày → đêm: thấp nhất 56. Dự phòng: 98. Điện thoại: > 25 |
| State machine | PRELOADING → PLAYING → COMPLETED → READY; không ERROR |
| Đi nhiều chặng theo graph | Ngoài nhà → phòng ngủ lầu 1: T02 → T04 → T06 → T07 |
| Chiều ngược | T07 ← → T06 ← → T04 ← (đoạn quay ngược riêng) |
| Khóa điều hướng khi đang chuyển | Lệnh khác bị từ chối, không chồng video |
| Bỏ qua | Tới đích sau ≈ 0,66 s |
| Mạng lỗi (chặn 1 video) | FALLBACK: ảnh mờ dần, vẫn tới đích, không đen |
| Tham quan tự động | Đủ 7 không gian theo tuyến; dừng / tiếp được |
| Hotspot | Máy tính lệch < 2 px; điện thoại dọc / xoay ngang lệch ≤ 0,6 px; chế độ xem toàn khung đúng; vùng chạm ≥ 44 px |
| Điện thoại dọc | Điểm chuyển phòng nằm ngoài khung được ghim mép màn hình (lỗi trải nghiệm phát hiện khi kiểm thử, đã sửa) |
| Giảm chuyển động (hệ điều hành) | Chuyển ảnh mờ dần, không phát video |
| Ngày / đêm | Cùng góc máy, chuyển ánh sáng |

**Minh chứng:** video quay màn hình một lượt tham quan tự động trên máy tính (73 giây) và iPhone (43 giây). Ảnh chụp điện thoại dọc. Gửi kèm báo cáo, không đưa vào repo.

## 3. Kiểm tra video tự động (`qc-transitions.js`)

16/16 đoạn (8 transition × 2 chiều) đạt:
- SSIM khung đầu / cuối so với keyframe 0,997–0,999;
- không khung đen; H.264 yuv420p, faststart, không tiếng; độ dài đúng; có WebM.

**Lỗi thật QC đã bắt được:** lần dựng đầu, đoạn T06 (lên cầu thang) có 1 chỗ nhảy hình ở giây 3,1. Nguyên nhân: trần tầng trệt trong mô hình không chừa lỗ cầu thang nên **camera xuyên trần**. Đã sửa mô hình, dựng lại T04–T07: đạt.

**Duyệt bằng mắt** (tờ 8 khung của T06 sau khi sửa): đi đúng lòng thang, cao độ mắt hợp lý, không xuyên vật thể. Mô hình minh họa còn vài mảng tối ở mép sàn / lan can do ánh sáng đơn giản — không phải lỗi hình học.

## 4. Chưa kiểm thử (cần thiết bị / quyền)
- iPhone Safari, Android Chrome, trình duyệt trong Zalo thật: chờ chủ hệ thống mở trang xem trước.
- Rollback cấp 1 (cờ): chưa có cờ (GĐ 02). Cấp 3 trên Supabase staging: chưa có staging.
- Bảo mật link khách v2: GĐ 03.

## 5. Lượt 2 (01/12/2026) — sửa phát video iPhone + Công trình mẫu

| Bộ | Kết quả |
|---|---|
| Hồi quy t…t31 (trừ t22, lỗi có sẵn của kịch bản) | ✅ 31/31 bộ đạt, chạy với máy chủ giả lập sạch từng bộ |
| t32 Cinematic Tour | ✅ 29/29 |
| t33 **giả lập iPhone** (video không tải trước; chặn tự phát) | Trước khi sửa: ❌ chờ 12,6 s rồi rơi về ảnh mờ dần — đúng lỗi chủ hệ thống gặp. Sau khi sửa: ✅ 2/2, video phát thật (5,2 s, 7,4 s) |
| t34 Công trình mẫu | ✅ 23/23: cờ mặc định tắt; tắt khẩn cấp; thêm mẫu, ảnh, ảnh bìa, thứ tự; tạo link; **quét dữ liệu link không có tên chủ nhà / địa chỉ / ngân sách / mã dự án**; khách xem trên iPhone: lọc, chi tiết, link thẳng; nút từ link tiến độ; thu hồi |

Trình xem artifact (giả lập viewer của claude.ai): trang tham quan tải và phát video T01 bình thường, không lỗi console.

## 6. Trước triển khai đợt 1 (02/12/2026) — đúng bản PR (main + phần HN-AX chọn lọc)
- Hồi quy 31 bộ (t…t31 trừ t22) + t34 công trình mẫu: ✅ tất cả đạt, máy chủ giả lập sạch từng bộ.
- t10 lúc đầu lỗi "kế hoạch mới: 0%, đúng tiến độ" — **cả trên bản production** — do kịch bản đặt cứng ngày khởi công 01/12/2026, sang 02/12 mốc đầu thành trễ. Sửa kịch bản dùng ngày hôm nay → đạt 17/17. Không phải lỗi app.

## 7. Đợt 2 (02/12/2026) — loại công trình + ảnh thực tế
- t35 (mới): ✅ 21/21. Gồm: chọn / bỏ chọn loại; lưu loại và ảnh thực tế theo từng công trình; bỏ ảnh khỏi trưng bày thì bỏ luôn dấu thực tế; dữ liệu link có `kind` / `real` hợp lệ; khách: nhãn loại, lọc hạng mục (kể cả kết hợp với lọc phong cách, kết quả rỗng), dòng Hạng mục, nhãn ảnh, chân trang theo loại; công trình chưa chọn loại hiển thị như cũ.
- t34 công trình mẫu (đợt 1): ✅ 23/23.
- Hồi quy t…t31 (trừ t22, lỗi có sẵn của kịch bản): ✅ tất cả đạt. t20 lỗi 1 lần do chờ hết giờ, chạy lại đạt 2/2 trên bản mới và đạt trên main → chập chờn của kịch bản, không phải hồi quy.
