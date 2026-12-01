# MIGRATION — Kế hoạch thay đổi dữ liệu (mở rộng trước, không thu hẹp)

Trạng thái: **chưa chạy migration nào.** Giai đoạn 00–01 không đụng database.

## Nguyên tắc
- Chỉ THÊM: kind mới trong `records`, bảng mới, bucket mới, function mới. Không `DROP`, không đổi tên, không xóa cột / bucket / policy đang dùng.
- Mỗi file migration trong `supabase/hnax/NNN-ten.sql` có: mục đích, câu lệnh idempotent (`if not exists`, `on conflict do nothing`), khối **ROLLBACK** đi kèm (chỉ gỡ đối tượng mới tạo, không chạm dữ liệu cũ).
- Chạy trên **staging** trước, ghi kết quả vào TEST_REPORT.md, rồi mới chạy production khi anh duyệt.

## Dự kiến

| # | Giai đoạn | Thay đổi | Ảnh hưởng client cũ | Rollback |
|---|---|---|---|---|
| — | 02 | Kind mới `tours` trong bảng `records` (metadata: phương án, revision, tầng, phòng, scene, hotspot, transition, camera graph — JSON). **Không cần SQL**: `records.kind` là text, RLS owner đã phủ | Không: client cũ bỏ qua kind lạ | Tắt cờ; bản ghi nằm yên |
| 001 | 02 | Bucket **riêng tư** `design` (ảnh gốc, keyframe, video): `public=false`, chỉ `is_member()` đọc / ghi, đường dẫn `p/<projectId>/<variantId>/<revId>/…` | Không | `delete from storage.buckets where id='design'` sau khi đã tải tệp ra |
| 002 | 03 | Bảng `tour_links(id uuid, project_id, token_hash, pin_hash, revision_id, sections jsonb, expires_at, locked, revoked_at, created_by, created_at)`. RLS: chỉ owner. Token và PIN chỉ lưu **hash** | Không | `drop table tour_links` (bảng mới) |
| 003 | 03 | Bảng `tour_published(revision_id, project_id, manifest jsonb, created_at)` — bản chụp **đã lọc** để khách xem; không tham chiếu dữ liệu nội bộ | Không | drop bảng mới |
| 004 | 03 | Edge Function `tour-view`: nhận token (+ PIN), kiểm tra hash / hạn / khóa / cờ, giới hạn tần suất, trả manifest đã lọc + **signed URL 10–30 phút** cho tệp trong `design` | Không | Xóa function |
| 005 | 05 | Bảng `tour_feedback(id, link_id, project_id, variant_id, revision_id, scene_id, room_id, x, y, body, attachments, author, status, created_at)` — khách chỉ INSERT qua Edge Function; `tour_approvals(id, link_id, revision_id, approved_by, approved_at, note)` chỉ thêm, không sửa / xóa | Không | drop bảng mới (sau khi xuất dữ liệu) |
| 006 | 06 | Bảng `tour_generation_jobs(id, project_id, provider, kind, input jsonb, status, cost_estimate, credits_used, result_path, error, created_at, updated_at)` | Không | drop bảng mới |

Không có bước nào sửa `records`, `members`, `access_requests`, bucket `files` / `share` hay link chủ nhà cũ. Link cũ `xem.html#token` tiếp tục chạy như hiện tại.

## Sửa mã ở điểm tích hợp (giai đoạn 02)
- `sync.js`: thêm `'tours'` vào `KINDS` (sau cờ). Client cũ không biết kind này → an toàn.
- `app.js` `restore()`: giữ các kind không có trong file sao lưu (rủi ro D1 trong AUDIT.md).
- `sw.js`: không cache `tour/demo/*.mp4|webm` và tệp từ Storage.
