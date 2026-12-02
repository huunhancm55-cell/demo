# HN COST CONTROL v1.0 — Tài chính & chi phí công trình

Nhánh phát triển: `feature/hn-cost-control` · Mốc ổn định trước nâng cấp: `backup/stable-2026-12-02` (= `main` d97aa46)
Trạng thái: GĐ 0 + 1 (PR #32) và GĐ 2.1–2.4 (PR #33, đã chạy `attend.sql`) **đã lên app**. **GĐ 2.5–2.7 + GĐ 3 xong, đã kiểm thử, chờ merge** (cần chạy thêm `supabase/fieldops.sql`). Kế hoạch: `PHASE2_PLAN.md`.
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

| Workers (GĐ 2) | **loại bản ghi mới `workers`**: tên, tổ, `inSub` (thuộc tổ khoán), `projects[]` — không có tiền | Giám sát đọc được người thuộc công trình được giao; chỉ thêm mới, không sửa |
| Đơn giá công (GĐ 2) | `S.settings.fin.rates[workerId] = [{from, day}]` | Cài đặt: chỉ chủ thầu đọc. Đơn giá đầu tiên áp dụng mọi ngày; đổi giá chọn ngày áp dụng |
| Attendance (GĐ 2) | **loại bản ghi mới `attend`**, mã cố định `att_<ngày>_<công trình>_<người>`: `u` day/half/hour/off, `h`, `ot`, `by`, `ok` | Chủ thầu chấm = xác nhận luôn; giám sát chấm → chủ thầu "Xác nhận bảng công tuần" mới tính chi phí |
| Lương (GĐ 2) | bản ghi `pay` đối trừ `w:<người>@<công trình>` (mỗi công trình một bản ghi) | Ứng lương = trả trước; trả lương = đối trừ nợ lương; không thêm chi phí |

Hai loại bản ghi mới: máy dùng bản cũ bỏ qua; giám sát chỉ đồng bộ khi máy chủ đã chạy `supabase/attend.sql`, đẩy riêng nên máy chủ từ chối cũng không ảnh hưởng tiến độ / nhật ký.
| Đề nghị của giám sát (GĐ 2.5) | **loại bản ghi mới `freq`**: `kind` mat (items[]) / cost (amount, vendor, fromAdv), `photos`, `status` req / done / rej, `ans`, `costIds` | Chưa phải chi phí. Duyệt → phiếu chi có `freqId`. Giám sát chỉ sửa khi còn "Chờ duyệt" (máy chủ chặn) |
| Thao tác vật tư (GĐ 2.5) | tách phiếu: `splitOf`, `xferFrom`, `loss`; trả hàng = giảm phiếu + `hist` | Tổng số lượng / tiền luôn bảo toàn, không cộng trùng |
| Định mức, ngân sách mã công tác (GĐ 2.5) | `p.fin.norms[{name, qty, unit}]`, `p.fin.codes[{code, name, grp, amount}]` | Dán thẳng từ Excel |
| Tạm ứng công trường (GĐ 2.6) | `pay` + `adv:'site'`, quyết toán = `allocs` vào khoản chi, hoàn ứng = `back[]` | Tạm ứng là dòng tiền, chưa phải chi phí |
| Phân bổ chi phí chung (GĐ 3) | `costs` `type:'oh'`, `lines[{pid, amount}]` | Công trình cộng vào CPC; toàn công ty chỉ trừ phần chưa phân bổ |
| Số dư quỹ (GĐ 3) | `S.settings.fin.open {date, cash, bank}` | |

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

Đủ 11 cảnh báo theo yêu cầu: (1) thực tế + cam kết vượt ngân sách (tổng và từng nhóm) · (2) dùng ≥ 80% ngân sách (chỉnh ngưỡng: `S.settings.fin.warnPct`) · (3) lợi nhuận dự báo < mục tiêu · (4) chi phí dự báo > doanh thu · (5) vượt ngân sách giai đoạn · (7) nghi nhập trùng · (8) phát sinh chưa duyệt · (9) nợ quá hạn · (11) dự báo lâu chưa cập nhật (`staleDays`, mặc định 14 ngày) · (6) vật tư vượt định mức · (10) tạm ứng công trường quá hạn chưa quyết toán. Thêm: vượt ngân sách mã công tác, đợt thanh toán đến hạn chưa thu, đề nghị chờ duyệt, chấm công > 1,5 công hoặc > 12 giờ / ngày, chưa có đơn giá, công chưa xác nhận, dự báo còn lại < phần đã cam kết.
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

## 5c. Giám sát đề nghị vật tư / chi phí hiện trường + vai trò Kế toán (một lần, sau khi merge GĐ 2.5–3)
1. Supabase → SQL Editor → New query → dán `supabase/fieldops.sql` → **Run**. Chỉ thêm quyền, cuối file có lệnh gỡ.
2. Giám sát kéo làm mới → thẻ công trình có **📦 Đề nghị vật tư**, **🧾 Chi phí hiện trường**, **Đã gửi**.
3. Kế toán: Cài đặt → Giám sát & cai thợ → thêm tài khoản, vai trò **Kế toán**. Kế toán thấy Hôm nay / Tài chính / Hồ sơ / Cài đặt; nhập chứng từ, thu chi, công nợ, chấm công, trả lương, xuất báo cáo; **không** sửa dự án, hợp đồng, ngân sách, dự báo, đơn giá công, cài đặt (máy chủ chặn).

## 5d. Dùng các phần mới
- **Đề nghị** (Tài chính → Đề nghị): vật tư → "Duyệt & đặt hàng" (nhập đơn giá, nhà cung cấp, tình trạng); chi phí hiện trường → "Duyệt & ghi chi phí" (trừ tạm ứng / công ty đã trả / chưa trả). Từ chối có lý do, giám sát thấy.
- **Vật tư**: mở phiếu vật tư đã xác nhận → nút **Vật tư ▾**: dùng một phần, điều chuyển, trả hàng, hao hụt.
- **Định mức / mã công tác**: Thiết lập hợp đồng & ngân sách → dán từ Excel.
- **Tạm ứng công trường** (Thu chi & công nợ): + Tạm ứng → Quyết toán (chọn khoản chi trả bằng tiền ứng) → Hoàn ứng phần thừa.
- **Đối chiếu thanh toán**: Tổng quan công trình → bảng đợt thanh toán / nghiệm thu / đã thu.
- **Tổng quan công ty**: biểu đồ dòng tiền 6 tháng, số dư tiền mặt / ngân hàng (nhập số dư đầu kỳ), phân bổ chi phí chung.
- **Báo cáo**: tuần công trình / tháng công ty → xem, **In / lưu PDF** (hộp thoại in → Lưu thành PDF), **Excel**.

## 6. Sao lưu và rollback

**Trước khi bật cho dữ liệu thật:** Cài đặt → **⬇ Xuất sao lưu** → giữ file `sao-luu-xay-dung-<ngày>.json` (máy tính + Drive).

| Cấp | Khi nào | Cách làm | Dữ liệu |
|---|---|---|---|
| 1 (ưu tiên) | Lỗi giao diện / số liệu | Cài đặt → tắt "Tài chính & chi phí" (hoặc **Tắt khẩn cấp**) | Giữ nguyên; màn Chi phí cũ quay lại và **không** đếm phiếu trả nợ / khoán / nháp / CĐT cấp |
| 2 | Lỗi nặng ở code | Revert PR (hoặc deploy lại `backup/stable-2026-12-02`) | Giữ nguyên trên máy chủ. Bản cũ **không hiểu** trường mới: tổng chi màn cũ sẽ cộng cả vật tư CĐT cấp / đơn chưa nhận (đã kiểm: 630,4 tr thay vì 580,4 tr). Bật lại bản mới thì số đúng trở lại |
| 3 | Dữ liệu sai hàng loạt | Cài đặt → **⬆ Nhập sao lưu** file đã xuất | Đã kiểm: bản cũ và bản mới đều nhập được file của bản mới, số liệu tài chính khớp 100% |

## 7. Hạn chế và việc còn lại

**Đã làm đủ GĐ 2 và GĐ 3** theo yêu cầu. Những điểm làm khác hoặc còn giới hạn:
- Lương tổng hợp theo tuần trên màn hình; theo tháng nằm trong báo cáo tháng (xem / in / Excel).
- Nhập ngân sách từ Excel bằng cách **dán** (sao chép vùng ô trong Excel → dán), chưa đọc trực tiếp file .xlsx.
- Báo cáo PDF qua hộp thoại in của trình duyệt (chọn "Lưu thành PDF").
- Người thuộc tổ khoán: không tính tiền công, hiện "trong giá khoán" ở bảng lương; không có cảnh báo riêng (tránh báo mãi một việc đúng).
- Kế toán không thêm công nhân / sửa đơn giá công (đơn giá nằm trong cài đặt chủ thầu).
- Ảnh chi phí hiện trường nằm trên đề nghị (xem ở tab Đề nghị), không chép sang Hồ sơ.

**Hạn chế đã biết**
- Doanh thu nghiệm thu tự động chỉ có khi công trình có lịch thanh toán gắn mốc; nếu không, nhập tay trong Thiết lập.
- Giá vốn tương ứng phần đã nghiệm thu (M) là **ước tính** J × D / C.
- Một khoản chi chỉ có 1 tình trạng (đặt / tồn / dùng), chưa ghi dùng một phần.
- Trên máy chủ giả lập không có cập nhật tức thì; máy thật dùng kênh realtime của Supabase như các dữ liệu khác.

## 5b. Bật giám sát chấm công (một lần, sau khi merge GĐ 2)
1. supabase.com → mở project của app → **SQL Editor** → **New query**.
2. Mở file `supabase/attend.sql` trên GitHub → nút **Copy raw file** → dán vào ô SQL → **Run**. Báo "Success" là xong. Chạy lại không sao.
3. Giám sát mở app, kéo làm mới → ở thẻ công trình được giao có nút **👷 Chấm công**.
4. Gỡ (tắt chấm công của giám sát, dữ liệu giữ nguyên): chạy 4 dòng ở cuối file (bỏ dấu `--`).
Chưa chạy SQL: giám sát không thấy nút chấm công, mọi thứ khác như cũ; chủ thầu vẫn tự chấm công được.

## 8. Tệp thay đổi

| Tệp | Thay đổi |
|---|---|
| `xaydung/finance.js` | **Mới** — toàn bộ module (bộ máy tính, cảnh báo, 5 màn hình, biểu mẫu, Excel) |
| `xaydung/app.js` | +1 hàm `ledgerOk`, 4 chỗ lọc: màn hình cũ chỉ đếm khoản thu / chi phí thật (bản ghi cũ: kết quả không đổi) |
| `xaydung/hnax-flags.js` | +1 cờ `enableCostControl` |
| `xaydung/index.html` | +1 thẻ script |
| `xaydung/style.css` | Thêm khối `.fin-*` |
| `xaydung/sw.js` | CACHE `qlxd-v38`, thêm `finance.js` |
| `xaydung/attend.js` | **Mới (GĐ 2)** — công nhân, đơn giá, chấm công (chủ thầu + giám sát), lương tuần, ứng / trả lương |
| `xaydung/sync.js` (GĐ 2) | +2 loại bản ghi `attend`, `workers`; giám sát đồng bộ 2 loại này khi máy chủ cho phép (hỏi hàm `hn_attend_on`), đẩy riêng, chỉ thêm công nhân mới |
| `supabase/attend.sql` (GĐ 2) | **Mới** — quyền giám sát chấm công (chỉ thêm quyền, có lệnh gỡ) |
| `xaydung/finops.js` (GĐ 2.5–3) | **Mới** — đề nghị giám sát, thao tác vật tư, tạm ứng công trường, đối chiếu thanh toán, cảnh báo bổ sung, phân bổ chi phí chung, số dư quỹ, biểu đồ dòng tiền, báo cáo tuần / tháng |
| `supabase/fieldops.sql` (GĐ 2.5–3) | **Mới** — quyền đề nghị của giám sát + vai trò kế toán (chỉ thêm quyền, có lệnh gỡ) |
| `xaydung/sync.js`, `app.js`, `crew.js` (GĐ 3) | Loại bản ghi `freq`; vai trò kế toán (chỉ đẩy loại được ghi, không dọn tệp); tab và quyền thao tác của kế toán |
| `docs/hn-cc/` | Tài liệu này, báo cáo kiểm thử, kịch bản kiểm thử |
