# Architectural DNA

Bộ thông số **dùng chung cho mọi ảnh / video của một phương án (variant + revision)**, để AI và người dựng không tạo ra mỗi ảnh một kiểu nhà.

## Nguồn
Ưu tiên: bản vẽ đã duyệt + mô hình SketchUp (hình học chuẩn) → render D5 đã duyệt (vật liệu, ánh sáng) → bảng chốt vật liệu trong app (`S.materials`, trạng thái "Đã chốt"). Không suy diễn kích thước, công năng chưa xác nhận; ghi `"unknown"` và đưa vào danh sách cần hỏi.

## Trường bắt buộc (`templates/project.json` → `variants[].dna`)
- **massing**: số tầng, cao tầng (m), tum, mái, lùi / đua (ban công, ô văng), giếng trời.
- **dimensions**: rộng mặt tiền, chiều sâu, cao độ sàn từng tầng, cao thông thủy.
- **openings**: hệ cửa (loại, vật liệu khung, màu, kính), vị trí theo trục.
- **railings**: lan can (kính / sắt / gỗ), chiều cao.
- **colors**: mã sơn ngoại thất / nội thất (hãng + mã).
- **materials**: theo khu vực, liên kết `materialId` trong sổ vật liệu (không tạo hệ vật liệu riêng).
- **facadeDetails / ceilingDetails**: lam, phào, trần giật cấp, đèn hắt.
- **interior**: bố trí đồ rời theo phòng (để không "tự di chuyển" giữa các ảnh).
- **lighting**: hướng nắng (hướng nhà), giờ trong ngày cho bộ ảnh ngày, nhiệt độ màu đèn ban đêm.
- **landscape / context**: vỉa hè, cây, nhà lân cận (khối đơn giản, không bịa mặt tiền nhà bên).
- **grading**: LUT / thông số màu chung, độ phơi sáng.

## Dùng thế nào
- Prompt ảnh / video luôn chèn phần "Preserve…" sinh từ DNA (`references/cinematic-prompts.md`).
- Khi DNA đổi (khách yêu cầu đổi màu, vật liệu) → tạo **revision mới** (PA01-R02), không sửa revision đã công bố.
