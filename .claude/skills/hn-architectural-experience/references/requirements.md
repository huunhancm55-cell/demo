# Yêu cầu gốc — HN ARCHITECTURAL EXPERIENCE v1.0 (đã hợp nhất)

Tài liệu này hợp nhất prompt **HN ARCHITECTURAL EXPERIENCE v1.0** và phụ lục **HN SAFE DEVELOPMENT & ROLLBACK PROTOCOL** do chủ hệ thống giao ngày 01/12/2026. Khi có xung đột, **phụ lục an toàn được ưu tiên**.

Chỉ đạo kèm theo của chủ hệ thống:
- Được chủ động lập trình, kiểm thử, sửa lỗi trên môi trường thử nghiệm.
- Không sửa production, không ghi database thật, không phát sinh chi phí AI, không triển khai chính thức khi chưa được phê duyệt.

---

## A. Định hướng sản phẩm

**Vai trò AI:** kiến trúc sư nhà phố Việt Nam, kỹ sư full-stack, UI/UX, chuyên gia SketchUp / D5 Render, diễn họa, đạo diễn phim kiến trúc, tạo ảnh / video AI, Supabase / PWA / bảo mật, xây Claude Skill / MCP.
Tích hợp **vào app quản lý hiện có** của Công ty TNHH MTV Xây dựng Thương mại Hữu Nhân. Không xây app độc lập mới.

**Hệ thống hiện tại:**
- Repo `huunhancm55-cell/demo`; app https://huunhancm55-cell.github.io/demo/xaydung/.
- Công nghệ: HTML / CSS / JS thuần, GitHub Pages, PWA, IndexedDB, Supabase (DB / Storage / Auth), đồng bộ nhiều thiết bị.
- Các module: dự án, báo giá, nhật ký, chi phí, hồ sơ, tiến độ, vật liệu, link tiến độ cho chủ nhà.
- Phải đọc cấu trúc thực tế trước khi lập trình. Không đổi framework, không viết lại, không làm mất dữ liệu.

**Tham chiếu:** Omnya Lab (burj-al-waha) và video Claude + Higgsfield. Nghiên cứu các yếu tố sau, chỉ học nguyên lý, **không** sao chép mã / thương hiệu / hình ảnh:
- camera điện ảnh, bay từ xa tới công trình, đi từ ngoại thất vào nội thất, chuyển tiếp liền mạch;
- chọn tầng / phòng, hotspot, giao diện toàn màn hình, thông tin trên phối cảnh;
- trình diễn tự động, điều hướng tùy chọn, trải nghiệm điện thoại.

**Đối tượng:** nhà phố liền kề, hai mặt tiền, nhà hẻm, 1–5 tầng, biệt thự dân dụng, cải tạo, nội ngoại thất. Không ưu tiên chung cư, cao ốc, dự án bất động sản lớn.

**Mục tiêu cuối:** mỗi dự án là một showroom trực tuyến. Khách nhận link qua Zalo, không cài app, không đăng nhập hệ thống nội bộ, và có thể:
- khám phá ngoại thất, tham quan từng tầng, đi giữa các phòng bằng video điện ảnh;
- xem mặt bằng, phương án; so sánh phương án; xem ngày / đêm; xem vật liệu;
- góp ý, xác nhận phương án;
- theo dõi tiến độ, xem ảnh thi công, theo dõi từ thiết kế đến bàn giao.

## B. Nguyên tắc phát triển

**Tận dụng hệ thống sẵn có:**
- kiến trúc app, dữ liệu dự án, Supabase;
- hồ sơ, sổ vật liệu, nhật ký / tiến độ;
- chia sẻ khách, xác thực / phân quyền;
- PWA.

Không tạo dữ liệu trùng. Ưu tiên module mới độc lập, hạn chế sửa module đang ổn định.

**Thứ tự ưu tiên:**
1. Chất lượng hiệu ứng.
2. Độ chính xác kiến trúc.
3. Chuyển cảnh liền mạch.
4. Tích hợp app.
5. Link riêng cho khách.
6. Bảo mật.
7. Phương án / phiên bản.
8. Góp ý / duyệt.
9. Tự động hóa AI.
10. Tối ưu dung lượng, chi phí.

Bảo mật bắt buộc trước khi công bố hồ sơ thật. Không làm giao diện quản trị phức tạp khi hiệu ứng chính chưa được kiểm chứng.

