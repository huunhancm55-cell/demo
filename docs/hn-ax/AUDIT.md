# AUDIT — Ứng dụng Hữu Nhân Quản lý công trình (trước HN Architectural Experience)

Ngày audit: 01/12/2026. Commit production được audit: `44ea19c` (main, đã gồm PR #28).

## 1. Hạ tầng và cấu trúc

| Hạng mục | Hiện trạng |
|---|---|
| Hosting | GitHub Pages, repo **công khai** `huunhancm55-cell/demo`, nhánh `main`, thư mục `xaydung/` → https://huunhancm55-cell.github.io/demo/xaydung/ |
| Triển khai | Merge PR vào `main` là lên production ngay (không có bước build) |
| Công nghệ | HTML/CSS/JS thuần, không framework, không bundler. Supabase JS vendored `vendor/supabase-js-2.118.0.js` |
| PWA | `sw.js` cache tên `qlxd-v34`, network-first + `cache: no-cache`, mất mạng dùng cache. Đổi tên CACHE là ép cập nhật |
| Supabase | Project `kecljgutfoudppclytxi`. `config.js` chứa URL + **publishable (anon) key** — được thiết kế để công khai; không có service-role key trong repo |
| SQL | `supabase/setup.sql`, `share.sql`, `crew.sql`, `requests.sql` (chạy tay trong SQL Editor) |

Các file chính (byte): `progress.js` 134k, `app.js` 99k, `docs.js` 62k, `style.css` 48k, `sync.js` 28k, `simple.js` 14k, `share.js` 13k, `accept.js` 12k, `crew.js` 12k, `xem.js` 7k, `today.js` 7k.

## 2. State, lưu trữ, đồng bộ

- **State toàn cục `S`** (app.js): `projects, quotes, logs, costs, docs, tasks, changes, materials, settings, ui`. `save()` ghi IndexedDB (DB `qlxd`, v2, store state/photos/files) rồi đẩy đồng bộ.
- **Ảnh/tệp** lưu IndexedDB (`photos` dạng dataURL, `files` dạng Blob) và Storage bucket `files` (`p/…` ảnh, `f/…` tệp).
- **Đồng bộ** (`sync.js`): bảng `records(id, kind, data jsonb, deleted, updated_at)`; `KINDS = projects, quotes, logs, costs, docs, tasks, changes, materials`; xóa bằng tombstone; realtime + kéo định kỳ.
  - **Quan trọng cho mở rộng:** bản ghi có `kind` không nằm trong `KINDS` bị client **bỏ qua** (`sync.js:122`), và client chỉ đẩy các kind nó biết. ⇒ Thêm kind mới (VD `tours`) **an toàn với client cũ**: bản cũ không đọc, không ghi đè, không xóa.
- **Sao lưu trong app** (Cài đặt → Xuất sao lưu): JSON gồm toàn bộ `S` + ảnh + tệp (dataURL). Nhập lại: thay dữ liệu máy rồi gộp với máy chủ (máy chủ ưu tiên, không xóa trên máy chủ). Có kiểm thử khứ hồi (xem TEST_REPORT.md).

## 3. Phân quyền

- Supabase Auth (email/mật khẩu, Google). Bảng `members` (owner/supervisor/crew), `access_requests` (duyệt tài khoản, email qua Resend + pg_net + Vault).
- RLS `records`: owner (`is_member()`) toàn quyền; supervisor/crew chỉ thấy dự án được giao qua view `crew_projects_v` (đã lược trường) và các kind được phép.
- Storage: `files` chỉ thành viên; crew đọc/ghi `p/%`, không xóa.

## 4. Link chủ nhà hiện tại (`share.js` + `xem.html/xem.js`)

- Token 18 ký tự ngẫu nhiên (`crypto.getRandomValues`, ~90 bit). Link `xem.html#<token>` (token nằm sau `#`, không gửi lên máy chủ web).
- Dữ liệu: `share/<token>/data.json` + ảnh JPEG 1280px trong bucket **public** `share`. Ghi/xóa chỉ thành viên; người ngoài không liệt kê được bucket (RLS select), nhưng **ai có URL là đọc được**.
- Nội dung snapshot đã lọc: tiến độ, nghiệm thu, nhật ký (40), ảnh (80), vật liệu **không giá / không nhà cung cấp**, phát sinh không tiền. **Không có chi phí, giá vốn, lợi nhuận.** Có tên + địa chỉ chủ nhà.
- Cập nhật: tự đẩy sau 20 giây kể từ lần sửa cuối (`Share.touch`). Thu hồi: xóa `data.json` + ảnh, `share.on=false`.
- `xem.html` có `noindex, nofollow`, `no-referrer`.

## 5. Tái sử dụng cho HN Architectural Experience

| Có sẵn, dùng lại | Cách dùng |
|---|---|
| Thẻ dự án, sheet toàn màn hình (`openSheet`), component card/button/chip, dark mode | Đặt nút "Thiết kế & Trình diễn" cạnh Tiến độ/Hồ sơ |
| Cơ chế `records` + KINDS | Thêm kind `tours` (metadata phương án, scene, hotspot, transition) — không lưu video/ảnh lớn trong record |
| Storage `files` (riêng tư) | Ảnh/video gốc của thiết kế: `d/<projectId>/<variant>/<rev>/…` |
| Sổ vật liệu `S.materials` | Hotspot vật liệu tham chiếu `materialId`, không tạo hệ vật liệu mới |
| Hồ sơ `S.docs` | Bản vẽ PDF mặt bằng: liên kết docId, không sao chép |
| Snapshot + token + `xem.html` | Nâng cấp thành Client Portal v2, giữ tương thích link cũ |

## 6. Cần nâng cấp / bổ sung

1. **Link khách v2**: thời hạn, PIN (hash phía máy chủ), tạm khóa, nhiều link/dự án, chọn nội dung, chọn phiên bản công bố — cần Edge Function hoặc RPC `security definer` + bucket riêng tư + signed URL ngắn hạn. Bucket `share` công khai hiện tại **không đủ** cho hồ sơ thiết kế.
2. Module mới độc lập: Cinematic Tour Engine (`xaydung/tour/`), Design Manager, Feedback.
3. Feature flags (mặc định tắt) + công tắc khẩn cấp.
4. Video lớn: không đi qua IndexedDB/`records`; tải trực tiếp Storage, chỉ metadata đồng bộ.

## 7. Rủi ro

**Bảo mật**
- R1. Bucket `share` công khai: URL lộ (chuyển tiếp tin nhắn) là xem được đến khi thu hồi; CDN có thể giữ bản cũ một thời gian sau thu hồi. Không có hạn dùng, không PIN. → Không dùng `share` cho hồ sơ thiết kế; Client Portal v2 dùng bucket riêng tư + signed URL.
- R2. Snapshot hiện tại chứa tên, địa chỉ chủ nhà trên URL công khai — chấp nhận được với link có token, nhưng v2 nên cho tắt.
- R3. Repo công khai: không bao giờ commit dữ liệu khách, khóa bí mật, file thiết kế thật. Tài liệu kỹ thuật không chứa thông tin cá nhân.
- R4. `xem.html` cùng origin với app quản lý: trang khách v2 không được truy cập IndexedDB/session của app (không dùng chung `localStorage` key, không đọc `S`).

**Mất dữ liệu**
- D1. `restore()` thay toàn bộ `S` trên máy: nếu sau này có kind `tours` mà file sao lưu cũ không có, máy sẽ mất bản tours cục bộ (máy chủ vẫn giữ và đồng bộ lại). → Phase 02: `restore` giữ kind không có trong file.
- D2. Không có bản sao lưu Supabase tự động tải về được (gói miễn phí). → BACKUP.md.
- D3. IndexedDB có thể bị trình duyệt dọn khi đầy bộ nhớ → không lưu video trong IndexedDB.

**Ảnh hưởng chức năng cũ**
- F1. `sw.js` cache mọi GET cùng origin: video tour (vài chục MB) **không được** vào cache PWA → bổ sung loại trừ `/tour/media/` và Range request khi tích hợp.
- F2. `app.js`/`progress.js` lớn, nhiều hàm toàn cục: module mới phải đặt trong namespace riêng (`HNTour`), không khai báo `const` toàn cục trùng tên.
- F3. Merge vào `main` = lên production ngay → mọi tích hợp phải sau feature flag tắt mặc định.

## 8. Phương án migration và rollback (tóm tắt)

- Mở rộng, không thu hẹp: kind mới `tours`, bucket mới `design` (riêng tư), bảng mới `tour_links`, `tour_feedback`; **không** sửa/xóa bảng, cột, bucket, policy cũ. Chi tiết: MIGRATION.md.
- Rollback 3 cấp: tắt flag → triển khai lại `backup/stable-2026-12-01` + đổi tên CACHE → khôi phục dữ liệu từ sao lưu. Chi tiết: ROLLBACK.md.
