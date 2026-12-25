-- office_admins.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 제1회의실에 들어갈 수 있는 팀원. 행이 있으면 인증된 계정이다. 관리자는 이 표와 상관없이 들어간다.
-- 관리자는 모두 보고 인증·해제하고, 팀원은 자기 인증 여부만 본다.
begin;

create table if not exists public.office_meeting_approvals (
  member_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.office_meeting_approvals enable row level security;
revoke all on public.office_meeting_approvals from anon, authenticated;
grant select, insert, delete on public.office_meeting_approvals to authenticated;

drop policy if exists "select own approval or as admin" on public.office_meeting_approvals;
create policy "select own approval or as admin" on public.office_meeting_approvals
  for select to authenticated
  using (member_id = (select auth.uid()) or (select auth.uid()) in (select user_id from public.office_admins));

drop policy if exists "insert approvals as admin" on public.office_meeting_approvals;
create policy "insert approvals as admin" on public.office_meeting_approvals
  for insert to authenticated with check ((select auth.uid()) in (select user_id from public.office_admins));

drop policy if exists "delete approvals as admin" on public.office_meeting_approvals;
create policy "delete approvals as admin" on public.office_meeting_approvals
  for delete to authenticated using ((select auth.uid()) in (select user_id from public.office_admins));

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