## C. Audit (trước khi sửa code)

**Nội dung cần nghiên cứu:**
- cấu trúc repo, luồng dự án, state, `save()`, IndexedDB;
- schema Supabase, `Sync.KINDS`, đồng bộ, backup / restore;
- phân quyền, RLS, Storage policies;
- tạo / cập nhật / thu hồi link khách;
- Service Worker, cache PWA, hồ sơ / ảnh, hosting.

**Báo cáo gồm:**
- chức năng tái sử dụng / cần nâng cấp / module bổ sung;
- rủi ro bảo mật / mất dữ liệu / ảnh hưởng chức năng cũ;
- phương án migration, rollback.

Tạo nhánh riêng. Không triển khai production khi chưa kiểm thử.

## D. Tích hợp vào app quản lý

**Thẻ dự án:** thêm chức năng **THIẾT KẾ & TRÌNH DIỄN**.
- Đặt cạnh Báo giá / Nhật ký / Chi phí / Hồ sơ / Tiến độ / Lưu trữ. Không thêm tab chính nếu không cần.
- Giữ phong cách: dark mode, màu Hữu Nhân, font, card, button, khoảng cách, mobile-first.
- Thao tác nhanh: xem trình diễn, quản lý thiết kế, tạo link khách, sao chép link, cập nhật nội dung đã chia sẻ.

**Design Manager:**
- **A. Tổng quan:** ảnh bìa, trạng thái thiết kế, phương án đang triển khai, phiên bản hiện tại, số ảnh, số video, trạng thái xuất bản, link khách.
- **B. Phương án:** PA01 / PA02 / PA03…, mỗi phương án có tên, mô tả, ảnh đại diện, vật liệu, phối cảnh, phiên bản, trạng thái duyệt.
- **C. Mặt bằng theo tầng:** trệt, lầu, tum, sân thượng, khác. Đính kèm PDF, ảnh, mặt bằng 3D.
- **D. Ngoại thất:** chính diện, nghiêng trái, nghiêng phải, trên cao, ngày, đêm, chi tiết mặt tiền.
- **E. Nội thất theo không gian:** khách, ăn, bếp, cầu thang, ngủ, vệ sinh, thờ, giếng trời, ban công, sân thượng. **Chỉ tạo không gian có thật trong hồ sơ.**
- **F. Video / Camera:** camera, scene, keyframe, hotspot, transition, Camera Graph, video tổng hợp.
- **G. Vật liệu:** liên kết sổ vật liệu hiện có, không tạo hệ thống trùng.
- **H. Góp ý / duyệt:** theo công trình, phương án, phiên bản, tầng, phòng, scene, vị trí trên ảnh.
- **I. Xuất bản:** xem trước, chọn nội dung, tạo link, cập nhật phiên bản, gia hạn, thu hồi.

## E. Quy trình tạo nội dung

**01 — Nhập dữ liệu:**
- Nguồn: AutoCAD, SketchUp, PDF, D5, ảnh phối cảnh, video, ảnh tham khảo, hồ sơ vật liệu, ảnh thi công.
- Ưu tiên liên kết tài nguyên có trong hồ sơ dự án, không sao chép trùng.
- Định dạng không đọc được thì dùng công cụ xuất phù hợp. Không giả định AI đọc chính xác DWG / SKP khi chưa có công cụ.

**02 — Phân tích kiến trúc:**
- Nội dung: kích thước đất / xây dựng, mặt tiền, chiều sâu, số tầng, cao độ, hệ trục, cột / dầm / sàn / tường / cửa, cầu thang, giếng trời, công năng, giao thông, hướng sáng, vật liệu, nội thất, bối cảnh.
- Nguồn hình học chuẩn: SketchUp + bản vẽ đã duyệt. Không sửa kiến trúc để ảnh đẹp hơn.

**03 — Architectural DNA (cho từng phương án):** hình khối, kích thước, tỷ lệ, hệ cửa, lan can, màu sơn, vật liệu, chi tiết mặt tiền / trần, nội thất, ánh sáng, cảnh quan, bối cảnh, thời điểm, color grading. Mọi ảnh / video cùng phương án dùng chung DNA, lưu thành cấu hình tái sử dụng.

