# PROGRESS — HN Architectural Experience

> **Phiên sau bắt đầu ở đây.** Đọc file này → `.claude/skills/hn-architectural-experience/SKILL.md` → `references/requirements.md`. Làm việc trên nhánh `feature/hn-architectural-experience`.

Cập nhật lần cuối: 01/12/2026 (lượt 2).

## Trạng thái giai đoạn

| GĐ | Nội dung | Trạng thái |
|---|---|---|
| 00 | Audit, sao lưu, khóa bản ổn định, môi trường thử, rollback | **Xong.** Chủ hệ thống đã xuất sao lưu dữ liệu app (`sao-luu-xay-dung-2026-12-01.json`, 6,5 MB, lưu trên máy anh, ổ D). Còn chờ: tạo Supabase staging (khi tới GĐ 03), (tùy chọn) tag GitHub |
| 01 | Cinematic Proof of Concept | **Xong bản kỹ thuật với dữ liệu minh họa** — chờ chủ hệ thống xem trên điện thoại thật và duyệt chất lượng hiệu ứng |
| 02 | Design Manager trong thẻ dự án | Chưa làm (chờ duyệt 01) |
| 03 | Bảo mật & xuất bản link | Chưa làm (cần Supabase staging) |
| 04 | Client Portal (nâng cấp xem.html) | Chưa làm |
| 05 | Góp ý & duyệt | Chưa làm |
| 06 | Higgsfield | Chưa làm — **không gọi khi chưa duyệt chi phí** |
| 07 | SketchUp / D5 | Chưa làm (cần file .skp, D5 của dự án) |
| 08 | Design & Construction | Chưa làm |

## Đã làm (01/12/2026)
- Khóa bản ổn định: nhánh `backup/stable-2026-12-01` = `44ea19c` (main). Tag không đẩy được từ phiên → hướng dẫn tạo trên GitHub (BACKUP.md).
- Nhánh `feature/hn-architectural-experience`.
- Audit (AUDIT.md), kế hoạch sao lưu (BACKUP.md), môi trường (DEVELOPMENT.md), migration (MIGRATION.md), triển khai (DEPLOYMENT.md), rollback (ROLLBACK.md).
- Kiểm thử khứ hồi sao lưu → khôi phục trên bản stable và bản feature: khớp 100%.
- Claude Skill `hn-architectural-experience` (requirements hợp nhất, 8 tài liệu tham chiếu, 6 template, script dựng / sinh manifest / QC, 2 bài kiểm thử).
- **Cinematic Tour Engine** `xaydung/tour/`:
  - tour-graph: BFS, cạnh 2 chiều;
  - tour-player: state machine 7 trạng thái, bộ đệm video, giữ khung cuối, fallback, bỏ qua, khóa điều hướng, giảm chuyển động;
  - hotspot chuẩn hóa, ghim mép khi điện thoại dọc;
  - tham quan tự động, menu tầng / phòng, ngày / đêm, xem toàn khung.
- Tài nguyên minh họa: nhà phố 5 × 16 m dựng three.js. 8 scene (2 ngoại thất + 1 đêm, khách, bếp, thang, sảnh lầu, ngủ), 8 transition × 2 chiều, MP4 + WebM. QC 16/16 đạt sau khi sửa lỗi camera xuyên trần.
- Kiểm thử trình phát t32: 29/29 đạt (không khung đen, nhiều chặng, chiều ngược, fallback, xoay màn hình…). Có video quay màn hình máy tính + điện thoại.
- Trang xem trước riêng tư (staging, không kết nối database): https://claude.ai/artifact/6NRkVjF7rBTrLd6EX29sWh

## Phản hồi chủ hệ thống (01/12, lượt 2)
- "Chưa thấy hiệu ứng chuyển cảnh, cơ bản nội dung đã ổn" → nguyên nhân: iPhone (Safari) không tải trước video, trình phát chờ `canplay` 12 s rồi rơi về ảnh mờ dần. Đã sửa (tải trọn đoạn vào bộ nhớ, phát ngay, nút "Chạm để xem" khi bị chặn tự phát), thêm kiểm thử giả lập iPhone `quality-check/ios-playback.test.js`. Chờ anh xem lại.
- Đã sao lưu.
- 3 công trình trong app không do công ty thiết kế → **anh sẽ tạo 1 công trình mẫu đã thiết kế** để dựng tour thật (thay cho Nhà anh Bắc – Chị Tuyền).
- Yêu cầu mới: **danh sách công trình mẫu** công ty đã thiết kế để khách tham khảo.

