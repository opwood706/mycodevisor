-- Supabase SQL Editor에서 한 번 실행한다.
-- 로그인한 사용자가 public.users에서 자기 이메일의 행만 읽게 한다. 백엔드가 이 행의 team으로 로그인을 허용할지 정한다.
-- 실행하지 않으면 백엔드가 팀을 확인할 수 없어 관리자 외에는 아무도 로그인할 수 없다.
alter table public.users enable row level security;

revoke all on public.users from anon, authenticated;
grant select on public.users to authenticated;

drop policy if exists "select own user row" on public.users;
create policy "select own user row" on public.users
  for select to authenticated using (lower(email) = lower((select auth.jwt()) ->> 'email'));
