-- Hữu Nhân – Thiết kế đã chốt cho ĐỘI THI CÔNG (giám sát, cai thợ) của công trình được giao
-- Cách dùng: Supabase → SQL Editor → New query → dán toàn bộ file → Run. Chạy lại nhiều lần không sao.
-- Chỉ THÊM quyền đọc, không đổi / xóa quyền hiện có, không đụng dữ liệu. Gỡ: chạy đoạn cuối file (đang để dạng ghi chú).
--
-- Đội thi công thấy: phương án ĐÃ CHỐT của công trình được giao (ảnh phối cảnh, mặt bằng…, tệp bản vẽ đính kèm).
-- Đội thi công KHÔNG thấy: phương án khác, bản nháp, phiên bản cũ (chỉ nhận dòng báo "đã bỏ" để xóa khỏi máy).
-- Cần đã chạy crew.sql (dùng hàm crew_projects(), is_crew()).

-- 1. Bản xem rút gọn: phương án đang chốt; phương án khác / đã bỏ chốt / đã xóa → dòng "đã xóa" (không có nội dung)
create or replace view public.crew_design_v as
select id, kind,
  case when not deleted and data ->> 'status' = 'chosen' then data end as data,
  (deleted or coalesce(data ->> 'status', '') <> 'chosen') as deleted,
  updated_at
from public.records
where kind = 'design' and public.is_crew()
  and (data ->> 'projectId' = any (public.crew_projects()) or (deleted and data is null));
revoke all on public.crew_design_v from anon;
grant select on public.crew_design_v to authenticated;

-- 2. Tệp bản vẽ (thư mục f/) của phương án đã chốt: đội thi công được tải về xem (không sửa, không xóa)
create or replace function public.hn_design_file_ok(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.records
    where kind = 'design' and not deleted and data ->> 'status' = 'chosen'
      and data ->> 'projectId' = any (public.crew_projects())
      and data -> 'files' @> jsonb_build_array(jsonb_build_object('id', substr(path, 3)))
  );
$$;
revoke all on function public.hn_design_file_ok(text) from public, anon;
grant execute on function public.hn_design_file_ok(text) to authenticated;

drop policy if exists "hn design files read" on storage.objects;
create policy "hn design files read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and name like 'f/%' and public.is_crew() and public.hn_design_file_ok(name));

-- ===== GỠ BỎ =====
-- drop policy if exists "hn design files read" on storage.objects;
-- drop view if exists public.crew_design_v;