## Công trình mẫu (làm 01/12, lượt 2) — cờ `enablePortfolio`, mặc định TẮT
- App: Cài đặt → Tính năng thử nghiệm → bật "Công trình mẫu" → thẻ **🏠 Công trình mẫu → Quản lý**:
  - chọn dự án có sẵn hoặc tạo công trình mới (xếp vào Lưu trữ);
  - nhập tên hiển thị, phong cách, quy mô, đất, diện tích sàn, khu vực, năm, mô tả, link tham quan 3D;
  - chọn ảnh (ảnh phối cảnh lưu 2048 px, chất lượng cao hơn ảnh nhật ký), ★ đặt ảnh bìa, sắp thứ tự ↑↓;
  - Tạo / Cập nhật / Thu hồi link.
- Trang khách `xaydung/mau.html` (+`mau.js`): danh sách, lọc phong cách, chi tiết ảnh lớn vuốt ngang, thông số, nút Tham quan 3D, hotline; link thẳng tới 1 công trình (`&i=`). `noindex`.
- Link tiến độ của chủ nhà (`xem.html`) có nút "Xem các công trình mẫu" khi cờ bật và đã tạo link.
- Dữ liệu link là bản chụp ĐÃ LỌC trong kho `share` (cùng cơ chế link tiến độ hiện có): **không** tên / SĐT chủ nhà, địa chỉ, ngân sách, chi phí, mã dự án (kiểm thử t34 quét tự động). Thu hồi → xóa tệp, lần tạo sau dùng mã mới.
- Không cần SQL / migration. Điểm tích hợp: `app.js` (2 dòng chèn thẻ), `index.html` (2 script), `share.js` (1 trường `mau` khi cờ bật), `xem.js` / `xem.html` (1 thẻ), `sw.js`.
- Kiểm thử t34: 23/23. Xem trước giao diện khách (ảnh minh họa): https://claude.ai/artifact/RyH9Y6RJQmVaApB5rxWYGN
- Chủ hệ thống sẽ tạo 1 công trình mẫu đã thiết kế → dùng để dựng tour thật.

## Công trình mẫu thật (01/12, lượt 3)
- Chủ hệ thống gửi: hồ sơ kiến trúc PDF 33 tờ (nhà 1 tầng 22 × 14 m, biệt thự vườn, mái ngói, sảnh vòm, hiên sau ba vòm) + thư mục Google Drive: 17 ảnh render **ngoại thất** + 1 video Reels 9:16. File SketchUp 260 MB chưa gửi được.
- **Không lưu hồ sơ / ảnh thật vào repo công khai.** Kịch bản camera D5 (12 điểm nhìn, 12 đoạn chuyển cảnh, tọa độ theo hệ trục bản vẽ) giao trực tiếp cho chủ hệ thống, không commit.
- Chặn: ảnh Drive ở chế độ riêng tư + mạng phiên làm việc không tới drive.google.com → chờ anh đính kèm ảnh vào hội thoại.
- Thiếu: ảnh nội thất, clip camera D5, ảnh đêm.

## Thử AI video (Google Flow, gói Gemini Plus của chủ hệ thống, 02/12)
- Lần 1 (Veo 3.1 Lite, nhầm chế độ "Thành phần"): video không bám ảnh, AI vẽ căn nhà khác (SSIM khung đầu 0,14 / cuối 0,03) → loại.
- Lần 2 (Veo 3.1 Fast, chế độ "Khung hình", đoạn đường lộ → cổng, 8 s, 1080p): khung đầu khớp 0,984 ✅; chuyển động máy quay mượt, đúng hướng; khung cuối 0,84 ❌ (lệch vị trí so với ảnh cận cổng); **giây 4,6–5,2 hòa trộn hai cảnh (giàn hoa, nhà, cây hiện chồng mờ)** do hai ảnh render vốn không khớp nhau ❌; logo "Veo" hiện ở góc phải dưới ❌. Kết luận: chưa đạt nghiệm thu kiến trúc.
- Theo ý chủ hệ thống: cắt lấy 4,4 s đầu (trước chỗ biến hình), làm chậm dần 1 s cuối → đoạn 5,4 s; khung cuối làm điểm nhìn trung gian mới "Trước cổng" (16:9) nên chuyển cảnh liền mạch. Đã gắn vào tour xem trước (V01, 2 chiều), kiểm thử máy tính + iPhone đạt. Còn logo Veo → chưa dùng cho khách.
- Hướng: D5 cho các đoạn chính; nếu dùng AI chỉ cho cặp ảnh render cùng góc / cùng chi tiết (ảnh đầu – cuối dựng từ một mô hình).

