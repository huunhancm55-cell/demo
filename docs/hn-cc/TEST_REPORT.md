# TEST REPORT — HN COST CONTROL v1.0 (Giai đoạn 1)

Môi trường: máy chủ tĩnh cục bộ + Supabase giả lập (`tests/mock-supabase.js`, có RLS chủ thầu / giám sát như máy chủ thật) + Chromium (máy tính 1280×900, iPhone 14 giả lập). **Không dùng dữ liệu thật.** 3 công trình DEMO: khoán nhân công, phần thô, trọn gói.
Chạy: `node mock-supabase.js` (cổng 8766), phục vụ `xaydung/` ở cổng 8765 (bản ổn định ở 8767 cho TEST 12), rồi `node cost-control.test.js <thư mục có ảnh pf-GF_01.jpg>`.

## Kết quả theo yêu cầu

| Test | Nội dung | Kết quả |
|---|---|---|
| 01 | Khoán NC, CĐT cấp 50 tr vật tư | ✅ theo dõi số lượng, giá vốn không tăng, không tạo nợ phải trả |
| 02 | NC 10 tr đã xác nhận, trả 4 tr | ✅ chi phí 10 tr · thực chi 4 tr · còn phải trả 6 tr |
| 03 | Trả tiếp 6 tr | ✅ chi phí vẫn 10 tr, công nợ 0 |
| 04 | CĐT tạm ứng 100 tr chưa nghiệm thu | ✅ thực thu +100 tr, doanh thu nghiệm thu không tăng |
| 05 | Đặt 30 tr → nhận → dùng → thanh toán | ✅ chi phí chỉ 30 tr (đặt = cam kết; nhận = tồn + nợ; dùng = chi phí; trả = dòng tiền); 1 phiếu duy nhất, có lịch sử |
| 06 | Khoán 100 tr, nghiệm thu 40 tr, tạm ứng 10 tr | ✅ chi phí 40 tr · thực chi 10 tr · phải trả 30 tr · chưa hoàn thành 60 tr; tạm ứng trước nghiệm thu chưa là chi phí |
| 07 | DT 1 tỷ, đã chi 300 tr, còn 500 tr (gồm 100 tr cam kết) | ✅ chi phí dự báo 800 tr · lợi nhuận 200 tr · biên 20% |
| 08 | Khách / gọi API trực tiếp / đổi URL | ✅ bản chụp link chủ nhà không có ngân sách, chi phí, tổ đội, NCC, lương; không đăng nhập → 0 bản ghi; tài khoản giám sát được giao công trình gọi API → 0 bản ghi chi phí, dự án không có `fin` |
| 09 | Tạo phiếu, tải lại, máy thứ 2 | ✅ số bản ghi bằng nhau, không trùng mã; sửa trên máy 2 → máy 1 cập nhật đúng bản ghi; lợi nhuận dự báo khớp |
| 10 | Chức năng cũ trước / sau | ✅ 33 bộ hồi quy (t…t31 trừ t22 lỗi kịch bản có sẵn, + công trình mẫu t34, t35) đạt. t20 lỗi 1 lần khi chạy ngay sau t19, chạy riêng 3/3 đạt (chập chờn của kịch bản, cũng gặp trên bản main ngày 02/12) |
| 11 | Thiếu chi phí còn lại / giá vốn tương ứng | ✅ hiển thị "chưa đủ dữ liệu", không ra lợi nhuận |
| 12 | Khôi phục bản trước nâng cấp | ✅ file sao lưu của bản mới mở được ở bản `backup/stable-2026-12-02` (đủ dữ liệu, mọi màn hình không lỗi, giữ nguyên `fin`); nhập lại vào bản mới → số liệu tài chính khớp 100%. Ghi nhận: bản cũ cộng cả vật tư CĐT cấp vào "tổng chi" → rollback ưu tiên tắt cờ |

## Kiểm tra thêm (cost-control.test.js, 38 mục đạt)
- Cờ mặc định tắt: màn Chi phí cũ giữ nguyên; bật → menu "Tài chính"; tắt lại → màn cũ, tổng chi đúng (không cộng trả nợ / CĐT cấp).
- Ba loại hợp đồng lưu đúng; công trình cũ giữ "chưa phân loại".
- Ngân sách gốc ghi lịch sử; cảnh báo đỏ vượt ngân sách; công trình đỏ lên đầu tổng quan; bấm cảnh báo mở đúng dữ liệu.
- Nghi nhập trùng: cảnh báo, không tự xóa. Hủy phiếu đã xác nhận: giữ bản ghi + lý do, không còn tính chi phí. Nháp không tính.
- Ảnh chứng từ vào Hồ sơ "Chứng từ chi phí", liên kết phiếu. Xuất Excel đối chiếu.
- iPhone: nút + → số tiền, nhóm, nội dung → Lưu.

