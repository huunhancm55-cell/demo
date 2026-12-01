# CHANGELOG — HN Architectural Experience

## [GĐ 00 + 01] 01/12/2026 — nhánh `feature/hn-architectural-experience`

### Thêm
- `docs/hn-ax/`: AUDIT, BACKUP, DEVELOPMENT, MIGRATION, TEST_REPORT, DEPLOYMENT, ROLLBACK, CHANGELOG, PROGRESS.
- `.claude/skills/hn-architectural-experience/`: SKILL.md, `references/` (requirements hợp nhất + 8 tài liệu), `templates/` (6 JSON), `scripts/` (render-illustrative-tour, build-manifest, qc-transitions, render.html), `examples/demo-townhouse/graph.js`, `prompts/`, `quality-check/` (phiếu duyệt bằng mắt, 2 bài kiểm thử Playwright).
- `xaydung/tour/`: `tour-graph.js`, `tour-player.js`, `tour.css`, `demo.html`, `demo/` (tour.json + 8 keyframe WebP + thumbnail + 16 video MP4 / WebM — **dữ liệu minh họa**).

### Sửa (điểm tích hợp, không đổi hành vi cũ)
- `xaydung/sw.js`: không chặn / không cache các yêu cầu trong `tour/` (video lớn, Range request). Mọi yêu cầu khác giữ nguyên network-first như cũ.

### Không đổi
- Không sửa `app.js`, `sync.js`, `share.js`, `xem.*`, `progress.js`, SQL, dữ liệu Supabase. Không có migration.

### Rollback
- Bỏ nhánh feature (không merge), hoặc `git revert` commit tương ứng. Production (`main` = `44ea19c`) chưa bị ảnh hưởng.