## Triển khai thực tế (02/12)
- PR #30 đã merge. Chủ hệ thống bật cờ, nhập 2 công trình mẫu: Biệt thự vườn Địa Trung Hải (17 ảnh) và Nhà phố tân cổ điển 3,2 m (13 ảnh: phối cảnh + 3 ảnh thực tế + nội thất). Link khách hoạt động, đã kiểm tra trên iPhone giả lập.
- Đợt 2 (theo yêu cầu): loại công trình Thiết kế / Thi công / Thiết kế & thi công + đánh dấu ảnh thực tế. Kiểm thử t35 21/21.
- Sau khi merge đợt 2: chủ hệ thống mở từng công trình → chọn loại, bấm 📷 trên ảnh thực tế → Lưu → Cập nhật link.

## Chờ chủ hệ thống
1. Xem bản trình diễn trên iPhone / Android / mở từ Zalo. Đánh giá cảm giác chuyển cảnh (tốc độ, độ mượt, góc máy) so với video tham khảo.
2. Sao lưu dữ liệu thật (BACKUP.md bước 1–5) rồi báo "đã sao lưu".
3. Tạo Supabase project staging (DEVELOPMENT.md) khi tới giai đoạn 03.
4. Cung cấp hồ sơ Nhà anh Bắc – Chị Tuyền: file SketchUp, bản vẽ mặt bằng, render D5 (gửi riêng, không đưa lên GitHub công khai).
5. Quyết định nguồn video cho nhà thật: camera animation từ D5 / SketchUp (0 đồng, chính xác) hay AI video (Higgsfield, tốn credit).

## Việc tiếp theo (khi được duyệt)
- GĐ 01b: dựng tour thật cho Nhà anh Bắc – Chị Tuyền từ SketchUp / D5 theo `references/townhouse-workflow.md`.
- GĐ 02: cờ tính năng `hnax-flags.js` (mặc định tắt) + nút "Thiết kế & Trình diễn" trên thẻ dự án (chỉ khi cờ bật) + kind `tours` (metadata) + bucket riêng tư `design`.

## Lỗi / hạn chế còn tồn tại
- Mô hình minh họa đơn giản (khối hộp, ánh sáng cơ bản, vài mảng tối ở mép sàn / lan can cầu thang): chỉ để thử bộ máy, **không** đại diện chất lượng hình ảnh cuối cùng (sẽ dùng D5).
- Video 1280×720, 30 fps; chưa có bản 1080p / mobile riêng.
- Chưa kiểm thử trên thiết bị thật (Safari iPhone, Zalo). Chromium kiểm thử phát MP4 H.264 và WebM.
- Trang xem trước Artifact: nếu trình duyệt chặn video, bộ máy tự chuyển ảnh mờ dần (FALLBACK).
- Chưa có cờ tính năng trong app (module chưa tích hợp nên không ảnh hưởng production).

## Chi phí / credit đã dùng
0 đồng. Không gọi dịch vụ AI trả phí nào.