**04 — Camera Graph:**
- ID mẫu: EXT_01 toàn cảnh, EXT_02 chính diện, EXT_03 góc nghiêng, EXT_04 cửa chính, GF_01 khách, GF_02 thang trệt, GF_03 ăn, GF_04 bếp, F1_01 sảnh lầu, F1_02 ngủ chính, F1_03 ngủ phụ, F1_04 ban công, RF_01 thờ, RF_02 sân thượng. Đây là mẫu, chỉnh theo công năng thật.
- Mỗi camera có: ID, Project / Variant / Revision / Floor / Room ID, XYZ, hướng nhìn, cao độ, tiêu cự / FOV, keyframe, hotspot, danh sách camera liên kết.
- Đường đi theo giao thông thật, không xuyên tường / cột / dầm / sàn / cửa đóng. Thiếu kết nối hợp lý thì thêm camera trung gian.

**05 — Master Keyframe:**
- Nguồn ưu tiên: (1) render SketchUp + D5, (2) AI nâng cấp render, (3) AI từ tham chiếu có kiểm soát hình học, (4) ảnh từ văn bản chỉ cho minh họa.
- Yêu cầu: photorealistic, vật liệu hợp lý vật lý, GI thực, tỷ lệ chính xác, hình học / nội thất / ánh sáng nhất quán, color grading điện ảnh, không méo, không tự sửa kiến trúc, không chữ / watermark.
- Kiểm tra hết trước khi làm video. Ảnh sai thì sửa hoặc bỏ.

## F. Cinematic Seamless Transition Engine (trọng tâm)

Không phải gallery. **Không** dùng zoom / trượt / fade đơn giản thay cho camera chuyển động thật trong bản nghiệm thu. Khách phải có cảm giác đang di chuyển trong nhà.
Phân biệt Cinematic Virtual Tour (video giữa các điểm định trước) với Real-time 3D. **Bản đầu ưu tiên Cinematic Virtual Tour**, chưa làm WebGL phức tạp.

**Hiệu ứng cần có:**
- A. Exterior Approach: bay từ xa tới.
- B. Exterior Orbit: chỉ phần quan sát được, không bịa mặt đứng.
- C. Entrance: từ đường qua cửa chính vào phòng khách.
- D. Interior Walkthrough: cao độ mắt người.
- E. Staircase: lên tầng, dừng ở sảnh trên, hình học thang chính xác.
- F. Room Entry.
- G. Balcony.
- H. Rooftop.
- I. Day-to-Night: giữ góc và hình học.
- J. Floorplan-to-Room.
- K. Design Variant: không biến dạng mất kiểm soát.

**Higgsfield:**
- Nghiên cứu MCP / API chính thức. Kiểm tra tài khoản, quyền, model, credit, start / end frame, độ phân giải, thời lượng, điều khiển camera. Không giả định mọi model giống nhau.
- Thiết kế **Video Provider Adapter** để thay được nhà cung cấp.
- Nguồn video ưu tiên: (1) camera animation từ mô hình 3D, (2) AI start / end frame, (3) AI ảnh tham chiếu + camera prompt, (4) ảnh tĩnh dự phòng.
- Mỗi đoạn 3–6 giây, có thể ngắn hơn khi đường đi phức tạp.

**Master prompt video:** nguyên văn trong `cinematic-prompts.md`. Mỗi video có prompt riêng: camera đầu / cuối, đường đi, hướng, tốc độ, vật cản, vật liệu, ánh sáng, chi tiết cần giữ.

**Kiểm tra video:**
- Hạng mục: khung đầu / cuối so keyframe, hình học, cửa, cầu thang, nội thất, vật liệu, hướng di chuyển, độ sáng, màu, nhảy hình, xuyên tường, biến dạng.
- Dùng FFmpeg / OpenCV hỗ trợ, nhưng **phải duyệt bằng mắt**.
- Video lỗi: tạo lại hoặc thay bằng render 3D. **Không công bố video sai kiến trúc.**

**Trình phát:**
- HTML5 video, CSS, JS; 2 player luân phiên hoặc tương đương đã kiểm thử.
- Cơ chế: preload, double buffering, đồng bộ khung, hàng đợi chuyển cảnh, loading state, khôi phục lỗi, hủy phát, ảnh dự phòng, khóa điều hướng khi chuyển, bỏ qua, reduced motion.
- **Không màn đen** khi bình thường. Mạng chậm thì giữ ảnh hiện tại hoặc báo đang tải, không nhảy màn trống.