## Lỗi kiểm thử bắt được và đã sửa
1. Trả tạm ứng tổ đội **trước khi nghiệm thu** bị ghi thành "ứng trước" chung, không gắn vào hợp đồng khoán → nay gắn vào hợp đồng đang trả.
2. Sau khi tải lại trang menu vẫn ghi "Chi phí" tới khi mở tab → nay tên menu cập nhật theo cờ trước mỗi lần vẽ.

## Giai đoạn 2.1–2.4 (02/12/2026) — chấm công, lương tuần, giám sát chấm công

`attendance.test.js` (máy chủ giả lập chạy với `ATTEND=1` = đã chạy `attend.sql`) — ✅ 19/19:
- Công nhân + đơn giá: đơn giá nằm trong cài đặt chủ thầu, hồ sơ công nhân không có tiền.
- Chấm 3 người × 5 ngày (1 người nửa ngày + 2 giờ tăng ca, 1 người thuộc tổ khoán): chi phí NC = 3.662.500 ₫, đúng từng đồng. 15 dòng, mã cố định; lưu lại bảng cũ không sinh dòng trùng.
- Ứng lương 1 tr: chi phí không đổi, thực chi +1 tr. Trả lương: nợ lương = 0, chi phí không đổi, phần chưa trả nằm trong "Phải trả".
- Người tổ khoán: "trong giá khoán", không tính tiền. Một người 2 công trình cùng ngày 21 giờ: cảnh báo, vẫn lưu.
- Giám sát (iPhone): có nút Chấm công, thấy 3 công nhân, **không có đơn giá trên máy**, bảng công không hiện tiền; thêm công nhân mới; chủ thầu nhận công chưa xác nhận (chưa tính chi phí) + cảnh báo chưa có đơn giá; xác nhận tuần → tính chi phí; công đã xác nhận bị khóa với giám sát.
- API trực tiếp bằng tài khoản giám sát: đọc được chấm công + công nhân, không có chi phí / cài đặt / đơn giá / lương; sửa công đã xác nhận → 403; chấm cho công trình không được giao → 403.
- Giám sát và chủ thầu cùng chấm 1 người 1 ngày: 1 dòng trên cả 2 máy.

`attendance-no-sql.test.js` (máy chủ **chưa** chạy `attend.sql`) — ✅ 2/2: giám sát không có nút chấm công, không nhận dữ liệu chấm công; nhật ký giám sát vẫn đồng bộ, không lỗi.

Hồi quy: 35 bộ (t…t31 trừ t22, t34–t37) đạt; t36 cập nhật theo bố cục tab mới. t21 lỗi 1 lần (đăng nhập Google), chạy lại 2/2 đạt.

**Lỗi kiểm thử bắt được và đã sửa**
1. **Nghiêm trọng:** lệnh hỏi máy chủ "đã bật chấm công chưa" (`sb.rpc(...).catch`) làm hỏng toàn bộ đồng bộ của tài khoản giám sát → sửa bằng try/await. Nếu lên app sẽ làm giám sát không đồng bộ được tiến độ / nhật ký.
2. Công nhân mới do giám sát thêm không được gửi lên máy chủ (bộ lọc đồng bộ của đội thợ chỉ nhận bản ghi có công trình) → sửa; giám sát chỉ thêm mới, không sửa / xóa công nhân.
3. Đơn giá công nhân mới mặc định "áp dụng từ hôm nay" làm các ngày công trước đó không có giá → đơn giá đầu tiên áp dụng mọi ngày.

## Giai đoạn 2.5–2.7 + Giai đoạn 3 (02/12/2026)

`field-finance.test.js` (mock `ATTEND=1 FIELD=1` = đã chạy `attend.sql` + `fieldops.sql`) — ✅ 29/29:
- Dán ngân sách mã công tác từ Excel (Tab) → tự cộng 4 nhóm; định mức vật tư.
- Giám sát (iPhone) gửi đề nghị vật tư (2 dòng + ảnh) và chi phí hiện trường "chi từ tạm ứng" → chủ thầu nhận, **chưa là chi phí / cam kết**, cảnh báo chờ duyệt.
- Tạm ứng công trường 2 tr: tiền chi +2 tr, chi phí 0. Duyệt vật tư (đã nhận): cam kết 8,35 tr, nợ NCC 8,35 tr. Duyệt chi phí hiện trường trừ tạm ứng: chi phí 350 k, tiền chi không tính 2 lần, tạm ứng còn 1,65 tr. Hoàn ứng → quyết toán xong. Tạm ứng cũ chưa quyết toán → cảnh báo.
- Xi măng 50 bao: dùng 30, điều chuyển 5, trả 5, hao hụt 2 → chi phí 32 bao, tồn 8, công trình nhận 5 (cam kết); tổng còn 45 bao = 4.275.000 ₫, công nợ giảm đúng phần trả hàng. Vượt định mức 30 bao → cảnh báo đỏ. Vượt ngân sách mã BT1 → cảnh báo đỏ.
- Giám sát thấy đề nghị "Đã duyệt"; máy giám sát không có phiếu chi; API: không đọc được chi phí, sửa đề nghị đã duyệt → 403.
- Đối chiếu thanh toán: đợt tạm ứng đến hạn chưa thu → cảnh báo; tạm ứng không tính doanh thu nghiệm thu.
- Phân bổ 6 tr chi phí chung vào công trình → CPC công trình +6 tr; lợi nhuận toàn công ty chỉ trừ 4 tr chưa phân bổ.
- Số dư tiền mặt / ngân hàng khớp tính tay. Biểu đồ dòng tiền 6 tháng + bảng số liệu.
- Báo cáo tuần công trình + tháng công ty: đủ mục; in (hộp thoại in) + Excel. Chưa công trình nào đủ dữ liệu → lợi nhuận "chưa đủ dữ liệu".
- Kế toán: chỉ 4 tab, thấy đủ số liệu, không có nút / không mở được màn sửa ngân sách; nhập chứng từ lên máy chủ; sửa ngân sách trên máy kế toán không lên máy chủ; đồng bộ không lỗi; API ghi dự án / cài đặt → 403.

