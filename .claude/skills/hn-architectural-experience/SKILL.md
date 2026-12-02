---
name: hn-architectural-experience
description: Phát triển và vận hành HN ARCHITECTURAL EXPERIENCE cho Hữu Nhân. Tích hợp showroom kiến trúc trực tuyến cho từng dự án vào app quản lý công trình (xaydung/), gồm Cinematic Tour (video camera chuyển cảnh liền mạch, hotspot, tham quan tự động), Design Manager, link khách hàng bảo mật, góp ý / duyệt phương án, tự động hóa SketchUp / D5 / AI video. Dùng khi người dùng nhắc trình diễn kiến trúc, virtual tour, showroom, cinematic, camera graph, keyframe, Higgsfield, link khách xem thiết kế, HN-AX, "làm tiếp giai đoạn …" của dự án này, hoặc đưa hồ sơ một nhà phố để dựng tour. Bắt buộc tuân thủ SAFE DEVELOPMENT & ROLLBACK PROTOCOL.
---

# HN ARCHITECTURAL EXPERIENCE

Mục tiêu: mỗi công trình trong app Hữu Nhân có một showroom kiến trúc trực tuyến. Khách mở **một link** (Zalo, không cài app, không đăng nhập hệ thống nội bộ) để:
- tham quan ngôi nhà bằng chuyển cảnh điện ảnh;
- xem phương án, mặt bằng và vật liệu;
- góp ý, xác nhận phương án;
- theo dõi thi công tới bàn giao.

Luồng tổng thể: THIẾT KẾ → TRÌNH DIỄN → DUYỆT → BÁO GIÁ → THI CÔNG → NGHIỆM THU → BÀN GIAO.

## Bắt đầu mỗi phiên — đọc theo thứ tự
1. `docs/hn-ax/PROGRESS.md`: đang ở giai đoạn nào, việc tiếp theo, việc chờ chủ hệ thống.
2. `references/requirements.md`: toàn bộ yêu cầu gốc (đã hợp nhất 2 prompt + phụ lục an toàn).
3. Tài liệu giai đoạn đang làm trong `references/`. Kiểm tra `git status`, đang ở nhánh `feature/hn-architectural-experience`.

## Nguyên tắc tối cao (ưu tiên hơn mọi yêu cầu tính năng)
- Bảo toàn dữ liệu và hoạt động hiện tại của Hữu Nhân quan trọng hơn hoàn thành tính năng mới.
- **Không** sửa production (`main`), **không** ghi database / Storage thật, **không** tốn credit AI, **không** triển khai, **không** công bố hồ sơ thật cho khách khi chủ hệ thống chưa phê duyệt bằng lời trong hội thoại.
- Chỉ làm trên `feature/hn-architectural-experience`. Không force push, không merge vào `main`.
- Chỉ THÊM (kind / bảng / bucket / function mới). Không DROP, không đổi tên, không sửa hành vi chức năng cũ (MIGRATION.md).
- Mọi module mới sau cờ tính năng, mặc định tắt. Có công tắc khẩn cấp (DEVELOPMENT.md).
- Repo **công khai**: không commit dữ liệu khách, CCCD, địa chỉ, khóa bí mật, file thiết kế thật.
- Không giả lập thành công. Kiểm thử tự động không thay cho duyệt bằng mắt. Không tuyên bố "giống video mẫu" khi chưa so sánh thực tế.
- Chỉ hỏi chủ hệ thống khi: thiếu quyền, thiếu dữ liệu không thay thế được, cần chi phí, có rủi ro mất dữ liệu, cần triển khai production, cần công bố hồ sơ thật.

## Thứ tự ưu tiên sản phẩm
1. Chất lượng hiệu ứng trình diễn.
2. Độ chính xác kiến trúc.
3. Chuyển cảnh liền mạch.
4. Tích hợp app.
5. Link khách.
6. Bảo mật.
7. Phương án và phiên bản.
8. Góp ý / duyệt.
9. Tự động hóa AI.
10. Tối ưu chi phí.

Bảo mật là điều kiện bắt buộc **trước khi** công bố bất kỳ hồ sơ thật nào.

## Giai đoạn (cập nhật trạng thái trong PROGRESS.md)
00 Audit + sao lưu + khóa bản ổn định + môi trường thử → 01 Cinematic Proof of Concept → 02 Design Manager → 03 Bảo mật & xuất bản → 04 Client Portal (nâng cấp xem.html) → 05 Góp ý & duyệt → 06 Higgsfield → 07 SketchUp/D5 → 08 Design & Construction Experience.
Không triển khai nhiều module cùng lúc khi bộ máy Cinematic Tour chưa được kiểm chứng.

## Bản đồ mã
- App quản lý: `xaydung/`. JS thuần, state `S`, IndexedDB `qlxd`, đồng bộ `records` (sync.js, `KINDS`), link chủ nhà `share.js` + `xem.html`.
- Bộ máy trình diễn: `xaydung/tour/` (`tour-graph.js`, `tour-player.js`, `tour.css`, `demo.html`, `demo/`). Độc lập, không phụ thuộc app.js.
- Tài liệu quản lý: `docs/hn-ax/` (AUDIT, BACKUP, DEVELOPMENT, MIGRATION, TEST_REPORT, DEPLOYMENT, ROLLBACK, CHANGELOG, PROGRESS).

## Quy trình dựng tour cho một nhà (khi có hồ sơ)
Chi tiết: `references/townhouse-workflow.md`.
1. Đọc hồ sơ (SketchUp / D5 / PDF / ảnh); không suy diễn kích thước chưa xác nhận.
2. Lập Architectural DNA (`templates/project.json` → `dna`).
3. Lập Camera Graph theo giao thông thật (`references/camera-graph.md`, `templates/camera_graph.json`).
4. Danh sách Master Keyframe → nguồn ưu tiên: render SketchUp / D5 → AI nâng cấp render → AI từ tham chiếu có kiểm soát hình học → ảnh từ văn bản chỉ để minh họa.
5. Đoạn chuyển tiếp: camera animation từ mô hình 3D (chính xác nhất) → AI video start / end frame (`references/higgsfield-workflow.md`, chỉ khi được duyệt chi phí) → ảnh tĩnh dự phòng.
6. Kiểm tra: `node scripts/qc-transitions.js <thư mục tour>`, rồi **xem bằng mắt** từng đoạn (`references/quality-control.md`).
7. Sinh `tour.json` (`scripts/build-manifest.js`), xem trước bằng `xaydung/tour/demo.html?base=…`.
8. Chỉ xuất bản sau duyệt + bảo mật đạt (`references/client-publishing.md`, `references/security-checklist.md`).

## Script có sẵn
- `scripts/render-illustrative-tour.js` + `scripts/render.html` + `examples/demo-townhouse/graph.js`: dựng keyframe + video MP4 / WebM (2 chiều) từ mô hình 3D minh họa bằng three.js headless + ffmpeg. Tốn 0 đồng, khoảng 15 phút cho 8 đoạn.
- `scripts/build-manifest.js`: chiếu hotspot 3D ra tọa độ ảnh, sinh `tour.json`.
- `scripts/qc-transitions.js`: kiểm tra SSIM khung đầu / cuối, khung đen, nhảy hình, mã hóa, faststart.
