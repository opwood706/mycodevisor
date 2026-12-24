-- office_agents.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 제1 사무실 직원 목록을 관리자가 정한 목록 하나로 공유한다. 조회는 로그인한 사용자 모두, 추가·삭제는 관리자만 한다.
-- 기존 office_agents 행은 지우지 않는다. 관리자가 아닌 계정이 저장한 행은 보이지 않게 될 뿐이다.
-- 실행 전에 아래 admin_email의 값을 Vercel ADMIN_EMAILS에 있는 관리자 이메일로 바꾼다. 바꾼 내용은 SQL Editor에서만 쓰고 이 파일에는 저장하지 않는다(공개 저장소).
begin;

create table if not exists public.office_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.office_admins enable row level security;
revoke all on public.office_admins from anon, authenticated;
grant select on public.office_admins to authenticated;

drop policy if exists "select office admins" on public.office_admins;
create policy "select office admins" on public.office_admins
  for select to authenticated using (true);

-- 직원 목록의 주인은 한 명만 둔다. 이메일이 틀리면 아무것도 바꾸지 않고 멈춘다.
do $$
declare
  admin_email text := '관리자-이메일을-여기에-입력';
  admin_id uuid;
begin
  select id into admin_id from auth.users where lower(email) = lower(trim(admin_email));
  if admin_id is null then
    raise exception '가입된 관리자 이메일을 찾을 수 없습니다: %', admin_email;
  end if;
  delete from public.office_admins where user_id <> admin_id;
  insert into public.office_admins (user_id) values (admin_id) on conflict do nothing;
end $$;

drop policy if exists "select own office agents" on public.office_agents;
drop policy if exists "select admin office agents" on public.office_agents;
create policy "select admin office agents" on public.office_agents
  for select to authenticated using (user_id in (select user_id from public.office_admins));

drop policy if exists "insert own office agents" on public.office_agents;
drop policy if exists "insert office agents as admin" on public.office_agents;
create policy "insert office agents as admin" on public.office_agents
  for insert to authenticated
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

drop policy if exists "delete own office agents" on public.office_agents;
drop policy if exists "delete office agents as admin" on public.office_agents;
create policy "delete office agents as admin" on public.office_agents
  for delete to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

commit;