Hồi quy: 36 bộ (t…t31 trừ t22, t34–t39) đạt + các bộ giám sát (t21, t25, t27) đạt khi máy chủ đã chạy cả 2 file SQL. t36 cập nhật số tab (7).

**Lỗi kiểm thử bắt được và đã sửa**
1. Báo cáo tháng ghi lợi nhuận "0 ₫" và lợi nhuận toàn công ty âm khi **chưa công trình nào đủ dữ liệu** → nay "chưa đủ dữ liệu".
2. Màn sửa ngân sách gọi thẳng (không qua nút) vẫn mở được với tài khoản kế toán → chặn trong hàm.

## Rà soát lỗi toàn bộ module (02/12/2026, sau khi lên app)

Rà soát code tài chính, chấm công, đề nghị, đồng bộ, phân quyền, SQL. 10 lỗi, đã sửa hết; `review-fixes.test.js` ✅ 12/12 (chạy ổn định 3 lần):

| # | Mức | Lỗi | Sửa |
|---|---|---|---|
| 1 | **Nghiêm trọng** | Tách phiếu vật tư (dùng một phần / điều chuyển / hao hụt) tạo phiếu mới **trùng mã** với phiếu gốc → trên máy chủ hai phiếu đè nhau, mất số liệu | Phiếu mới luôn có mã mới |
| 2 | Cần sửa | Tách phiếu đã trả tiền: phần đã trả nằm hết ở phiếu gốc → công nợ NCC bị thổi phồng, xuất hiện "ứng trước" ảo | Chia phần đã trả theo tỷ lệ sang phiếu mới |
| 3 | Cần sửa | Duyệt đề nghị vật tư thiếu đơn giá dòng sau: dòng trước đã thành phiếu, duyệt lại sinh phiếu trùng | Kiểm đủ đơn giá trước khi tạo phiếu |
| 4 | Cần sửa | Giám sát sửa công / đề nghị đúng lúc chủ thầu vừa xác nhận: máy giám sát báo lỗi mãi, không nhận bản đã xác nhận | Máy chủ từ chối → lấy bản trên máy chủ thay bản máy giám sát |
| 5 | Cần sửa | Duyệt chi phí "trừ tạm ứng" lớn hơn số tạm ứng còn lại → tạm ứng âm, tiền chi bị thiếu | Chỉ trừ tới số còn lại, phần thừa ghi chưa trả |
| 6 | Nhỏ | Mở phiếu cũ đã xác nhận, bấm Lưu không đổi gì vẫn hỏi lý do và ghi lịch sử rỗng | So sánh đã chuẩn hóa; không đổi thì không hỏi |
| 7 | Nhỏ | Chủ thầu đẩy chấm công / công nhân từng dòng một (khôi phục sao lưu nhiều dòng rất chậm) | Đẩy theo lô 200 dòng |
| 8 | Nhỏ | Người trong tổ khoán chấm công chưa xác nhận → cảnh báo "chưa xác nhận (0 ₫)" vô nghĩa | Bỏ khỏi cảnh báo |
| 9 | Nhỏ | Trả lương không trừ tiền đã ứng ở công trình khác → trả thừa | Tự trừ (bút toán chuyển, không có tiền mặt) |
| 10 | Nhỏ | Kế toán mở tab Hôm nay, bấm "Đã thu" thay đổi dự án nhưng không đồng bộ được | Bỏ tab Hôm nay của kế toán |

Hồi quy sau khi sửa: 37 bộ đạt (t…t31 trừ t22, t34–t41), cả khi máy chủ chưa và đã chạy 2 file SQL.
