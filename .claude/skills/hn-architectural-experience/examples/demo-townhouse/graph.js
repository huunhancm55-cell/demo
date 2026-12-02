// Camera Graph của nhà MINH HỌA: điểm nhìn (scene) + tuyến chuyển tiếp đi theo giao thông thực tế
const FL2 = 3.75, EYE = 1.55;
exports.scenes = {
  EXT_01: { title: 'Toàn cảnh mặt tiền', floor: 'EXT', room: 'street', p: [-5.5, 1.7, 15.5], t: [2.6, 3.6, -1], fov: 55 },
  EXT_02: { title: 'Lối vào chính', floor: 'EXT', room: 'entrance', p: [1.9, 1.6, 5.2], t: [1.9, 2.0, -3], fov: 62 },
  GF_01: { title: 'Phòng khách', floor: 'GF', room: 'living', p: [3.1, EYE, -0.9], t: [0.6, 0.9, -4.6], fov: 66 },
  GF_02: { title: 'Phòng ăn – bếp', floor: 'GF', room: 'kitchen', p: [3.2, EYE, -7.2], t: [1.2, 0.9, -15], fov: 66 },
  GF_03: { title: 'Cầu thang', floor: 'GF', room: 'stair', p: [4.35, EYE, -3.9], t: [4.35, 2.6, -11], fov: 66 },
  F1_00: { title: 'Sảnh lầu 1', floor: 'F1', room: 'hall', p: [3.35, FL2 + EYE, -11.9], t: [3.35, FL2 + 1.2, -5], fov: 66 },
  F1_01: { title: 'Phòng ngủ chính', floor: 'F1', room: 'bedroom', p: [3.1, FL2 + EYE, -5.4], t: [0.6, FL2 + 0.6, -2.4], fov: 68 },
};
// path: các điểm trung gian (vị trí, điểm nhìn) giữa hai scene; dur: giây
exports.transitions = [
  { id: 'T01', from: 'EXT_01', to: 'EXT_02', kind: 'Exterior Approach', dur: 5, path: [[[-3.2, 1.75, 11.5], [2.2, 3.0, -1]], [[0.4, 1.65, 8.2], [2.0, 2.4, -2]]] },
  { id: 'T02', from: 'EXT_02', to: 'GF_01', kind: 'Entrance Transition', dur: 5, path: [[[1.9, 1.6, 2.6], [1.9, 1.7, -4]], [[1.95, 1.58, 0.3], [1.6, 1.4, -5]], [[2.5, 1.55, -0.6], [1.0, 1.0, -5]]] },
  { id: 'T03', from: 'GF_01', to: 'GF_02', kind: 'Interior Walkthrough', dur: 4.5, path: [[[2.9, 1.55, -2.6], [2.0, 1.1, -9]], [[3.1, 1.55, -5.2], [1.7, 1.0, -13]]] },
  { id: 'T04', from: 'GF_01', to: 'GF_03', kind: 'Interior Walkthrough', dur: 3.5, path: [[[3.6, 1.55, -1.9], [3.6, 1.6, -8]]] },
  { id: 'T05', from: 'GF_02', to: 'GF_03', kind: 'Interior Walkthrough', dur: 4.5, path: [[[3.0, 1.55, -5.6], [3.5, 1.5, 2]], [[3.6, 1.55, -3.4], [4.6, 1.8, 1]], [[4.2, 1.55, -3.0], [4.4, 2.2, -8]]] },
  { id: 'T06', from: 'GF_03', to: 'F1_00', kind: 'Staircase Transition', dur: 6, path: [[[4.35, EYE, -5.6], [4.35, 2.4, -11]], [[4.35, EYE + 1.25, -7.7], [4.35, 3.6, -13]], [[4.35, EYE + 2.5, -9.4], [4.35, FL2 + 1.4, -14]], [[4.35, FL2 + EYE, -11.4], [3.0, FL2 + 1.3, -12.6]], [[3.6, FL2 + EYE, -12.1], [3.2, FL2 + 1.3, -8]]] },
  { id: 'T07', from: 'F1_00', to: 'F1_01', kind: 'Room Entry', dur: 4.5, path: [[[3.35, FL2 + EYE, -9.4], [3.35, FL2 + 1.2, -3]], [[3.35, FL2 + EYE, -6.9], [3.2, FL2 + 1.1, -2]], [[3.3, FL2 + EYE, -6.0], [1.5, FL2 + 0.8, -2.2]]] },
  { id: 'T08', from: 'EXT_02', to: 'EXT_02N', kind: 'Day-to-Night', dur: 4, light: [0, 1], path: [] },
];
exports.scenes.EXT_02N = { ...exports.scenes.EXT_02, title: 'Lối vào chính – ban đêm', night: 1 };
// Hotspot: điểm 3D trong mô hình → chiếu qua camera của scene ra tọa độ chuẩn hóa trên ảnh (0..1)
const F = FL2;
exports.hotspots = {
  EXT_01: [{ to: 'EXT_02', at: [1.9, 1.4, 0], label: 'Lối vào' }, { info: 'facade', at: [2.5, 5.6, 1.2], label: 'Lam gỗ mặt tiền' }],
  EXT_02: [{ to: 'GF_01', at: [1.9, 1.2, -2.5], label: 'Vào nhà' }, { info: 'door', at: [2.95, 1.9, -0.6], label: 'Cửa chính' }],
  GF_01: [{ to: 'GF_02', at: [2.0, 1.1, -10.5], label: 'Phòng ăn – bếp' }, { to: 'GF_03', at: [4.35, 1.3, -6.8], label: 'Cầu thang' }, { info: 'sofa', at: [1.0, 0.75, -5.0], label: 'Sofa phòng khách' }, { info: 'floor', at: [2.2, 0.16, -2.6], label: 'Sàn gỗ' }],
  GF_02: [{ info: 'counter', at: [1.5, 1.0, -15.5], label: 'Mặt bếp' }, { info: 'island', at: [2.4, 1.0, -12.3], label: 'Đảo bếp' }],
  GF_03: [{ to: 'F1_00', at: [4.35, 2.3, -9.2], label: 'Lên lầu 1' }, { to: 'GF_02', at: [2.2, 1.0, -9.0], label: 'Phòng ăn – bếp' }, { info: 'stair', at: [4.35, 0.9, -6.6], label: 'Bậc thang gỗ' }],
  F1_00: [{ to: 'F1_01', at: [3.35, F + 1.1, -6.5], label: 'Phòng ngủ chính' }, { to: 'GF_03', at: [4.3, F + 0.45, -8.6], label: 'Xuống tầng trệt' }],
  F1_01: [{ info: 'bed', at: [1.2, F + 0.65, -3.2], label: 'Giường ngủ' }, { info: 'balcony', at: [2.6, F + 1.6, -0.2], label: 'Cửa ra ban công' }],
  EXT_02N: [{ to: 'GF_01', at: [1.9, 1.2, -2.5], label: 'Vào nhà' }],
};
exports.info = {
  facade: 'Lam gỗ đứng che nắng tầng lầu, khung thép sơn tĩnh điện màu xám đen.',
  door: 'Cửa đi 2 cánh mở vào, khung nhôm, kính cường lực; ô kính cố định bên phải.',
  sofa: 'Sofa chữ L bọc vải xám ấm, gối tựa xanh than.',
  floor: 'Sàn gỗ kỹ thuật màu óc chó, lát dọc theo chiều sâu nhà.',
  counter: 'Tủ bếp dưới chữ L màu xanh xám, mặt đá trắng; tủ trên cùng màu.',
  island: 'Đảo bếp mặt gỗ, viền đá trắng — vừa nấu vừa ăn sáng.',
  stair: 'Thang thẳng 21 bậc gỗ, cao bậc ≈ 179 mm, lan can thép sơn đen.',
  bed: 'Giường 1m8, đầu giường gỗ ốp tường.',
  balcony: 'Cửa kính trượt ra ban công đua 1,2 m, lan can kính.',
};
exports.floors = [['EXT', 'Ngoại thất'], ['GF', 'Tầng trệt'], ['F1', 'Lầu 1']];
exports.guided = ['EXT_01', 'EXT_02', 'GF_01', 'GF_02', 'GF_03', 'F1_00', 'F1_01'];