**State machine:** IDLE, PRELOADING, READY, PLAYING, COMPLETED, ERROR, FALLBACK.
Quy trình: ảnh scene A → hotspot hợp lệ → khách chọn B → tìm đường trên graph → chuẩn bị video → chỉ phát khi sẵn sàng → chuyển động → giữ khung cuối → keyframe B → hotspot B → tải trước đoạn tiếp. Không có cạnh trực tiếp thì đi qua camera trung gian; không phát đoạn không tồn tại.

**Khung hình:**
- Cùng tỷ lệ, độ phân giải, crop, vị trí, góc, màu, exposure.
- Nguồn đủ lớn cho cả ngang / dọc. Trên điện thoại: không cắt mất chi tiết quan trọng, có tiêu điểm, xem toàn cảnh, xoay ngang, không kéo giãn.
- Hotspot dùng tọa độ chuẩn hóa, bám đúng khi đổi cỡ.

**Hai chiều:** A→B và B→A. Được đảo video, trừ khi có người đi / cửa mở / nước chảy / chuyển động dễ lộ chạy ngược; khi đó tạo video ngược riêng.

**Hotspot:**
- Công dụng: sang phòng, lên tầng, vật liệu, chi tiết, diện tích, phương án, góp ý tại vị trí, ảnh thi công.
- Yêu cầu: nhỏ gọn, tinh tế, không che kiến trúc, tốt trên điện thoại, có hover trên máy tính, vùng chạm đủ lớn, ẩn / hiện hợp lý khi video phát.

## G. Cổng khách hàng

Nâng cấp `share.js` / `xem.html` / `xem.js` thành **HỮU NHÂN CLIENT EXPERIENCE**. Không tạo 2 cổng riêng gây khó quản lý. Giữ tương thích link tiến độ cũ.

Phong cách: cinematic luxury, tối giản, mobile-first, kiến trúc toàn màn hình, nền tối trung tính, màu Hữu Nhân, chuyển động tinh tế, ảnh lớn. Không bê giao diện quản trị sang.

**5 nhóm nội dung:**
- **Tổng quan:** logo, tên công trình, ảnh / video bìa, trạng thái, nút Khám phá ngôi nhà, liên hệ.
- **Thiết kế:** tour, phương án, ngoại / nội thất, mặt bằng, chọn tầng / phòng, ngày / đêm, video giới thiệu.
- **Thi công:** tiến độ được công bố, nhật ký, ảnh thực tế, giai đoạn, nghiệm thu được chia sẻ.
- **Vật liệu:** danh sách công bố, mẫu, trạng thái chọn, thông tin.
- **Góp ý:** theo phòng, đánh dấu ảnh, đề nghị thay đổi, xác nhận phương án, lịch sử.

Ẩn nhóm không có dữ liệu hoặc không được phép.

**Chế độ trình diễn:**
- **Guided Tour:** tự chạy theo tuyến chuẩn bị, VD Ngoại thất → Cửa chính → Khách → Bếp → Thang → Ngủ → Sân thượng, chỉnh theo nhà thật.
- **Interactive:** khách chọn hotspot / phòng / tầng / phương án / góc; graph quyết định tuyến.

Có dừng / tiếp / bỏ qua. Không tự phát âm thanh gây khó chịu.

## H. Link khách hàng

Một dự án có thể có một hoặc nhiều link, VD `xem.html?t=TOKEN` hoặc cấu trúc tương thích hiện tại. Không bắt buộc đổi URL cũ.

**Hình thức truy cập:** có link là xem; có PIN; tài khoản khách (nâng cao).
**Thao tác:** tạo, sao chép, xem trước, chia sẻ Zalo, QR, thời hạn, gia hạn, tạm khóa, thu hồi, tạo lại, chọn phiên bản công bố.

**Chọn nội dung:** bật / tắt từng mục — ngoại thất, nội thất, mặt bằng, video, phương án, vật liệu, tiến độ, nhật ký, nghiệm thu, góp ý, xác nhận. **Mặc định chỉ chia sẻ nội dung đã duyệt.** Không tự công bố bản nháp.

