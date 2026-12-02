# HN COST CONTROL — Kế hoạch Giai đoạn 2 (tự động hóa)

Trạng thái: GĐ 0 + 1 xong (PR #32, cờ `enableCostControl` tắt mặc định). GĐ 2 làm trên nhánh `feature/hn-cost-control`, mỗi phần kiểm thử xong mới sang phần sau.

## Thứ tự

| # | Phần | Nội dung | Cần chủ hệ thống |
|---|---|---|---|
| 2.1 | **Công nhân & chấm công** | Danh sách công nhân (đơn giá công, đơn giá giờ / tăng ca, thuộc tổ khoán hay không); chấm công theo ngày / nửa ngày / giờ + tăng ca, nhiều công trình trong ngày; chấm nhanh cả tổ; cảnh báo tổng thời gian bất hợp lý (> 1,5 công hoặc > 12 giờ / ngày); chi phí NC ghi nhận khi **xác nhận công**, không chờ trả lương | Quy ước 1 công, hệ số tăng ca |
| 2.2 | **Lương** | Tổng hợp tuần / tháng từng người: công, tiền công, ứng lương, đã trả, còn nợ; "Trả lương" = lần trả tiền đối trừ công nợ lương (không tạo chi phí mới); ứng lương = trả trước | Kỳ trả lương |
| 2.3 | **Chống tính trùng nhân công** | Người thuộc tổ đang khoán: chấm công để theo dõi, **không** tính tiền (đã nằm trong giá khoán); cảnh báo khi chấm công cho tổ đang khoán | — |
| 2.4 | **Giám sát chấm công tại công trình** | Tài khoản giám sát chấm công công trình được giao; **không thấy đơn giá, tiền lương** (đơn giá nằm ở hồ sơ công nhân chỉ chủ thầu đọc) | Chạy 1 file SQL trên Supabase (em soạn sẵn, có hướng dẫn + cách gỡ) |
| 2.5 | **Phiếu đề nghị cấp vật tư** | Giám sát đề nghị → chủ thầu duyệt → chuyển thành phiếu đặt hàng (cam kết) → nhận → dùng; đề nghị **chưa phải chi phí**; điều chuyển giữa công trình, trả hàng, hao hụt, dùng một phần | Cùng file SQL 2.4 |
| 2.6 | **Tạm ứng công trường** | Tạm ứng cho giám sát; hoàn ứng; quyết toán bằng các phiếu chi kèm chứng từ; cảnh báo tạm ứng lâu chưa quyết toán | — |
| 2.7 | **Liên kết nghiệm thu & thanh toán HĐ** | Đối chiếu đợt thanh toán ↔ nghiệm thu ↔ tiền thu; cảnh báo đợt đến hạn chưa thu | — |

## Thiết kế dữ liệu dự kiến
- Công nhân: bản ghi `costs` `type:'wk'` (chỉ chủ thầu đọc — có đơn giá).
- Chấm công: **loại bản ghi mới `attend`** (mỗi người × ngày × công trình 1 dòng, không có tiền). Máy bản cũ bỏ qua loại lạ. Chi phí = số công × đơn giá trong hồ sơ công nhân, tính ở máy chủ thầu.
- Đề nghị vật tư: loại bản ghi mới `matreq`.
- SQL (2.4–2.5): thêm `attend`, `matreq` vào chính sách đọc / ghi của giám sát theo công trình được giao. Không đổi chính sách hiện có của các loại khác. Có lệnh gỡ.

## Kiểm thử dự kiến
- Chấm 3 người × 5 ngày (1 người nửa ngày, 1 người tăng ca 2 giờ) → chi phí NC đúng từng đồng; ứng 1 tr, trả lương cuối tuần → chi phí không đổi, nợ lương = 0.
- Một người chấm 2 công trình cùng ngày, tổng 1,5 công → cảnh báo; không chặn.
- Người thuộc tổ khoán → không cộng tiền công.
- Giám sát: chấm công được, gọi API trực tiếp không đọc được đơn giá / lương / chi phí.
- Đề nghị vật tư 20 tr → chi phí 0; duyệt + đặt → cam kết 20 tr; nhận + dùng 15 tr, trả lại 5 tr → chi phí 15 tr.
- Hồi quy toàn bộ + khôi phục như GĐ 1.
