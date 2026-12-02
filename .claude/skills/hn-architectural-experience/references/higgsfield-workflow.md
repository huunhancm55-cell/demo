# Higgsfield / AI video — quy trình và kiểm soát chi phí

**Trạng thái: CHƯA kết nối. Không gọi khi chưa có phê duyệt chi phí bằng lời của chủ hệ thống.**

## Trước khi dùng
1. Kiểm tra có MCP / API chính thức đang hỗ trợ (tài khoản, khóa API do chủ hệ thống cấp qua kho bí mật của môi trường, **không** dán vào chat / repo).
2. Liệt kê model khả dụng và khả năng từng model: start frame, end frame, độ phân giải, thời lượng tối đa, điều khiển camera. Không giả định model nào cũng có end frame.
3. Kiểm tra credit còn lại; ước tính = số đoạn × giá / đoạn × (1 + tỷ lệ làm lại dự kiến 30%). Trình chủ hệ thống duyệt **mức trần**.
4. Chỉ tạo khi keyframe của 2 đầu đoạn đã được duyệt.

## Video Provider Adapter (giao diện chung)
```js
// video-provider.js (giai đoạn 06)
provider = { id, capabilities(): {startFrame, endFrame, maxSeconds, resolutions, cameraControl},
  estimate(job) -> {credits, currency}, submit(job) -> jobId, status(jobId) -> {state, progress, url, error}, cancel(jobId) }
// job = { projectId, variantId, revisionId, transitionId, startImage, endImage, prompt, seconds, resolution }
```
Nhà cung cấp thay được (Higgsfield / Runway / Kling / render 3D cục bộ) mà không sửa trình phát: trình phát chỉ đọc `tour.json`.

## Theo dõi job
Mỗi job một dòng trong `generation_jobs.json` / bảng `tour_generation_jobs`: trạng thái, prompt, chi phí ước tính, credit thực tế, đường dẫn kết quả, lỗi, số lần chạy lại. Đoạn lỗi chạy lại riêng, không tạo lại cả dự án.
