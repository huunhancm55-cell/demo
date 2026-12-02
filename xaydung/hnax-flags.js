'use strict';
/* HN Architectural Experience — cờ tính năng. MẶC ĐỊNH TẤT CẢ TẮT.
   Lưu trong S.settings.hnax (đồng bộ qua máy chủ như các cài đặt khác), chỉ chủ thầu bật / tắt.
   killSwitch = tắt khẩn cấp: mọi cờ coi như tắt, chức năng cũ chạy bình thường. */
const HNAX_FLAGS = [
  ['enableCostControl', 'Tài chính & chi phí', 'Ngân sách, nhật ký chi phí, tổ đội, công nợ, lãi / lỗ dự báo từng công trình (chỉ chủ thầu)', true],
  ['enableDesignManager', 'Thiết kế & Trình diễn', 'Phương án, mặt bằng, phối cảnh, hồ sơ theo dự án; chốt phương án; trình diễn toàn màn hình (chỉ chủ thầu)', true],
  ['enableCinematicTour', 'Tham quan điện ảnh', 'Video chuyển cảnh giữa các phòng', false],
  ['enableClientPortalV2', 'Cổng khách hàng mới', 'Link khách có PIN, thời hạn, chọn nội dung', false],
  ['enableDesignFeedback', 'Góp ý & duyệt thiết kế', 'Khách góp ý theo phòng, xác nhận phương án', false],
  ['enableHiggsfield', 'Tạo video bằng AI', 'Tốn phí — cần duyệt mức chi', false],
  ['enableSketchUpIntegration', 'Kết nối SketchUp / D5', 'Xuất camera, ảnh từ mô hình', false],
];
const hnaxFlags = () => (S.settings && S.settings.hnax) || {};
const hnaxOn = k => { const f = hnaxFlags(); return !f.killSwitch && !!f[k]; };
// Thẻ trong Cài đặt (chỉ chủ thầu)
function hnaxCardHTML() {
  if (typeof isCrew === 'function' && isCrew()) return '';
  const f = hnaxFlags(), any = HNAX_FLAGS.some(([k]) => f[k]);
  return `<details class="card" id="hnaxCard"${any ? ' open' : ''}><summary class="bold">Tính năng thử nghiệm <span class="small muted" style="font-weight:400">(mặc định tắt)</span></summary>
    <p class="small muted mt">Bật để dùng thử. Tắt lúc nào cũng được, dữ liệu vẫn giữ nguyên; các chức năng quản lý hiện có không bị ảnh hưởng.</p>
    ${HNAX_FLAGS.map(([k, name, note, ready]) => `<label class="chk row between hnax-row${ready ? '' : ' off'}" style="gap:12px"><span><b>${name}</b>${ready ? '' : ' <span class="badge">sắp có</span>'}<br><span class="small muted">${note}</span></span><input type="checkbox" data-act="hnaxFlag" data-id="${k}"${f[k] ? ' checked' : ''}${ready ? '' : ' disabled'}></label>`).join('')}
    <label class="chk row between hnax-row hnax-kill" style="gap:12px"><span><b>Tắt khẩn cấp toàn bộ tính năng thử nghiệm</b><br><span class="small muted">Dùng khi có sự cố: mọi tính năng ở trên ngừng ngay trên tất cả các máy.</span></span><input type="checkbox" data-act="hnaxFlag" data-id="killSwitch"${f.killSwitch ? ' checked' : ''}></label>
  </details>`;
}
if (typeof ACT !== 'undefined') Object.assign(ACT, {
  hnaxFlag: (d, el) => {
    if (typeof isCrew === 'function' && isCrew()) return;
    S.settings.hnax = { ...hnaxFlags(), [d.id]: !!el.checked };
    save(); render();
    toast(d.id === 'killSwitch' ? (el.checked ? 'Đã tắt khẩn cấp các tính năng thử nghiệm' : 'Đã bỏ tắt khẩn cấp') : `${el.checked ? 'Đã bật' : 'Đã tắt'}: ${(HNAX_FLAGS.find(x => x[0] === d.id) || [, d.id])[1]}`);
  },
});
