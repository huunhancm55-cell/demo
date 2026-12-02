# Xuất bản cho khách (giai đoạn 03–04)

**Không đưa hồ sơ thật lên link khi giai đoạn 03 (bảo mật) chưa nghiệm thu.** Link cũ `xem.html#token` (tiến độ) giữ nguyên hoạt động.

## Mô hình
- **Published revision**: khi bấm "Xuất bản", app tạo bản chụp `tour_published` đã lọc (chỉ scene / ảnh / video thuộc revision đã duyệt + các mục được bật). Bản nháp sửa tiếp không ảnh hưởng bản khách đang xem.
- **Link** (`tour_links`): token ngẫu nhiên ≥ 128 bit, chỉ lưu `sha256(token)`; PIN tùy chọn, lưu hash có salt (bcrypt / scrypt) — xác minh trong Edge Function; hạn dùng; tạm khóa; thu hồi; chọn mục (ngoại thất, nội thất, mặt bằng, video, phương án, vật liệu, tiến độ, nhật ký, nghiệm thu, góp ý, xác nhận) — mặc định chỉ mục đã duyệt.
- **Truy cập tệp**: bucket `design` **riêng tư**; Edge Function trả signed URL 10–30 phút cho đúng các tệp trong bản đã công bố. Đổi projectId / đường dẫn không mở được tệp khác.
- **URL**: `xem.html?t=<token>` (hoặc `#t=` để token không vào log máy chủ web); `noindex`, `no-referrer`.
- **Zalo**: kiểm tra trình duyệt trong Zalo (iOS / Android) mở video `playsinline` muted được; có nút "Mở bằng trình duyệt".
- **QR**: sinh phía client từ link.

## Thu hồi
Đặt `revoked_at` → Edge Function từ chối ngay. Signed URL đã cấp còn dùng được tới khi hết hạn (≤ 30 phút). Nội dung khách đã lưu / chụp màn hình không thu hồi được — ghi rõ cho chủ thầu.
