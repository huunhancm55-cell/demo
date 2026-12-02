# HN COST CONTROL v1.0 — Tài chính & chi phí công trình

Nhánh phát triển: `feature/hn-cost-control` · Mốc ổn định trước nâng cấp: `backup/stable-2026-12-02` (= `main` d97aa46)
Trạng thái: **Giai đoạn 0 + Giai đoạn 1 (MVP) xong, đã kiểm thử trên môi trường thử nghiệm.** Chưa đưa lên production.
Cờ tính năng: `enableCostControl` (Cài đặt → Tính năng thử nghiệm → "Tài chính & chi phí"), **mặc định tắt**.

---

## 1. Rà soát hệ thống hiện tại (Giai đoạn 0)

| Hạng mục | Hiện trạng | Đánh giá cho dữ liệu tài chính |
|---|---|---|
| Lưu trữ | IndexedDB trên từng máy (chạy được khi mất mạng) + đồng bộ Supabase bảng `records` (mỗi bản ghi 1 dòng, `id` duy nhất, `updated_at` do máy chủ ghi) | ✅ Đã có lưu trữ tập trung + đa thiết bị. Không phải chỉ localStorage |
| Phân quyền | RLS ở máy chủ: `owner` đọc/ghi tất cả; `supervisor` / `crew` chỉ đọc/ghi `tasks`, `logs` của công trình được giao; dự án xem qua view rút gọn `crew_projects_v` (không có giá trị hợp đồng, ngân sách) | ✅ Bản ghi chi phí (`costs`) và trường `p.fin` **đội thợ / giám sát không đọc được ở tầng máy chủ** |
| Link chủ nhà | Bản chụp đã lọc (`share.js`) đưa lên kho công khai theo mã khó đoán | ✅ Không chứa chi phí / ngân sách (TEST 08) |
| Sao lưu | Xuất / nhập file JSON toàn bộ dữ liệu + ảnh + tệp (Cài đặt) | ✅ Bao gồm dữ liệu tài chính (TEST 12) |
| Khóa bí mật | Frontend chỉ có anon key (công khai theo thiết kế Supabase); không có service key trong repo | ✅ |

Chức năng liên quan đã có và được **dùng lại** (không tạo màn hình nhập trùng):
- **Thu chi** (`S.costs`, tab Chi phí): nâng cấp thành Nhật ký chi phí; khoản thu cũ = tiền thực thu.
- **Lịch thanh toán theo tiến độ** (`progress.js`): bấm "Đã thu" vẫn tạo khoản thu như cũ; mốc đã nghiệm thu → doanh thu nghiệm thu (D).
- **Phiếu phát sinh** (`accept.js`): phát sinh đã duyệt → B; phiếu chưa duyệt → cảnh báo.
- **Hồ sơ** (`S.docs`): ảnh chứng từ chi phí lưu thành hồ sơ loại "Chứng từ chi phí" (đồng bộ tệp như hồ sơ).
- **Hợp đồng soạn trong app** (báo giá hình thức Nhân công / Trọn gói thô): gợi ý loại hợp đồng (không tự gán).
- **Vật tư** trong app hiện là *chọn mẫu vật tư* với chủ nhà, chưa có phiếu đề nghị cấp vật tư dạng dữ liệu (chỉ có loại hồ sơ). Luồng Đặt hàng → Nhận → Dùng → Thanh toán được làm ngay trên phiếu chi phí (trường Tình trạng).

## 2. Thiết kế dữ liệu (không thêm bảng, không SQL, không đổi schema cũ)

Không thêm loại bản ghi đồng bộ mới → **không cần migration máy chủ**, máy dùng bản cũ bỏ qua trường mới.

