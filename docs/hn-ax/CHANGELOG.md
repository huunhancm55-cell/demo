# CHANGELOG — HN Architectural Experience

## [Đợt 2] 02/12/2026 — Công trình mẫu: loại công trình + ảnh thực tế
### Thêm
- `portfolio.js`: chọn **Công ty đã làm**: Thiết kế / Thi công / Thiết kế & thi công (trường `showcase.kind`, bấm lại để bỏ chọn). Nút 📷 trên từng ảnh đánh dấu **ảnh chụp thực tế** (`showcase.real`). Nút thêm ảnh đổi thành "Thêm ảnh".
- `mau.js` / `mau.html`: nhãn loại trên ảnh bìa; hàng lọc **hạng mục** (lọc "Thiết kế" / "Thi công" gồm cả công trình thiết kế & thi công); dòng "Hạng mục" trong thông số; nhãn "Ảnh thực tế / Phối cảnh" trên ảnh lớn + chấm trên ảnh nhỏ (chỉ khi công trình có ảnh thực tế); chân trang theo loại; lời mặc định "… thực hiện"; báo "Không có công trình phù hợp" khi lọc rỗng.
- `sw.js`: CACHE `qlxd-v37`.
### Tương thích
- Công trình đã nhập trước đây (chưa có loại) hiển thị như cũ, không nhãn. Không đổi cấu trúc dữ liệu cũ, không SQL.
### Rollback
- Cấp 1: tắt cờ / tắt khẩn cấp. Cấp 2: revert PR.

## [GĐ 01b] 01/12/2026 (lượt 2) — nhánh `feature/hn-architectural-experience`
### Sửa
- `tour-player.js`: iPhone không thấy chuyển cảnh (Safari bỏ qua preload → chờ 12 s rồi rơi về ảnh mờ dần). Nay tải trọn đoạn video vào bộ nhớ, phát ngay khi tải xong, nút "Chạm để xem chuyển cảnh" khi bị chặn tự phát; mở khóa video ở lần chạm đầu.
### Thêm
- `hnax-flags.js`: cờ tính năng (mặc định tắt) + tắt khẩn cấp, thẻ "Tính năng thử nghiệm" trong Cài đặt (chỉ chủ thầu).
- `portfolio.js`, `mau.html`, `mau.js`: Công trình mẫu cho khách tham khảo (cờ `enablePortfolio`).
- Điểm tích hợp nhỏ: `app.js` (chèn 2 thẻ Cài đặt), `index.html`, `share.js` (trường `mau`), `xem.js` / `xem.html` (nút xem công trình mẫu), `style.css`, `sw.js` (CACHE mới + 2 tệp).
- Kiểm thử: `ios-playback.test.js` (giả lập iPhone), t34 công trình mẫu.
### Rollback
- Cấp 1: tắt cờ / tắt khẩn cấp. Cấp 2: không merge nhánh, hoặc revert commit.

## [GĐ 00 + 01] 01/12/2026 — nhánh `feature/hn-architectural-experience`

### Thêm
- `docs/hn-ax/`: AUDIT, BACKUP, DEVELOPMENT, MIGRATION, TEST_REPORT, DEPLOYMENT, ROLLBACK, CHANGELOG, PROGRESS.
- `.claude/skills/hn-architectural-experience/`: SKILL.md, `references/` (requirements hợp nhất + 8 tài liệu), `templates/` (6 JSON), `scripts/` (render-illustrative-tour, build-manifest, qc-transitions, render.html), `examples/demo-townhouse/graph.js`, `prompts/`, `quality-check/` (phiếu duyệt bằng mắt, 2 bài kiểm thử Playwright).
- `xaydung/tour/`: `tour-graph.js`, `tour-player.js`, `tour.css`, `demo.html`, `demo/` (tour.json + 8 keyframe WebP + thumbnail + 16 video MP4 / WebM — **dữ liệu minh họa**).

### Sửa (điểm tích hợp, không đổi hành vi cũ)
- `xaydung/sw.js`: không chặn / không cache các yêu cầu trong `tour/` (video lớn, Range request). Mọi yêu cầu khác giữ nguyên network-first như cũ.

### Không đổi
- Không sửa `app.js`, `sync.js`, `share.js`, `xem.*`, `progress.js`, SQL, dữ liệu Supabase. Không có migration.

### Rollback
- Bỏ nhánh feature (không merge), hoặc `git revert` commit tương ứng. Production (`main` = `44ea19c`) chưa bị ảnh hưởng.
