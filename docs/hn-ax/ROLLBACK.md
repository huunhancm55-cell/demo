# ROLLBACK — Quay lại phiên bản ổn định

Mốc ổn định: nhánh **`backup/stable-2026-12-01`** = commit **`44ea19c`** (production ngày 01/12/2026, trước mọi thay đổi HN Architectural Experience). Tag `stable-pre-hnax-2026-12-01` nếu đã tạo (BACKUP.md bước 6).

Nguyên tắc: rollback **không làm mất dữ liệu phát sinh sau nâng cấp**. Dữ liệu dự án nằm ở IndexedDB các máy và bảng `records` trên Supabase; quay mã nguồn về bản cũ không xóa dữ liệu. Bản cũ bỏ qua các loại dữ liệu mới (kind `tours`), nên các dữ liệu này nằm yên trên máy chủ và dùng lại được khi bật lại.

## Cấp 1 — Tắt tính năng mới (vài giây, không cần triển khai)

Áp dụng khi module mới lỗi nhưng app cũ vẫn chạy.

1. Trong app → **Cài đặt → Tính năng thử nghiệm** → tắt **"Tắt khẩn cấp toàn bộ module mới"**. Hoặc tắt từng cờ: `enableDesignManager`, `enableCinematicTour`, `enableClientPortalV2`, `enableDesignFeedback`, `enableHiggsfield`, `enableSketchUpIntegration`.
2. Cờ đồng bộ qua máy chủ (bản ghi `settings`), nên mọi máy nhận trong vòng 1 phút. Máy offline nhận khi có mạng.
3. Link khách v2 (khi đã có) trả về "Link tạm ngưng" ngay, vì Edge Function kiểm tra cờ phía máy chủ.

Kiểm tra: mở app, thẻ dự án không còn nút "Thiết kế & Trình diễn"; Báo giá / Nhật ký / Chi phí / Tiến độ vẫn bình thường.

> Trạng thái hiện tại (giai đoạn 01): module mới **chưa tích hợp** vào app production, cờ chưa có trên production. Cấp 1 áp dụng từ giai đoạn 02.

## Cấp 2 — Triển khai lại bản ổn định (5–10 phút)

Áp dụng khi app cũ bị ảnh hưởng sau khi merge.

**Cách A — Revert PR (khuyên dùng, giữ lịch sử):** GitHub → Pull requests → mở PR đã merge gây lỗi → nút **Revert** → tạo PR revert → **Merge**. Pages tự triển khai lại sau 1–2 phút.

**Cách B — Đưa `main` về đúng bản ổn định** (khi nhiều PR liên tiếp có lỗi). Chạy trên máy có git:
```bash
git fetch origin
git checkout -b rollback-to-stable origin/main
git checkout origin/backup/stable-2026-12-01 -- xaydung supabase
# Ép trình duyệt bỏ bộ đệm cũ: đặt tên CACHE trong xaydung/sw.js LỚN HƠN mọi tên đã từng triển khai (VD qlxd-v99)
git commit -am "Rollback mã nguồn về bản ổn định 44ea19c"
git push origin rollback-to-stable   # rồi tạo PR vào main và merge
```
Không dùng `git push --force` lên `main`.

**Service Worker:** `sw.js` là network-first và xóa cache khác tên khi kích hoạt. Chỉ cần tên `CACHE` mới khác các tên cũ, máy người dùng nhận bản rollback ở lần mở app tiếp theo (có mạng). Nếu một máy vẫn hiện bản lỗi: mở app → kéo làm mới 2 lần. Hoặc Cài đặt trình duyệt → Xóa dữ liệu trang. **Chỉ làm vậy sau khi máy đó đã đồng bộ xong**, vì dữ liệu chưa đồng bộ nằm trong IndexedDB.

Kiểm tra sau rollback: đăng nhập, mở 1 dự án, sửa 1 nhật ký, mở trên máy thứ hai thấy thay đổi, mở link chủ nhà cũ thấy dữ liệu.

## Cấp 3 — Khôi phục dữ liệu (chỉ khi dữ liệu hỏng / mất)

1. **Không khôi phục thẳng lên production trước khi thử.** Làm trên Supabase project staging (DEVELOPMENT.md): chạy `supabase/*.sql` → nhập file CSV `records` đã sao lưu → mở app staging trỏ tới staging → kiểm tra.
2. Khôi phục dữ liệu app trên 1 máy: Cài đặt → **⬆ Nhập sao lưu** → chọn file JSON đã xuất (BACKUP.md bước 1).
   - Khi đang đăng nhập đồng bộ: dữ liệu file thay dữ liệu máy, rồi **gộp** với máy chủ. Bản trên máy chủ được ưu tiên, không mục nào trên máy chủ bị xóa.
   - Muốn ép dữ liệu file lên máy chủ: đăng xuất đồng bộ → nhập file → đăng nhập lại.
3. **Đối soát dữ liệu phát sinh trong thời gian nâng cấp:** so số bản ghi theo `kind` và `updated_at` sau mốc nâng cấp, giữa bảng `records` và file sao lưu:
   ```sql
   select kind, count(*), max(updated_at) from public.records group by kind;
   ```
   Không xóa bản ghi có `updated_at` mới hơn bản sao lưu. Bản ghi `kind='tours'` giữ nguyên; bản cũ không dùng tới chúng.
4. Storage: tải lại thư mục đã sao lưu vào bucket tương ứng (ghi đè cùng tên là an toàn vì tên tệp là ID ngẫu nhiên).

## Đã kiểm thử

| Kiểm thử | Kết quả |
|---|---|
| Bản `backup/stable-2026-12-01` chạy độc lập (máy chủ tĩnh cục bộ) | ✅ |
| Sao lưu → xóa sạch → khôi phục trên bản stable và bản đang phát triển | ✅ khớp 100%, đủ ảnh |
| Cấp 1 (tắt cờ) | Chưa áp dụng — cờ có từ giai đoạn 02 |
| Cấp 3 trên Supabase staging | Chưa làm — cần anh tạo Supabase project staging (DEVELOPMENT.md) |