**Bảo mật bắt buộc:**
- Khách **không** truy cập được: chi phí nội bộ, giá vốn, lợi nhuận, ngân sách, giá nhân công, chi phí NCC, công nợ, hồ sơ chưa công bố, công trình khác.
- Bảo vệ từ backend (RLS, Storage policy), không chỉ ẩn bằng CSS / JS.
- Công cụ: private bucket, signed URL ngắn hạn, Edge Function, RPC, snapshot đã lọc, token ngẫu nhiên, rate limit, PIN xác minh phía máy chủ, hết hạn, thu hồi.
- PIN được hash, không trả PIN gốc ra frontend.
- Không đặt secret / service-role trên GitHub Pages. Không đưa toàn bộ database vào trang khách.
- Không dùng public bucket hiện có cho hồ sơ thiết kế khi chưa kiểm tra quyền.
- Chặn công cụ tìm kiếm lập chỉ mục.
- Thu hồi phải chặn truy cập tiếp. Lưu ý: URL đã cấp có thể còn hiệu lực tới khi hết hạn; nội dung đã lưu hoặc chụp màn hình thì không thu hồi được.

## I. Góp ý và duyệt

**Khách có thể:** góp ý theo phương án / phòng, đánh dấu vị trí trên ảnh, yêu cầu đổi màu / vật liệu / bố trí, đính kèm ảnh, xác nhận phương án.
**Mỗi góp ý lưu:** Project / Tour / Variant / Revision / Scene / Room ID, tọa độ, nội dung, tệp, người gửi, thời gian, trạng thái.
**Trạng thái góp ý:** Chưa xử lý → Đang xử lý → Đã cập nhật → Chờ xác nhận → Đã xác nhận.

**Phiên bản:** PA01-R01, PA01-R02…
- Trạng thái: nháp / duyệt nội bộ / xuất bản / khách xác nhận / lưu trữ.
- Khách xác nhận thì lưu đúng phiên bản. Không ghi đè lịch sử. Bản nháp không ảnh hưởng bản khách đang xem.
- Xác nhận trên hệ thống không thay hồ sơ pháp lý có chữ ký.

## J. Database và lưu trữ

**Thực thể logic:** project_tours, tour_variants, tour_revisions, tour_floors, tour_spaces, tour_scenes, tour_assets, tour_transitions, tour_hotspots, tour_share_links, tour_feedback, tour_approvals, tour_generation_jobs. Được gộp / dùng JSON, không tạo quá nhiều bảng. Mọi thứ gắn Project ID.

**Lưu trữ:**
- Không lưu ảnh / video lớn dạng Base64 trong state / records.
- Metadata ở DB, file ở Storage, có thumbnail và bản trình chiếu tối ưu riêng.
- Thư mục: `projects/<project_id>/design/<variant_id>/<revision_id>/{floorplans,keyframes,transitions,thumbnails,materials,manifests}`.
- ID ổn định, không dùng tên / thông tin cá nhân làm khóa công khai.

**Đồng bộ:**
- Chỉ metadata, không tải toàn bộ video khi mở app.
- Hỗ trợ: PC ↔ điện thoại, nháp cục bộ, upload khi có mạng, retry, chống upload trùng, theo dõi trạng thái, xử lý xung đột.
- PWA không cache lâu dữ liệu riêng tư đã bị thu hồi quyền.

## K. SketchUp và D5

**HN VIRTUAL TOUR EXPORTER:**
- Tận dụng HN AI FACADE / SketchUp MCP nếu tương thích.
- Chức năng: đọc scene / camera / tầng / công năng; tạo camera, tuyến tham quan; kiểm tra vật cản; xuất ảnh, mặt bằng, Camera Graph, Asset Manifest; đồng bộ Project / Variant / Revision ID.
- Không phá Group / Component / Tag / kết cấu / bóc khối lượng / mô hình gốc. Chỉnh để diễn họa thì dùng bản sao.

**D5:** nguồn Master Keyframe chất lượng cao. Chưa có API / MCP thì làm như sau:
- xuất thủ công, đặt tên theo Scene ID;
- nhập hàng loạt vào Design Manager theo manifest.

**Không làm kết nối giả, không báo đã tự động hóa khi chưa làm được.**

## L. Claude Skill và tự động hóa

**Skill `hn-architectural-experience`:**
- Thư mục: SKILL.md, references, templates, scripts, examples, quality-check, prompts.
- Tài liệu: architectural-dna, camera-graph, townhouse-workflow, cinematic-prompts, higgsfield-workflow, quality-control, client-publishing, security-checklist.
- Template: project, camera_graph, asset_manifest, storyboard, generation_jobs, publish_config.
- Tái sử dụng cho mọi nhà, không nhúng cứng một công trình.

