# Checklist bảo mật (bắt buộc trước khi công bố hồ sơ thật)

☐ Trang khách không gọi trực tiếp bảng `records` / bucket `files`; chỉ qua Edge Function / RPC trả dữ liệu đã lọc.
☐ Dữ liệu trả về không có: chi phí, giá vốn, lợi nhuận, ngân sách, giá nhân công, nhà cung cấp, công nợ, báo giá nội bộ, hồ sơ chưa công bố, dự án khác. Kiểm thử tự động: quét JSON trả về tìm khóa `cost|price|budget|profit|supplier|amount`.
☐ Token ≥ 128 bit, chỉ lưu hash; PIN hash + salt; sai PIN giới hạn 5 lần / 15 phút / link + IP.
☐ Hết hạn, tạm khóa, thu hồi được kiểm thử (truy cập sau thu hồi → 403).
☐ Bucket `design` riêng tư; signed URL ≤ 30 phút; đổi `projectId` / đường dẫn → 403.
☐ Không service-role key / secret trong GitHub Pages; secret chỉ ở Supabase (Vault / biến môi trường Function).
☐ `noindex, nofollow`, `no-referrer`; không Google Analytics / pixel bên thứ ba trên trang khách.
☐ Trang khách không đọc IndexedDB / localStorage của app quản lý (khóa riêng `hnax-client-*`).
☐ Service Worker không cache dữ liệu / tệp riêng tư của link khách lâu dài; thu hồi xong thì xóa cache.
☐ Repo công khai không chứa dữ liệu khách, ảnh thiết kế thật, file SketchUp / D5.
☐ Kiểm thử truy cập trái phép ghi vào TEST_REPORT.md.