| Thực thể logic | Lưu ở | Ghi chú |
|---|---|---|
| ProjectFinanceSettings, BudgetItems, BudgetRevisions, CostForecasts | `p.fin` trên dự án: `ctype`, `contractNet`, `target`, `accManual`, `bud{VL,NC,MTC,CPC}`, `stages[]`, `revs[]`, `fc{}`, `fcAt`, `fcHist[]`, `overLog[]` | Đội thợ thấy dự án qua view rút gọn → không có `fin` |
| CostEntries, CostCommitments, MaterialUsage | `S.costs` `type:'chi'` + `grp`, `payer` (co / owner / behalf), `st` (order / stock / used), `qty`, `unit`, `price`, `vat`, `vatDed`, `paidNow`, `due`, `code`, `stage`, `draft`, `void`, `hist[]`, `docId` | Bản ghi cũ không có trường mới = chi phí công ty, đã dùng, đã trả đủ (đúng nghĩa cũ) |
| PaymentTransactions, PaymentAllocations, Advances | `S.costs` `type:'pay'` + `party`, `method`, `allocs[{ref:'c:<id>'│'s:<id>', amount}]` | Một lần trả đối trừ nhiều khoản; phần không đối trừ = ứng trước |
| Subcontracts, SubcontractAcceptance | `S.costs` `type:'sub'` + `team`, `work`, `qty/unit/price`, `value`, `grp`, `acc[{date, amount}]` | Chi phí = nghiệm thu nội bộ, không phải tạm ứng |
| Thu từ chủ đầu tư | `S.costs` `type:'thu'` (như cũ) + `method` | Tạm ứng không thành doanh thu |
| FinanceAttachments | `S.docs` loại "Chứng từ chi phí", `costId` ↔ `docId` | |
| AuditLogs | `hist[]` trên phiếu đã xác nhận, `void{at, reason}`, `revs[]`, `overLog[]` | Phiếu đã xác nhận không xóa cứng |
| Chi phí quản lý chung công ty | `S.costs` với `projectId: '__co'` | Theo dõi riêng, không tự phân bổ |

Chưa làm (Giai đoạn 2): Workers, Attendance (chấm công), phiếu đề nghị vật tư dạng dữ liệu.

## 3. Bộ máy tính (`finCalc(pid)` trong `xaydung/finance.js`)

| Chỉ tiêu | Cách tính | Thiếu dữ liệu |
|---|---|---|
| A | Giá trị HĐ trước VAT (thiết lập); mặc định lấy "Giá trị hợp đồng" của dự án | null |
| B | Tổng phiếu phát sinh **đã duyệt** | 0 |
| C | A + B | null nếu thiếu A |
| D | Nhập tay, hoặc tự lấy tổng các đợt thanh toán gắn **mốc công việc đã xong** (không tính đợt ký hợp đồng / tạm ứng, đợt "thu khi đến hạn") | null |
| E | Tổng khoản thu | |
| F | Tổng ngân sách 4 nhóm (hoặc "Ngân sách chi phí" cũ của dự án) | null |
| G | Chi phí công ty, đã xác nhận, đã dùng (VAT được khấu trừ không tính) + giá trị nghiệm thu nội bộ tổ đội | |
| H | Đơn hàng đã đặt / hàng đã nhận chưa dùng + phần khoán chưa nghiệm thu | |
| I | Chi phí còn phải thực hiện, **đã gồm H**, quản lý nhập theo nhóm | null nếu thiếu nhóm nào (không mặc định 0) |
| J, K, L | G + I · C − J · K / C | null nếu thiếu |
| M, N | J × D / C (ước tính theo tỷ lệ nghiệm thu) · D − M | null nếu thiếu D hoặc J |
| O | Tiền thực thu − tiền thực chi | |
| Phải trả | Σ (số phải trả người bán − đã trả lúc ghi − đối trừ) | |
| Phải thu | D − E (âm = khách ứng trước) | null nếu thiếu D |

Không bao giờ: lấy tiền đã thu làm doanh thu; lấy tiền đã chi làm chi phí; cộng H hai lần; cộng thanh toán thành chi phí mới.