**Quy trình tự động:**
1. Đọc hồ sơ.
2. Xác định công năng.
3. Lập DNA.
4. Lập Camera Graph.
5. Liệt kê keyframe.
6. Phân tích tài nguyên sẵn có.
7. Đề xuất tài nguyên thiếu.
8. Viết prompt ảnh.
9. Viết prompt video.
10. Điều phối công cụ AI (nếu có quyền).
11. Kiểm tra.
12. Tạo Asset Manifest.
13. Nhập Design Manager.
14. Xem trước.
15. Chờ duyệt.
16. Tạo link khi được phép.

**Kiểm soát chi phí:**
- Trước khi gọi AI: kiểm tra model, credit, chi phí dự kiến, số video.
- Tận dụng cái có, không tạo lại cái đạt.
- Không tạo hàng loạt khi keyframe chưa duyệt. Không vượt mức được chấp thuận.
- Chạy lại được từng video lỗi. Lưu trạng thái job.

## M. Hiệu năng

**Video:**
- MP4 H.264, faststart, thumbnail, poster, nén hợp lý, không âm thanh, playsinline, lazy load, preload có kiểm soát.
- Nhiều mức chất lượng: mobile / standard / high.
- Chỉ tải đoạn gần camera hiện tại hoặc tuyến sắp tới.
- Thử trên Safari iPhone, Chrome Android, Chrome Windows, trình duyệt trong Zalo, PWA.

**Ảnh:** bản gốc, bản trình chiếu, thumbnail; WebP. Giữ ảnh gốc. Không nén ảnh phối cảnh như ảnh nhật ký.

**Định mức mỗi nhà:** 4–6 ảnh ngoại thất, 8–12 ảnh nội thất, 2–4 mặt bằng, 10–16 video chuyển tiếp, 1 video tổng hợp. Chỉ làm video giữa các điểm có kết nối hợp lý.

## N. Cấu trúc mã

Sửa tại điểm tích hợp: `index.html`, `app.js`, `sync.js`, `share.js`, `xem.html`, `xem.js`, `docs.js`, `progress.js`, `sw.js`, CSS.

File mới đề xuất (không bắt buộc, tránh chia quá nhỏ): `design.js` / `.css`, `tour.js` / `.css`, `tour-player.js`, `tour-graph.js`, `tour-assets.js`, `tour-publish.js`, `tour-feedback.js`, `ai-provider.js`, `video-provider.js`, `supabase/design.sql`, `supabase/functions/`, `tests/`, `documentation/`.

## O. Lộ trình

| GĐ | Nội dung | Đầu ra |
|---|---|---|
| 00 | Audit: đọc repo, kiến trúc, DB, share link, bảo mật; sao lưu; tạo branch; kế hoạch migration; chọn dự án thử | Báo cáo audit + phương án tích hợp |
| 01 | **Cinematic PoC** (làm đầu tiên sau audit): 2 ngoại thất, 1 khách, 1 bếp, 1 thang, 1 ngủ, ≥5 video, hotspot, guided, interactive, giao diện điện thoại. Dùng tài nguyên thật nếu có; thiếu thì minh họa có ghi rõ, không công bố như thiết kế thật | Engine chạy thử |
| 02 | Design Manager trong thẻ dự án: phương án, tầng, phòng, ảnh, video, scene, Camera Graph, Hotspot Editor, xem trước | Tạo tour từ giao diện, không sửa code tay |
| 03 | Bảo mật / xuất bản: private storage, token, PIN, hạn, quyền, published revision, thu hồi, thử truy cập trái phép, tương thích link cũ | Link riêng an toàn. **Chưa đạt thì không đưa dữ liệu thật lên link** |
| 04 | Client Portal (nâng cấp xem.html): 5 nhóm, tour, responsive, Zalo | Một link duy nhất cho khách |
| 05 | Góp ý / duyệt: theo scene, đánh dấu ảnh, phản hồi, phiên bản, xác nhận, lịch sử | Duyệt thiết kế khép kín |
| 06 | Higgsfield: adapter, MCP / API, prompt generator, job manager, credit, tiến trình, kiểm tra, import | Giảm thời gian làm video |
| 07 | SketchUp / D5: exporter, scene, camera, graph, manifest, đồng bộ phương án / hình học, quy trình render | Nối thiết kế ↔ trình diễn |
| 08 | So sánh thiết kế – thi công, theo dõi từng không gian, vật liệu theo phòng, so sánh hoàn thiện, lịch sử thay đổi, 3D thời gian thực nếu thật cần | Trải nghiệm xuyên suốt |

