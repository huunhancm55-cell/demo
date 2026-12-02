# Camera Graph cho nhà phố

Camera Graph = các **scene** (điểm nhìn cố định có 1 ảnh chuẩn) + các **transition** (video camera đi từ scene này sang scene kia theo đường đi thật).

## Quy ước ID
`EXT_nn` ngoại thất · `GF_nn` tầng trệt · `F1_nn`, `F2_nn`… các lầu · `RF_nn` tum / sân thượng · `MZ_nn` lửng · `EXT_nnN` cùng góc ban đêm.
Số thứ tự đi theo tuyến tham quan tự nhiên. Đặt theo công năng **có thật** trong hồ sơ, không thêm phòng không tồn tại.

## Mỗi scene phải có
`id, projectId, variantId, revisionId, floor, room, title, camera{p:[x,y,z] (m), t:[x,y,z] điểm nhìn, fov (độ, dọc), eye (cao độ mắt so với sàn)}, still (keyframe), focal [0..1, 0..1] (tiêu điểm khi cắt dọc), hotspots[], links[] (scene liền kề)`

- Cao độ mắt nội thất 1,5–1,6 m. Ngoại thất đứng đường 1,6–1,8 m. Góc cao (drone) ghi rõ `aerial: true`.
- FOV 60–70° nội thất (hẹp hơn dễ mất không gian, rộng hơn méo). Ngoại thất toàn cảnh 50–58°.
- Hướng camera đầu / cuối mỗi đoạn trùng **đúng** camera của scene (khung đầu, khung cuối = keyframe).

## Transition hợp lệ
- Chỉ nối 2 scene **liên thông thật**: có lối đi không bị tường / cột / dầm / sàn / cửa đóng chặn. Cửa phải mở trong cả keyframe lẫn video.
- Đường đi đi qua điểm trung gian (`path: [[pos, lookAt], …]`), ở giữa lối đi, cách tường ≥ 0,4 m, cách mép thang ≥ 0,3 m, đầu không chạm trần / dầm (đỉnh camera ≤ cao thông thủy − 0,3 m).
- Lên cầu thang: cao độ camera = cao độ mặt bậc tại vị trí đó + mắt. Dừng ở chiếu nghỉ / sảnh tầng trên thành một scene riêng (VD `F1_00 Sảnh lầu 1`), rồi mới vào phòng.
- Đoạn quá dài (> 6 s) hoặc đổi hướng > 120°: chia đôi, thêm scene trung gian.
- Mỗi transition có bản chiều ngược (`rev`). Đảo ngược video chỉ khi cảnh tĩnh (không người đi, cửa đang mở, nước chảy, cây lay mạnh, xe chạy); nếu không thì dựng riêng.
- Day-to-Night: cùng camera, chỉ đổi ánh sáng (không di chuyển, không đổi hình học).

## Tìm đường
Trình phát dùng BFS (ít đoạn nhất). Không có đường thì báo "Chưa có đường đi" — không phát đoạn không tồn tại, không nhảy cắt.

## Số lượng hợp lý (nhà phố 2–4 tầng)
6–10 scene nội thất + 2–4 ngoại thất; 10–16 transition (không cần nối mọi cặp). Tuyến tham quan tự động (`guided`) đi qua tất cả scene chính theo thứ tự ngoài → trong → lên tầng.

Mẫu: `templates/camera_graph.json`, ví dụ chạy được: `examples/demo-townhouse/graph.js`.