## 4. Cảnh báo (xanh / vàng / đỏ; bấm vào mở đúng dữ liệu)

Đã có: (1) thực tế + cam kết vượt ngân sách (tổng và từng nhóm) · (2) dùng ≥ 80% ngân sách (chỉnh ngưỡng: `S.settings.fin.warnPct`) · (3) lợi nhuận dự báo < mục tiêu · (4) chi phí dự báo > doanh thu · (5) vượt ngân sách giai đoạn · (7) nghi nhập trùng · (8) phát sinh chưa duyệt · (9) nợ quá hạn · (11) dự báo lâu chưa cập nhật (`staleDays`, mặc định 14 ngày) · dự báo còn lại < phần đã cam kết.
Chưa có: (6) vật tư vượt định mức (cần định mức, GĐ 2) · (10) tạm ứng công trường chưa quyết toán (GĐ 2).
Vượt ngân sách **không khóa**: chủ thầu ghi lý do, lưu `overLog`.

## 5. Hướng dẫn dùng nhanh

1. **Cài đặt → Tính năng thử nghiệm → bật "Tài chính & chi phí".** Tab "Chi phí" đổi thành **Tài chính**.
2. Chọn công trình ở ô **Dự án** → **Tổng quan** → **⚙ Thiết lập hợp đồng & ngân sách**: loại hợp đồng, giá trị HĐ trước VAT, lợi nhuận mục tiêu, ngân sách 4 nhóm (và giai đoạn nếu muốn). Sửa ngân sách lần sau phải ghi lý do; bản gốc được giữ.
3. **Ghi chi phí**: nút **+** → số tiền → nhóm VL / NC / MTC / CPC → nội dung (gợi ý từ phiếu cũ) → Lưu. Mặc định: công ty chịu, đã dùng, đã trả đủ.
   - Chưa trả / trả một phần: chọn ở mục Thanh toán (có hạn thanh toán).
   - Vật tư chủ đầu tư cấp: "Bên chịu chi phí" → Chủ đầu tư cấp.
   - Đặt hàng chưa nhận / nhận chưa dùng: "Thêm chi tiết" → Tình trạng. Khi dùng: mở phiếu, đổi thành "Đã dùng". **Cùng một phiếu**, không ghi lại.
   - "⧉ Nhân bản phiếu gần nhất", 📷 ảnh chứng từ, "Lưu nháp".
4. **Tổ đội**: Giao khoán → "+ Nghiệm thu nội bộ" (chi phí) → "Trả tiền / tạm ứng" (dòng tiền).
5. **Thu chi & công nợ**: "− Trả tiền" (tự đối trừ khoản nợ, chọn được nhiều khoản), "+ Thu tiền chủ đầu tư". Đợt thanh toán / phát sinh bấm "Đã thu" ở màn tiến độ vẫn tự ghi như cũ.
6. Cuối tuần: **📈 Cập nhật chi phí còn lại** cho từng nhóm → có lợi nhuận dự báo.
7. Tất cả dự án: **Tổng quan** = màn hình giám đốc (lọc loại hợp đồng / trạng thái, công trình cảnh báo đỏ lên đầu). **Nhật ký chi phí → ⬇ Excel đối chiếu** cho kế toán.

## 6. Sao lưu và rollback

**Trước khi bật cho dữ liệu thật:** Cài đặt → **⬇ Xuất sao lưu** → giữ file `sao-luu-xay-dung-<ngày>.json` (máy tính + Drive).

