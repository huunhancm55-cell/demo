-- Hữu Nhân – Tài chính & chi phí, giai đoạn 2.5 + 3:
--   A. GIÁM SÁT: đề nghị cấp vật tư + ghi chi phí hiện trường (kèm ảnh chứng từ) cho công trình được giao
--   B. vai trò KẾ TOÁN: xem toàn bộ, nhập chứng từ / thu chi / công nợ / chấm công / lương; KHÔNG sửa dự án, hợp đồng, ngân sách, cài đặt
-- Cách dùng: Supabase → SQL Editor → New query → dán toàn bộ file → Run. Chạy lại nhiều lần không sao.
-- Chỉ THÊM quyền mới, không đổi / xóa quyền hiện có, không đụng dữ liệu. Gỡ: chạy đoạn cuối file (đang để dạng ghi chú).
-- Cần đã chạy crew.sql (có sẵn) — file này dùng các hàm crew_projects(), is_supervisor() trong đó.

-- ===== A. Đề nghị của giám sát (kind 'freq') =====
create or replace function public.hn_field_on() returns boolean language sql stable as $$ select true $$;
revoke all on function public.hn_field_on() from public, anon;
grant execute on function public.hn_field_on() to authenticated;

drop policy if exists "hn freq read" on public.records;
create policy "hn freq read" on public.records for select to authenticated
  using (public.is_supervisor() and kind = 'freq' and data ->> 'projectId' = any (public.crew_projects()));
-- Gửi đề nghị mới / sửa khi chủ thầu CHƯA xử lý (status = 'req')
drop policy if exists "hn freq insert" on public.records;
create policy "hn freq insert" on public.records for insert to authenticated
  with check (public.is_supervisor() and kind = 'freq' and not deleted and data ->> 'projectId' = any (public.crew_projects()) and data ->> 'status' = 'req');
drop policy if exists "hn freq update" on public.records;
create policy "hn freq update" on public.records for update to authenticated
  using (public.is_supervisor() and kind = 'freq' and data ->> 'projectId' = any (public.crew_projects()) and data ->> 'status' = 'req')
  with check (public.is_supervisor() and kind = 'freq' and not deleted and data ->> 'projectId' = any (public.crew_projects()) and data ->> 'status' = 'req');

-- ===== B. Kế toán (members.role = 'accountant') =====
create or replace function public.is_accountant() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and role = 'accountant');
$$;
revoke all on function public.is_accountant() from public, anon;
grant execute on function public.is_accountant() to authenticated;

drop policy if exists "hn acct read" on public.records;
create policy "hn acct read" on public.records for select to authenticated using (public.is_accountant());
-- Ghi: chỉ chứng từ / thu chi / công nợ (costs), hồ sơ (docs), chấm công, công nhân, đề nghị — không ghi dự án, báo giá, tiến độ, cài đặt
drop policy if exists "hn acct insert" on public.records;
create policy "hn acct insert" on public.records for insert to authenticated
  with check (public.is_accountant() and kind in ('costs', 'docs', 'attend', 'workers', 'freq'));
drop policy if exists "hn acct update" on public.records;
create policy "hn acct update" on public.records for update to authenticated
  using (public.is_accountant() and kind in ('costs', 'docs', 'attend', 'workers', 'freq'))
  with check (public.is_accountant() and kind in ('costs', 'docs', 'attend', 'workers', 'freq'));

-- Ảnh, tệp chứng từ: kế toán xem và tải lên (không xóa)
drop policy if exists "hn acct files read" on storage.objects;
create policy "hn acct files read" on storage.objects for select to authenticated using (bucket_id = 'files' and public.is_accountant());
drop policy if exists "hn acct files add" on storage.objects;
create policy "hn acct files add" on storage.objects for insert to authenticated with check (bucket_id = 'files' and public.is_accountant());

-- ===== GỠ BỎ =====
-- drop policy if exists "hn freq read" on public.records;
-- drop policy if exists "hn freq insert" on public.records;
-- drop policy if exists "hn freq update" on public.records;
-- drop function if exists public.hn_field_on();
-- drop policy if exists "hn acct read" on public.records;
-- drop policy if exists "hn acct insert" on public.records;
-- drop policy if exists "hn acct update" on public.records;
-- drop policy if exists "hn acct files read" on storage.objects;
-- drop policy if exists "hn acct files add" on storage.objects;
