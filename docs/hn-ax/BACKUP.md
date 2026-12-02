# BACKUP — Sao lưu trước khi phát triển HN Architectural Experience

## Đã làm (01/12/2026)

| Hạng mục | Trạng thái | Vị trí |
|---|---|---|
| Mã nguồn production | ✅ Nhánh backup `backup/stable-2026-12-01` = commit `44ea19c` (main tại thời điểm khóa) | GitHub, repo `huunhancm55-cell/demo` |
| Git tag ổn định | ⚠️ Môi trường làm việc không được phép đẩy tag. Đã tạo tag cục bộ `stable-pre-hnax-2026-12-01`. **Anh tạo tag trên GitHub** (bước dưới), hoặc dùng nhánh backup thay tag | — |
| Nhánh phát triển | ✅ `feature/hn-architectural-experience` (tách từ `44ea19c`) | GitHub |
| Schema, RLS, Storage policies | ✅ Có đủ dạng SQL trong repo: `supabase/setup.sql`, `share.sql`, `crew.sql`, `requests.sql` (nằm trong nhánh backup) | Repo |
| Cấu hình PWA, triển khai | ✅ `sw.js` (CACHE `qlxd-v34`), `manifest.webmanifest`, `config.js`, Pages từ `main` | Repo |
| Cơ chế sao lưu/khôi phục dữ liệu app | ✅ Kiểm thử khứ hồi trên dữ liệu mẫu: xuất → xóa → nhập → khớp 100% (TEST_REPORT.md) | — |
| **Dữ liệu Supabase thật** (records, members, access_requests) | ❌ **Chưa sao lưu** — phiên làm việc không có quyền truy cập database thật (đúng yêu cầu không ghi vào database thật) | Cần anh làm, bước dưới |
| **Storage thật** (bucket `files`, `share`) | ❌ Chưa sao lưu — như trên | Cần anh làm |
| Supabase Functions | Không có Edge Function nào đang dùng | — |
| Cấu hình Auth, Vault secret | Ghi lại bằng tay (bước dưới); **không** đưa secret vào repo | — |

Vì dữ liệu thật chưa được sao lưu, giai đoạn hiện tại **không có thay đổi nào chạm vào production** (không merge, không chạy SQL, không ghi Supabase).

## Việc anh cần làm trước khi bất kỳ thay đổi nào lên production

1. **Sao lưu dữ liệu app (5 phút, quan trọng nhất)**
   Mở app trên máy tính → đăng nhập tài khoản chủ → **Cài đặt → ⬇ Xuất sao lưu**. File `sao-luu-xay-dung-YYYY-MM-DD.json` gồm toàn bộ dự án, báo giá, nhật ký, chi phí, hồ sơ, tiến độ, vật liệu và ảnh/tệp đang có trên máy.
   Lưu file vào Google Drive (thư mục riêng tư), **không** đưa lên GitHub.
   Mở file thử bằng trình soạn thảo: thấy `"app":"qlxd"` và tên các dự án là được.
2. **Sao lưu database (Supabase)**: Dashboard → *Database → Backups*. Gói Pro trở lên có bản sao lưu hằng ngày tải về được. Với gói miễn phí, dùng *SQL Editor* chạy:
   ```sql
   select * from public.records;   -- Export → CSV
   select * from public.members;
   select * from public.access_requests;
   ```
   Hoặc dùng `supabase db dump` (Supabase CLI) với mật khẩu database, chạy **trên máy anh**.
3. **Sao lưu Storage**: Dashboard → Storage → bucket `files` và `share` → tải các thư mục. (Ảnh nhật ký cũng đã nằm trong file ở bước 1 nếu máy đã tải về.)
4. **Ghi lại cấu hình Auth** (chụp màn hình, lưu riêng tư): Authentication → Providers (Email, Google), URL Configuration (Site URL, Redirect URLs), Sign In/Up (Allow signups, Confirm email). Danh sách tên secret trong Vault (`resend_api_key`, `notify_email`) — chỉ tên, không giá trị.
5. **Danh sách link chủ nhà đang hoạt động**: trong app, các dự án đã bật "Link cho chủ nhà" (dữ liệu nằm trong file ở bước 1, trường `share`).
6. **Tạo tag (tùy chọn)**: GitHub → repo → Releases → *Draft a new release* → *Choose a tag*: `stable-pre-hnax-2026-12-01`, target: nhánh `backup/stable-2026-12-01` → Publish.

Sau khi làm xong, anh nhắn "đã sao lưu", em ghi nhận vào PROGRESS.md.

## Kiểm tra khả năng khôi phục

- Mã nguồn: `git checkout backup/stable-2026-12-01` chạy được ngay (không cần build) — đã kiểm thử bằng máy chủ tĩnh cục bộ.
- Dữ liệu app: kiểm thử khứ hồi tự động `tests` t31 (TEST_REPORT.md).
- Database/Storage thật: kiểm thử khôi phục **chỉ làm trên Supabase project staging riêng** (DEVELOPMENT.md), không làm trên production.