| Cấp | Khi nào | Cách làm | Dữ liệu |
|---|---|---|---|
| 1 (ưu tiên) | Lỗi giao diện / số liệu | Cài đặt → tắt "Tài chính & chi phí" (hoặc **Tắt khẩn cấp**) | Giữ nguyên; màn Chi phí cũ quay lại và **không** đếm phiếu trả nợ / khoán / nháp / CĐT cấp |
| 2 | Lỗi nặng ở code | Revert PR (hoặc deploy lại `backup/stable-2026-12-02`) | Giữ nguyên trên máy chủ. Bản cũ **không hiểu** trường mới: tổng chi màn cũ sẽ cộng cả vật tư CĐT cấp / đơn chưa nhận (đã kiểm: 630,4 tr thay vì 580,4 tr). Bật lại bản mới thì số đúng trở lại |
| 3 | Dữ liệu sai hàng loạt | Cài đặt → **⬆ Nhập sao lưu** file đã xuất | Đã kiểm: bản cũ và bản mới đều nhập được file của bản mới, số liệu tài chính khớp 100% |

## 7. Hạn chế và việc còn lại

**Giai đoạn 2 (tự động hóa) — chưa làm**
- Danh sách công nhân, chấm công ngày / nửa ngày / giờ, tăng ca, ứng lương, tổng hợp lương tuần / tháng, cảnh báo trùng giờ.
- Phiếu đề nghị cấp vật tư dạng dữ liệu (Đề nghị → Duyệt → Đặt hàng), điều chuyển vật tư giữa công trình, trả hàng, hao hụt, định mức (cảnh báo 6). Hiện đặt hàng / tồn / đã dùng làm trên phiếu chi phí; chưa tách dùng một phần.
- Tạm ứng công trường cho giám sát và quyết toán (cảnh báo 10); số dư tiền mặt / ngân hàng đầu kỳ.
- Phân bổ chi phí quản lý chung công ty vào công trình (hiện theo dõi riêng, trừ ở lợi nhuận toàn công ty).
- Liên kết ngân sách mức 2 với mã công tác dự toán (hiện chỉ ghi mã trên phiếu); nhập ngân sách từ Excel.

**Giai đoạn 3 (kiểm soát) — chưa làm**
- Báo cáo tuần công trình / tháng công ty (PDF theo mẫu Hữu Nhân), biểu đồ dòng tiền theo tháng.
- **Vai trò Kế toán và Giám sát nhập chi phí hiện trường**: cần chạy thêm SQL trên Supabase (thêm vai trò `accountant`, cho `supervisor` ghi `costs` của công trình được giao nhưng không đọc giá vốn / lợi nhuận). Chưa viết vì cần chủ hệ thống chạy SQL trên project thật; hiện **chỉ chủ thầu** dùng module.
- "Chỉ kế toán không sửa ngân sách đã duyệt" cần tách quyền ở máy chủ (cùng đợt SQL trên).

**Hạn chế đã biết**
- Doanh thu nghiệm thu tự động chỉ có khi công trình có lịch thanh toán gắn mốc; nếu không, nhập tay trong Thiết lập.
- Giá vốn tương ứng phần đã nghiệm thu (M) là **ước tính** J × D / C.
- Một khoản chi chỉ có 1 tình trạng (đặt / tồn / dùng), chưa ghi dùng một phần.
- Trên máy chủ giả lập không có cập nhật tức thì; máy thật dùng kênh realtime của Supabase như các dữ liệu khác.

## 8. Tệp thay đổi

| Tệp | Thay đổi |
|---|---|
| `xaydung/finance.js` | **Mới** — toàn bộ module (bộ máy tính, cảnh báo, 5 màn hình, biểu mẫu, Excel) |
| `xaydung/app.js` | +1 hàm `ledgerOk`, 4 chỗ lọc: màn hình cũ chỉ đếm khoản thu / chi phí thật (bản ghi cũ: kết quả không đổi) |
| `xaydung/hnax-flags.js` | +1 cờ `enableCostControl` |
| `xaydung/index.html` | +1 thẻ script |
| `xaydung/style.css` | Thêm khối `.fin-*` |
| `xaydung/sw.js` | CACHE `qlxd-v38`, thêm `finance.js` |
| `docs/hn-cc/` | Tài liệu này, báo cáo kiểm thử, kịch bản kiểm thử |
