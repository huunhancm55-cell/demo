# HN Architectural Experience — tài liệu quản lý

Kế hoạch triển khai thống nhất (hợp nhất prompt HN ARCHITECTURAL EXPERIENCE v1.0 + SAFE DEVELOPMENT & ROLLBACK PROTOCOL). Yêu cầu gốc đầy đủ: `.claude/skills/hn-architectural-experience/references/requirements.md`.

## Kế hoạch thống nhất

**Nguyên tắc tối cao:** bảo toàn dữ liệu và hoạt động hiện tại > hoàn thành tính năng mới. Mọi bước dưới đây đều qua các cổng an toàn.

| Bước | Giai đoạn | Cổng an toàn trước khi sang bước sau |
|---|---|---|
| 1 | **00 An toàn**: audit, khóa bản ổn định, sao lưu, môi trường thử, rollback | Sao lưu dữ liệu thật đã kiểm tra (chủ hệ thống) |
| 2 | **01 Cinematic PoC** (dữ liệu minh họa → nhà thật từ D5 / SketchUp) | Chủ hệ thống duyệt chất lượng hiệu ứng trên điện thoại thật |
| 3 | **02 Design Manager** sau cờ tính năng (mặc định tắt), kind `tours` chỉ metadata | Hồi quy toàn bộ đạt; rollback cấp 1 thử được |
| 4 | **03 Bảo mật & link** trên Supabase staging: bucket riêng tư, Edge Function, token / PIN hash, hạn, thu hồi | Checklist bảo mật đạt; thử truy cập trái phép thất bại đúng như mong đợi |
| 5 | **04 Client Portal**: nâng cấp xem.html, giữ link cũ | Link cũ vẫn chạy; kiểm thử Zalo / iPhone |
| 6 | **05 Góp ý & duyệt**, phiên bản không ghi đè | Xác nhận lưu đúng revision |
| 7 | **06 Higgsfield** qua adapter | Chủ hệ thống duyệt mức trần chi phí |
| 8 | **07 SketchUp / D5** exporter | Không phá mô hình gốc (làm trên bản sao) |
| 9 | **08 Thiết kế ↔ thi công** | — |
| — | **Triển khai production** | DEPLOYMENT.md: đủ điều kiện + phê duyệt; bật cho 1 dự án thử |

## Tài liệu
- [PROGRESS.md](PROGRESS.md): đang ở đâu, việc tiếp theo, việc chờ.
- [AUDIT.md](AUDIT.md) · [BACKUP.md](BACKUP.md) · [DEVELOPMENT.md](DEVELOPMENT.md) · [MIGRATION.md](MIGRATION.md)
- [TEST_REPORT.md](TEST_REPORT.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [ROLLBACK.md](ROLLBACK.md) · [CHANGELOG.md](CHANGELOG.md)