## P. Nghiệm thu

- **Hiệu ứng:**
  - camera chuyển động thật, không chỉ zoom / fade;
  - tự nhiên, không màn đen, không nhảy góc nặng;
  - hotspot đúng, đúng tuyến;
  - hình học / cầu thang / cửa / nội thất giữ nguyên;
  - có dự phòng mạng yếu, bỏ qua được;
  - kiểm bằng video quay màn hình và so với video mẫu, không tuyên bố giống khi chưa thử.
- **Tích hợp:**
  - không mất dữ liệu, không hỏng chức năng cũ;
  - tour theo dự án, nhiều phương án / tầng / phòng, thêm / xóa tài nguyên;
  - xem trước, đồng bộ, PWA đúng phiên bản, có rollback.
- **Bảo mật:**
  - không lộ chi phí / lợi nhuận / API key, không vào công trình khác / bản nháp;
  - hết hạn, PIN, thu hồi, signed URL đúng hạn;
  - không mở file riêng bằng cách sửa Project ID.
- **Khách:**
  - link chạy thật, mở được trên điện thoại / Zalo, không cài app, dễ điều hướng;
  - xem được ngoại / nội thất, chọn được tầng, tham quan được;
  - góp ý đúng phòng, xác nhận đúng phiên bản.

## Q. Dự án thử

Ưu tiên **Nhà anh Bắc – Chị Tuyền**: lấy dữ liệu trong app nếu có quyền (ảnh, hồ sơ, phối cảnh, SketchUp, tiến độ, vật liệu). Không suy diễn công năng / kích thước chưa xác nhận. Thiếu hồ sơ thì lập danh sách thiếu và thử bằng dữ liệu minh họa tách biệt.

## R. Cách làm việc

- Trực tiếp làm, không chỉ phân tích. Gặp lỗi thì phân tích, xem log, sửa, chạy lại, kiểm thử, ghi nhận.
- Không bắt người dùng làm lại việc công cụ làm được.
- Chỉ hỏi khi thiếu quyền / dữ liệu, cần chi phí, rủi ro mất dữ liệu, triển khai production, công bố hồ sơ thật.
- Không giả lập thành công.

**Báo cáo mỗi giai đoạn:** mục tiêu, việc đã làm, file tạo / sửa, migration, tính năng chạy, kết quả kiểm thử, ảnh / video minh chứng, lỗi tồn tại, chi phí / credit, việc tiếp, rollback.

**Thứ tự bắt đầu:**
1. Audit repo.
2. Kiểm tra app.
3. Kiểm tra chia sẻ khách.
4. Xác định cái tận dụng.
5. Tạo nhánh.
6. Nghiên cứu tham chiếu.
7. Cinematic PoC.
8. Kiểm thử chuyển cảnh.
9. Design Manager.
10. Bảo mật.
11. Link khách.
12. Các giai đoạn còn lại.

---

## PHỤ LỤC BẮT BUỘC — SAFE DEVELOPMENT & ROLLBACK PROTOCOL (ưu tiên cao nhất)

1. **Khóa bản ổn định:**
   - Kiểm tra git status, xác định commit production, bảo toàn thay đổi chưa commit của người dùng.
   - Tạo tag ổn định, nhánh backup, ghi cấu hình triển khai, tạo nhánh `feature/hn-architectural-experience`.
   - Không force push, không reset / xóa thay đổi người dùng, không tự merge vào production.
2. **Sao lưu toàn bộ:**
   - Phạm vi: mã nguồn, DB, schema, RLS, Storage policies, Storage files, Functions, Auth config, cấu hình triển khai, IndexedDB, localStorage liên quan, PWA config, danh sách link chia sẻ.
   - Kiểm tra bản sao lưu đầy đủ và khôi phục được.
   - Không đưa dữ liệu khách / token / mật khẩu / API key bí mật vào repo công khai.
   - Không đủ quyền sao lưu DB / Storage thì **báo rõ** và không làm thay đổi có nguy cơ ảnh hưởng production.