## Công trình mẫu → tính năng chính (02/12/2026)
- Bỏ cờ `enablePortfolio`: luôn bật cho chủ thầu; đội thợ / giám sát / kế toán không thấy; "Tắt khẩn cấp" không còn tắt công trình mẫu. Nút **🏠 Công trình mẫu** ở trang Dự án + thẻ trong Cài đặt.
- Đợt 2 (loại công trình + ảnh thực tế) đã lên app (PR #31).
- Cinematic Tour tạm dừng theo quyết định chủ hệ thống (chờ video).

## Lộ trình các tính năng "sắp có" (thứ tự đề xuất)
| # | Tính năng | Làm gì | Phụ thuộc / cần chủ hệ thống |
|---|---|---|---|
| 1 ✅ | **Thiết kế & Trình diễn** (Design Manager) | Tab "Thiết kế" trong từng dự án: phương án A/B/C, mặt bằng, phối cảnh, hồ sơ kỹ thuật; phiên bản; đánh dấu phương án chốt; nguồn ảnh cho công trình mẫu và cổng khách | Không cần SQL mới (loại bản ghi mới, chỉ chủ thầu). Nền cho 2–5 |
| 2 | **Cổng khách hàng mới** | Link khách có PIN + hạn dùng + chọn nội dung (tiến độ / thiết kế / tour / thanh toán), thu hồi từng link | Bảo mật thật cần máy chủ: 1 Supabase Edge Function kiểm PIN, cấp link tạm (signed URL) từ kho riêng tư |
| 3 | **Góp ý & duyệt thiết kế** | Khách ghim góp ý lên phối cảnh / mặt bằng theo phòng, xác nhận phương án (lưu thời điểm, tên) | Cần 2 |
| 4 | **Tham quan điện ảnh** | Bộ máy đã có; gắn tour vào dự án / công trình mẫu / cổng khách; video ở kho riêng tư | Cần video D5 / Flow không logo theo gói 7 cặp ảnh |
| 5 | **Kết nối SketchUp / D5** | Plugin Ruby SketchUp xuất cảnh (camera) + ảnh + điểm nhìn → nhập vào Thiết kế; kịch bản camera D5 | Cài plugin trên máy có SketchUp |
| 6 | **Tạo video bằng AI** | Gọi API video AI từ máy chủ (khóa không nằm trong app), hạn mức + duyệt chi phí trước mỗi lần | Tài khoản trả phí + duyệt ngân sách |

## Thiết kế & Trình diễn — đã làm (02/12/2026, cờ `enableDesignManager`, tắt mặc định)
- `xaydung/design.js`. Thẻ dự án → **🎨 Thiết kế**: phương án A/B/C…, giai đoạn (ý tưởng / cơ sở / kỹ thuật), ảnh phối cảnh / mặt bằng / mặt đứng / mặt cắt / nội thất (tiêu đề, phòng), tệp PDF / DWG / SKP, ảnh đại diện, sắp xếp.
- Phiên bản: "Tạo phiên bản mới" giữ bản cũ để xem lại (chỉ xem). Chốt phương án: chỉ một phương án "Đã chốt" mỗi dự án. Đánh dấu đã gửi khách / không chọn.
- **Trình diễn** toàn màn hình: vuốt, phím ← →, nút toàn màn hình; Esc chỉ thoát trình diễn.
- "Gửi ảnh sang Công trình mẫu": sao chép ảnh (không dùng chung, xóa bên này không mất bên kia).
- Dữ liệu: loại bản ghi mới `design` (chỉ chủ thầu; đội thợ / giám sát không đọc được ở máy chủ; kế toán không thấy). Ảnh / tệp đồng bộ như nhật ký / hồ sơ. Không cần SQL.
- Sửa kèm: file sao lưu nay gồm ảnh của thiết kế, đề nghị giám sát (trước đây thiếu) và ảnh công trình mẫu.
- Kiểm thử `design.test.js` 17/17 + hồi quy đạt.
- Tiếp theo: **Cổng khách hàng mới** (PIN + hạn dùng + chọn nội dung, gồm phương án thiết kế) — cần 1 Supabase Edge Function.
- **Gửi khách xem phương án** (02/12): phương án "Đã gửi khách" / "Đã chốt" hiện trong **link chủ nhà** (ảnh, loại, phòng, ghi chú; không giá, không tệp bản vẽ, không phương án đang làm). Nút **🔗 Link cho khách** trong màn Thiết kế tạo / cập nhật link và sao chép sẵn. Công trình chưa thi công: trang khách ẩn phần tiến độ. Bảo mật như link chủ nhà hiện tại (mã khó đoán, không PIN) — PIN + hạn dùng ở Cổng khách hàng mới. `design-share.test.js` 9/9.
- **Thiết kế trong Tiến độ** (02/12): mẫu **tiến độ thiết kế** 7 bước (Thiết kế ý tưởng → Thiết kế cơ sở → Hồ sơ kỹ thuật) lập / theo dõi như tiến độ thi công; tab **🖌 Thiết kế** trong màn Tiến độ; **báo cáo tuần** (bản in + tin Zalo) có mục "Phương án thiết kế" (đã gửi khách / đã chốt, đánh dấu cập nhật trong tuần). Khách mở link thấy cả tiến độ thiết kế lẫn phương án. `design-progress.test.js` 7/7.
- **Thiết kế đã chốt cho đội thi công** (02/12): mục **📐 Thiết kế đã chốt** (chỉ xem: ảnh theo loại, tệp bản vẽ, trình diễn) ở thẻ công trình đang thi công, đầu màn Tiến độ, thẻ công trình của giám sát / cai thợ. Đội thi công chỉ nhận **phương án đang chốt** qua bản xem `crew_design_v` (`supabase/design-view.sql`, chủ hệ thống chạy 1 lần); phương án khác / bản cũ / bỏ chốt → tự gỡ khỏi máy. Tệp bản vẽ f/ của phương án đã chốt: đội thi công được tải xem. Chưa chạy SQL: như cũ. `design-chosen-crew.test.js` 11/11.
- **Tiến độ thiết kế theo báo giá + quy trình 7 bước** (02/12): lập tiến độ từ **báo giá / hợp đồng thiết kế** → 3 giai đoạn (Mặt bằng → Phối cảnh 3D → Hồ sơ thiết kế), số ngày lấy mức cao của khoảng trong báo giá; mốc "Bên A duyệt phối cảnh 3D" / "Bàn giao hồ sơ" gắn đợt thu 40% / 30% (hợp đồng thiết kế dùng làm lịch thanh toán khi chưa có hợp đồng thi công). Mẫu tiến độ thiết kế chung theo báo giá mặc định. **Quy trình thi công 7 bước** (theo ấn phẩm công ty) trên link chủ nhà — đánh dấu bước hiện tại theo tiến độ, bước 7 kèm hạn bảo hành 12 tháng — và trên trang Công trình mẫu. `design-quote-steps.test.js` 12/12.
- **Mốc tiến độ thiết kế ↔ ảnh / hồ sơ** (02/12): mốc thiết kế tự hiện tài liệu từ 🎨 Thiết kế (mặt bằng → ảnh mặt bằng; phối cảnh / duyệt 3D → ảnh 3D; hồ sơ / bàn giao → tệp PDF, DWG); xong mốc "duyệt 3D" / "bàn giao hồ sơ" ghi lại đúng phương án + phiên bản (`t.dsRef`); mốc thiết kế đã có tài liệu không bắt buộc chụp ảnh khi đánh dấu xong. Mốc nào cũng đính kèm được **tệp** (`t.files`, chủ thầu; đồng bộ + sao lưu như hồ sơ). Báo cáo tuần / link khách: mốc xong kèm ảnh thiết kế — **chỉ phương án đã gửi khách / đã chốt**, không gửi tệp. `design-milestones.test.js` 9/9.
- **2 quy trình cho khách** (03/12, theo chủ hệ thống: quy trình 7 bước là khi khách **đã có bản vẽ**): công trình có báo giá / hợp đồng / tiến độ / phương án thiết kế → **"Quy trình thiết kế & thi công" 11 bước** (Khảo sát & tư vấn → Báo giá & ký HĐ thiết kế 30% → Lên mặt bằng → Phối cảnh 3D 40% → Hồ sơ thiết kế & xin phép 30% → Báo giá thi công (ưu đãi trừ 50% / 30% phí thiết kế) → Ký HĐ thi công → Chuẩn bị → Thô → Hoàn thiện → Bàn giao & bảo hành); bước hiện tại theo hợp đồng / tiến độ thiết kế rồi thi công. Còn lại giữ 7 bước. Trang Công trình mẫu: nút chọn "Đã có bản vẽ" / "Thiết kế & thi công". `design-build-steps.test.js` 8/8.
