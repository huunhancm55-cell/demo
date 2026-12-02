# DEVELOPMENT — Môi trường, nhánh, cờ tính năng

## Ba môi trường

| Môi trường | Origin | Database / Storage | Dùng cho |
|---|---|---|---|
| **Production** | `huunhancm55-cell.github.io/demo/xaydung/` (nhánh `main`) | Supabase `kecljgutfoudppclytxi` (thật) | Công ty đang dùng. **Không thử nghiệm ở đây.** |
| **Development** (đã có) | `localhost` trong phiên Claude Code | Không Supabase thật: IndexedDB của trình duyệt kiểm thử + máy chủ giả lập `mock-supabase.js` | Lập trình, kiểm thử tự động Playwright |
| **Staging xem trước** (đã có) | Trang Artifact riêng tư trên claude.ai (origin khác hẳn app) | Không kết nối database nào; chỉ tài nguyên minh họa | Anh xem thử bản trình diễn trên điện thoại |
| **Staging đầy đủ** (cần anh tạo) | Repo GitHub riêng `hn-staging` (Pages) hoặc Netlify/Cloudflare Pages | **Supabase project thứ hai** (gói miễn phí) | Thử SQL migration, link khách v2, khôi phục dữ liệu |

Staging dùng origin khác nên **IndexedDB / localStorage không chung với production**. Trong cùng origin (giai đoạn tích hợp), module mới dùng namespace riêng: DB `hnax`, khóa `hnax-*`.

### Tạo staging đầy đủ (khi tới giai đoạn 03 — bảo mật & link khách)
1. supabase.com → New project `huunhan-staging` (Free).
2. SQL Editor: chạy lần lượt `supabase/setup.sql`, `share.sql`, `crew.sql`, `requests.sql`, rồi các file migration mới trong `supabase/hnax/`.
3. Tạo repo `hn-staging` (riêng tư nếu gói GitHub cho phép Pages riêng tư; không thì công khai nhưng chỉ chứa dữ liệu minh họa) → bật Pages.
4. Gửi em Project URL + publishable key của **staging** (không phải service-role). Em đặt `config.js` của staging trỏ tới đó.
Em không tự tạo được project Supabase hay repo mới từ phiên làm việc này.

## Nhánh

- `main` — production. Chỉ merge khi anh phê duyệt.
- `backup/stable-2026-12-01` — bản ổn định, **không sửa**.
- `feature/hn-architectural-experience` — toàn bộ phát triển HN-AX. Không merge vào `main` khi chưa qua DEPLOYMENT.md.
- `claude/construction-project-management-app-szd8xz` — nhánh sửa lỗi / tính năng nhỏ của app quản lý (luồng cũ, PR như trước).

## Cấu trúc mã (đề xuất, giữ ít file)

```
xaydung/tour/             Cinematic Tour Engine — độc lập, không phụ thuộc app.js
  tour-player.js          state machine, double buffer, hotspot, guided/interactive
  tour-graph.js           đồ thị camera, tìm đường BFS
  tour.css                giao diện trình diễn
  demo.html               bản chạy thử với dữ liệu MINH HỌA
  demo/                   keyframe .webp + video .mp4/.webm minh họa
xaydung/hnax-flags.js     (giai đoạn 02) cờ tính năng
xaydung/design.js         (giai đoạn 02) Design Manager trong app
supabase/hnax/            (giai đoạn 03) migration mới: chỉ THÊM bảng / bucket / function
.claude/skills/hn-architectural-experience/   Claude Skill: quy trình, template, script dựng/kiểm tra
docs/hn-ax/               tài liệu quản lý (file này)
```

## Cờ tính năng (giai đoạn 02)

```js
// xaydung/hnax-flags.js — mặc định TẤT CẢ tắt
const HNAX_DEFAULT = { killSwitch: false, enableDesignManager: false, enableCinematicTour: false, enableClientPortalV2: false,
  enableDesignFeedback: false, enableHiggsfield: false, enableSketchUpIntegration: false, pilotProjects: [] };
// Nguồn: S.settings.hnax (đồng bộ qua máy chủ, chỉ chủ thầu sửa) → hnaxOn('enableCinematicTour', projectId)
// killSwitch = true ⇒ mọi cờ coi như tắt. Chỉ bật cho dự án trong pilotProjects.
```
Phía máy chủ (Edge Function link khách v2) đọc cùng cờ từ bản ghi `settings` để từ chối phục vụ khi tắt.

## Chạy và kiểm thử

```bash
# app quản lý
cd xaydung && python3 -m http.server 8765        # http://localhost:8765/index.html
# bản trình diễn minh họa
open http://localhost:8765/tour/demo.html
# dựng lại tài nguyên minh họa (cần node, playwright, ffmpeg)
node .claude/skills/hn-architectural-experience/scripts/render-illustrative-tour.js
```
Kiểm thử hồi quy: bộ Playwright t…t31 (danh sách trong TEST_REPORT.md).

## Chi phí AI

Không gọi Higgsfield hay dịch vụ AI trả phí khi chưa có phê duyệt bằng văn bản, kèm số credit tối đa. Tài nguyên minh họa hiện tại dựng từ mô hình 3D trong máy (0 đồng).
