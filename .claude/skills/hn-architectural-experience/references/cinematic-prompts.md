# Prompt điện ảnh

## Master prompt video (nguyên văn, dùng làm nền)
"Create a single continuous cinematic architectural camera movement between the supplied start frame and end frame of a real Vietnamese townhouse.
Preserve the exact original building geometry, structural dimensions, wall positions, doors, windows, staircase geometry, ceiling heights, floor levels, material finishes, furniture placement and architectural details.
Follow the actual architectural circulation path.
Use smooth stabilized camera motion, realistic perspective, physically plausible parallax, consistent lighting, exposure and cinematic color grading.
Maintain the same architectural identity throughout the entire shot.
No abrupt cuts, no teleportation, no morphing, no geometry deformation, no new architectural elements, no disappearing walls, no moving furniture, no impossible camera movement through solid surfaces.
The first and final frames must match the supplied architectural keyframes as closely as possible."

## Phần riêng cho từng đoạn (sinh từ camera_graph + DNA)
```
Shot <TID> (<kind>), <dur> seconds, 16:9.
Start: <scene A title> — camera at eye height <eye> m, looking <hướng>.
End: <scene B title> — camera at eye height <eye> m, looking <hướng>.
Path: <mô tả từng đoạn: tiến thẳng 3 m qua cửa chính rộng 2,4 m đang mở; rẽ phải 30°; …>
Speed: slow walking pace (~0.7 m/s), ease-in and ease-out.
Obstacles to keep clear of: <cột, mép thang, đảo bếp…>
Materials to preserve: <từ DNA>.
Lighting: <ngày/đêm, hướng nắng, đèn>.
Details that must not change: <cửa, lan can, cầu thang 21 bậc, bố trí sofa…>
```

## Prompt ảnh nâng cấp render (image-to-image, giữ hình học)
"Enhance this architectural render into photorealistic architectural photography. Keep the exact geometry, camera, framing, proportions, openings, furniture positions and materials. Improve only lighting realism, material micro-detail and color grading. No added or removed objects, no text, no watermark."

Lưu toàn bộ prompt đã dùng vào `generation_jobs.json` để chạy lại được.
