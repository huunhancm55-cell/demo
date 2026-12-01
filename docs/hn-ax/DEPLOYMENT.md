# DEPLOYMENT — Điều kiện và quy trình đưa lên production

**Chưa triển khai gì lên production.** Mọi thay đổi HN-AX đang nằm trên nhánh `feature/hn-architectural-experience`.

## Điều kiện bắt buộc (tất cả phải ✅ và anh phê duyệt)

| Điều kiện | Trạng thái |
|---|---|
| Sao lưu dữ liệu thật đã kiểm tra (BACKUP.md bước 1–4) | ❌ chờ anh |
| Staging đầy đủ hoạt động (Supabase staging) | ❌ chờ anh tạo project |
| Kiểm thử hồi quy toàn bộ chức năng cũ | ✅ trên development (TEST_REPORT.md) |
| Kiểm thử rollback cấp 1–2–3 trên staging | Cấp 2 ✅ cục bộ · cấp 1, 3 chờ |
| Kiểm thử bảo mật link khách | Chưa (giai đoạn 03) |
| Kiểm thử hiệu ứng Cinematic Tour trên iPhone thật / Zalo / Android | Chờ anh xem bản staging xem trước |
| Phê duyệt của chủ hệ thống | ❌ |

## Quy trình
1. Tạo PR `feature/hn-architectural-experience` → `main` (chỉ khi anh yêu cầu). PR ghi rõ cờ mặc định tắt.
2. Anh merge. Pages triển khai sau 1–2 phút. `sw.js` đổi tên CACHE để máy nhận bản mới.
3. Kiểm tra nhanh production: đăng nhập, mở dự án, tiến độ, link chủ nhà cũ.
4. Bật cờ **chỉ cho 1 dự án thử** (`pilotProjects`), không bật đồng loạt.
5. Theo dõi 1 tuần; có lỗi → ROLLBACK.md cấp 1.
