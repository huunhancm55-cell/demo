# DEPLOYMENT — Điều kiện và quy trình đưa lên production

## Đợt 1 — 02/12/2026: Công trình mẫu + cờ tính năng + bộ máy trình diễn (chủ hệ thống phê duyệt thử nghiệm thực tế)
- PR từ `claude/construction-project-management-app-szd8xz` (lấy chọn lọc từ `feature/hn-architectural-experience`): mã + tài liệu + Skill; **không** kèm video / ảnh minh họa và trang demo.
- Mọi tính năng mới tắt mặc định (cờ `enablePortfolio`…). Merge xong app chạy như cũ cho tới khi chủ thầu bật trong Cài đặt → Tính năng thử nghiệm.
- Không có SQL / migration. Ghi dữ liệu: chỉ khi chủ thầu bấm "Tạo link" công trình mẫu (kho `share` hiện có, bản chụp đã lọc).
- Sao lưu trước triển khai: chủ hệ thống đã xuất `sao-luu-xay-dung-2026-12-01.json`. Rollback cấp 1: tắt cờ / tắt khẩn cấp; cấp 2: Revert PR.
- Tour biệt thự vườn (ảnh render thật + 1 đoạn video Veo) **không** nằm trong repo công khai; khách xem qua link trang trình diễn riêng (chia sẻ từ claude.ai) điền vào ô "Link tham quan 3D" của công trình mẫu. Lưu trữ tour trên Supabase là việc của GĐ 02–03.

## Đợt 2 — 02/12/2026: loại công trình + ảnh thực tế (theo yêu cầu chủ hệ thống)
- Chỉ sửa `portfolio.js`, `mau.js`, `mau.html`, `style.css`, `sw.js` (CACHE v37). Vẫn nằm sau cờ `enablePortfolio`.
- Trường mới `showcase.kind`, `showcase.real` (thêm, không đổi trường cũ). Trang khách cũ / dữ liệu cũ vẫn hiển thị bình thường.
- Rollback: tắt cờ, hoặc revert PR.

## Điều kiện cho các đợt sau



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
