# Quy trình dựng tour cho một nhà phố

| Bước | Việc | Đầu ra | Ai duyệt |
|---|---|---|---|
| 1 | Thu thập: SketchUp (.skp), bản vẽ PDF, render D5, ảnh hiện trạng / thi công, bảng vật liệu. Liên kết tài nguyên đã có trong Hồ sơ của dự án, không sao chép trùng | Danh mục tài nguyên + **danh sách còn thiếu** | — |
| 2 | Phân tích kiến trúc: kích thước, tầng, cao độ, cầu thang, giếng trời, công năng, giao thông, hướng | `project.json` (floors, spaces) | KTS |
| 3 | Architectural DNA | `project.json` → `dna` | KTS |
| 4 | Camera Graph + tuyến tham quan | `camera_graph.json`, `storyboard.json` | KTS |
| 5 | Master keyframe: đặt camera trong SketchUp (scene tên = Scene ID) → render D5 cùng camera, cùng 16:9, ≥ 2560×1440 | Ảnh `<SceneID>.png` | KTS duyệt từng ảnh |
| 6 | Transition: ưu tiên camera animation trong D5 / SketchUp theo `path` (khung đầu / cuối = keyframe). Chỉ dùng AI video khi được duyệt chi phí | `<TID>.mp4` + `<TID>r.mp4` | — |
| 7 | Kiểm tra tự động `scripts/qc-transitions.js` + **xem bằng mắt** (quality-control.md) | Báo cáo QC | KTS |
| 8 | Mã hóa: H.264 yuv420p, faststart, không tiếng, 1920×1080 (standard) + 1280×720 (mobile); WebM VP9 dự phòng; keyframe WebP q90 + thumbnail 320 px | `asset_manifest.json` | — |
| 9 | `scripts/build-manifest.js` → `tour.json`; xem trước bằng `xaydung/tour/demo.html?base=…` | Bản xem trước | Chủ thầu |
| 10 | Xuất bản qua link khách (chỉ sau giai đoạn 03 đạt) | Link + PIN | Chủ thầu |

## Hồ sơ cần cho Nhà anh Bắc – Chị Tuyền (dự án thử)
Trong app hiện có: tiến độ (Trệt + 1 lầu + tum), sổ vật liệu (nếu đã nhập). **Chưa có** trong phiên làm việc: file SketchUp, bản vẽ mặt bằng, render phối cảnh. Cần chủ hệ thống cung cấp (không đưa lên repo công khai) trước khi dựng tour thật.
