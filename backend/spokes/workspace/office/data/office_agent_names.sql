-- office_agents.sql, office_admins.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 직원 이름 수정(관리자 전용).
--   추가한 직원: office_agents.name을 바꾼다(수정 권한을 연다).
--   기본 직원 : 이름이 코드에 있으므로 바꾼 이름만 office_agent_names에 저장한다. 행이 없으면 원래 역할 이름이 보인다.
-- 조회는 로그인한 사용자 모두, 수정은 관리자만 한다.
begin;

-- 추가한 직원 이름 수정
grant update (name) on public.office_agents to authenticated;

drop policy if exists "update office agents as admin" on public.office_agents;
create policy "update office agents as admin" on public.office_agents
  for update to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins))
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

-- 기본 직원의 바꾼 이름
create table if not exists public.office_agent_names (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  agent_id text not null check (char_length(agent_id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 20),
  primary key (user_id, agent_id)
);

alter table public.office_agent_names enable row level security;
revoke all on public.office_agent_names from anon, authenticated;
grant select, insert, update, delete on public.office_agent_names to authenticated;

drop policy if exists "select admin office agent names" on public.office_agent_names;
create policy "select admin office agent names" on public.office_agent_names
  for select to authenticated using (user_id in (select user_id from public.office_admins));

drop policy if exists "insert office agent names as admin" on public.office_agent_names;
create policy "insert office agent names as admin" on public.office_agent_names
  for insert to authenticated
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

drop policy if exists "update office agent names as admin" on public.office_agent_names;
create policy "update office agent names as admin" on public.office_agent_names
  for update to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins))
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

drop policy if exists "delete office agent names as admin" on public.office_agent_names;
create policy "delete office agent names as admin" on public.office_agent_names
  for delete to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

commit;

-- API가 새 표와 권한을 바로 알아보게 한다.
notify pgrst, 'reload schema';
