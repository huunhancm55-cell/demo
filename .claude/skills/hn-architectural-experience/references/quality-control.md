# Kiểm soát chất lượng

## Tự động — `node scripts/qc-transitions.js <thư mục tour>`
- SSIM khung đầu so keyframe nguồn, khung cuối so keyframe đích (ngưỡng mặc định 0,93 ở 320×180 xám).
- `blackdetect`: không khung đen.
- Scene score > 0,35 giữa 2 khung liền nhau: nghi nhảy hình / cắt cảnh.
- H.264 yuv420p, không âm thanh, MP4 faststart (moov trước mdat), độ dài đúng, có WebM.
Kết quả tự động **không đủ** để xác nhận đúng kiến trúc.

## Duyệt bằng mắt (bắt buộc, từng đoạn, cả 2 chiều)
☐ Hình học: tường, cột, dầm thẳng, không cong vênh, không "thở".
☐ Cửa, cửa sổ: đúng số lượng, vị trí, kiểu mở; không xuất hiện / biến mất.
☐ Cầu thang: đúng số bậc, hướng lên, lan can liên tục.
☐ Nội thất: không tự di chuyển, đổi màu, đổi kiểu.
☐ Vật liệu, màu sơn khớp DNA.
☐ Hướng di chuyển hợp lý, không xuyên tường / sàn / cửa đóng, cao độ mắt ổn định.
☐ Độ sáng, màu đồng đều với 2 keyframe, không chớp.
☐ Không chữ, logo, watermark lạ.
Một mục sai → tạo lại hoặc thay bằng render 3D. **Không công bố video sai kiến trúc.**

## Kiểm thử trình phát
- Quay màn hình một lượt tham quan tự động (Playwright `recordVideo`) và xem lại.
- Chụp khung hình dày (≥ 10 lần / giây) suốt các lần chuyển cảnh: không khung nào tối hơn ngưỡng (không màn đen).
- Mạng chậm / lỗi tệp: phải về FALLBACK (ảnh mờ dần), không trắng / đen.
- Điện thoại dọc, ngang, máy tính; xoay màn hình: hotspot vẫn đúng vị trí.
- Thiết bị thật: Safari iPhone, Chrome Android, trình duyệt trong Zalo (chủ hệ thống kiểm tra).
