-- Hữu Nhân – Tài chính & chi phí, giai đoạn 2: GIÁM SÁT CHẤM CÔNG tại công trình được giao
-- Cách dùng: Supabase → SQL Editor → New query → dán toàn bộ file này → Run. Chạy lại nhiều lần không sao.
-- Chỉ THÊM quyền mới, không đổi / xóa quyền hiện có, không đụng dữ liệu.
--
-- Giám sát được:  đọc / ghi bảng chấm công (kind 'attend') của công trình được giao, khi bảng công CHƯA được chủ thầu xác nhận;
--                 xem danh sách công nhân (kind 'workers': tên, tổ — KHÔNG có đơn giá) của công trình được giao; thêm công nhân mới.
-- Giám sát KHÔNG được: xem đơn giá công, tiền lương, chi phí, ngân sách (đơn giá nằm trong cài đặt của chủ thầu).
--
-- GỠ BỎ (tắt chấm công của giám sát, dữ liệu vẫn giữ): chạy đoạn cuối file (đang để dạng ghi chú).

create or replace function public.is_supervisor() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'supervisor'
  );
$$;
revoke all on function public.is_supervisor() from public, anon;
grant execute on function public.is_supervisor() to authenticated;

-- App hỏi hàm này để biết máy chủ đã cho phép giám sát chấm công chưa
create or replace function public.hn_attend_on() returns boolean
language sql stable as $$ select true $$;
revoke all on function public.hn_attend_on() from public, anon;
grant execute on function public.hn_attend_on() to authenticated;

-- Công nhân có ít nhất một công trình nằm trong danh sách được giao
create or replace function public.hn_worker_mine(d jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from jsonb_array_elements_text(coalesce(d -> 'projects', '[]'::jsonb)) x where x = any (public.crew_projects()));
$$;
revoke all on function public.hn_worker_mine(jsonb) from public, anon;
grant execute on function public.hn_worker_mine(jsonb) to authenticated;

drop policy if exists "hn attend read" on public.records;
create policy "hn attend read" on public.records for select to authenticated
  using (public.is_supervisor() and (
    (kind = 'attend' and data ->> 'projectId' = any (public.crew_projects()))
    or (kind = 'workers' and public.hn_worker_mine(data))));

drop policy if exists "hn attend insert" on public.records;
create policy "hn attend insert" on public.records for insert to authenticated
  with check (public.is_supervisor() and not deleted and (
    (kind = 'attend' and data ->> 'projectId' = any (public.crew_projects()) and not (data ? 'ok'))
    or (kind = 'workers' and public.hn_worker_mine(data))));

-- Sửa công: chỉ khi chủ thầu chưa xác nhận (dòng cũ và dòng mới đều chưa có "ok"). Danh sách công nhân: giám sát không sửa được.
drop policy if exists "hn attend update" on public.records;
create policy "hn attend update" on public.records for update to authenticated
  using (public.is_supervisor() and kind = 'attend' and data ->> 'projectId' = any (public.crew_projects()) and not (data ? 'ok'))
  with check (public.is_supervisor() and kind = 'attend' and not deleted and data ->> 'projectId' = any (public.crew_projects()) and not (data ? 'ok'));

-- ===== GỠ BỎ =====
-- drop policy if exists "hn attend read" on public.records;
-- drop policy if exists "hn attend insert" on public.records;
-- drop policy if exists "hn attend update" on public.records;
-- drop function if exists public.hn_attend_on();
