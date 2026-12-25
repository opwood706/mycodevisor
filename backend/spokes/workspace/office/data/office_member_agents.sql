-- office_admins.sql, office_agent_rooms.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 사용자가 직접 만든 내 직원. 계정당 한 명(user_id)만 저장된다.
--   room_id, seat_index: 자기 책상이 있는 층과 자리(백엔드 FLOOR_SEAT_COUNTS)
-- 조회는 로그인한 사용자 모두, 만들기는 본인, 삭제는 본인과 관리자, 이름 수정은 관리자만 한다.
begin;

create table if not exists public.office_member_agents (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  agent_id text not null unique check (char_length(agent_id) between 1 and 64),
  name text not null check (char_length(name) between 1 and 20),
  role text not null check (char_length(role) between 1 and 20),
  sprite text not null check (sprite in ('secretary', 'marketing', 'eng_qa', 'hr')),
  room_id text not null check (room_id in ('office_1f', 'office_2f')),
  seat_index smallint not null check (seat_index between 0 and 10),
  created_at timestamptz not null default now(),
  unique (room_id, seat_index)
);

alter table public.office_member_agents enable row level security;
revoke all on public.office_member_agents from anon, authenticated;
grant select, insert, delete, update (name) on public.office_member_agents to authenticated;

drop policy if exists "select office member agents" on public.office_member_agents;
create policy "select office member agents" on public.office_member_agents
  for select to authenticated using (true);

drop policy if exists "insert own office member agent" on public.office_member_agents;
create policy "insert own office member agent" on public.office_member_agents
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "delete own office member agent or as admin" on public.office_member_agents;
create policy "delete own office member agent or as admin" on public.office_member_agents
  for delete to authenticated
  using ((select auth.uid()) = user_id or (select auth.uid()) in (select user_id from public.office_admins));

drop policy if exists "update office member agents as admin" on public.office_member_agents;
create policy "update office member agents as admin" on public.office_member_agents
  for update to authenticated
  using ((select auth.uid()) in (select user_id from public.office_admins))
  with check ((select auth.uid()) in (select user_id from public.office_admins));

-- 관리자가 다른 공간으로 옮겨 둔 내 직원을 지울 때, 그 자리도 비울 수 있게 한다.
drop policy if exists "delete room of own office member agent" on public.office_agent_rooms;
create policy "delete room of own office member agent" on public.office_agent_rooms
  for delete to authenticated
  using (agent_id in (select agent_id from public.office_member_agents where user_id = (select auth.uid())));

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