3. **Môi trường thử độc lập:**
   - Tách Production / Staging / Development. Staging có origin, DB, Storage riêng.
   - Không dùng DB production để thử ghi / sửa / xóa. Dùng dữ liệu mẫu hoặc bản sao đã xử lý.
   - Không chung IndexedDB / localStorage namespace với production khi có nguy cơ xung đột.
   - AI thử nghiệm không tiêu credit production.
4. **Module độc lập:**
   - Các module: Design Manager, Cinematic Tour Engine, Client Portal, Share Link Manager, Feedback Manager, AI Provider, SketchUp Exporter.
   - Chỉ sửa module cũ tại điểm tích hợp cần thiết. Không viết lại app.js / sync.js / share.js khi không có lý do kỹ thuật rõ. Không đổi hành vi chức năng cũ.
5. **Feature flags:**
   - Cờ: `enableDesignManager`, `enableCinematicTour`, `enableClientPortalV2`, `enableDesignFeedback`, `enableHiggsfield`, `enableSketchUpIntegration`.
   - Mặc định tắt trên production. Chủ hệ thống bật / tắt từng cờ. Có công tắc khẩn cấp tắt toàn bộ.
   - Cờ kiểm soát cả UI lẫn API. Tắt thì chức năng cũ vẫn chạy bình thường.
6. **Migration an toàn — mở rộng trước, thu hẹp sau:**
   - Được làm: thêm bảng / collection / trường có mặc định / bucket / API, giữ tương thích ngược.
   - Cấm: DROP bảng đang có, xóa cột đang dùng, đổi tên trường cũ, ghi đè toàn bộ dự án, đổi xác thực cũ chưa thử, xóa dữ liệu khách, xóa link cũ.
   - Mỗi migration có tài liệu + rollback. Rollback không được làm mất dữ liệu mới.
7. **Bảo vệ đồng bộ:**
   - Kiểm tra: PC → ĐT, ĐT → PC, offline → online, nhiều thiết bị cùng sửa, mất mạng khi upload, xung đột.
   - Module trình diễn chỉ đồng bộ metadata. Không đưa video lớn vào state / records.
   - Client cũ không được ghi đè / làm mất dữ liệu module mới.
8. **Bảo vệ link khách:**
   - Giữ chia sẻ tiến độ hiện có. Không thay cơ chế cũ trước khi cơ chế mới được kiểm thử.
   - Tách nội dung xuất bản khỏi dữ liệu nội bộ. Kiểm tra quyền từ backend.
   - Khách không vào được giá vốn / lợi nhuận / chi phí / dự án khác. Kiểm tra thu hồi và giới hạn tài nguyên.
9. **Hồi quy sau mỗi giai đoạn:** đăng nhập, tạo / sửa dự án, báo giá, nhật ký, chi phí, hồ sơ, phiếu vật tư, tiến độ, nghiệm thu, vật liệu, link khách, đồng bộ, backup, restore, PWA. Có lỗi quan trọng thì không triển khai.
10. **Kiểm thử rollback trên staging:**
    - Cấp 1: tắt cờ.
    - Cấp 2: triển khai lại commit ổn định + xử lý SW cache.
    - Cấp 3: khôi phục DB + Storage ở môi trường riêng.
    - Dữ liệu phát sinh khi nâng cấp phải được bảo toàn hoặc đối soát. Viết `ROLLBACK.md`.
11. **Triển khai có kiểm soát:**
    - Chỉ khi đủ: backup đã kiểm, staging chạy, hồi quy đạt, rollback đạt, bảo mật đạt, Cinematic Tour đạt, chủ hệ thống duyệt.
    - Sau triển khai: module mới tắt mặc định, chỉ bật cho 1 dự án thử, không bật đồng loạt.
12. **Hồ sơ bàn giao:**
    - Tài liệu: AUDIT, BACKUP, DEVELOPMENT, MIGRATION, TEST_REPORT, DEPLOYMENT, ROLLBACK, CHANGELOG (.md).
    - Ghi rõ: commit ổn định, tag, nhánh backup, vị trí backup, migration, cấu hình cờ, kết quả test, lỗi tồn tại, quy trình quay lại.

**Yêu cầu thực hiện đầu tiên:** chưa lập trình HN-AX ngay. Hoàn thiện audit, sao lưu, khóa phiên bản ổn định, môi trường thử nghiệm, phương án rollback. **Chỉ bắt đầu Cinematic PoC sau khi các điều kiện an toàn được xác nhận.**
