-- office_agents.sql, office_admins.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 직원이 있는 공간. 이 표에 행이 없는 직원은 제1 사무실 자기 자리에 있다.
--   room_id = 'agent_room'  : 에이전트실 seat_index번 자리(0~11, 백엔드 AGENT_ROOM_SEAT_COUNT)
--   room_id = 'meeting_room': 다목적 회의실에 서 있다(seat_index 없음)
-- 조회는 로그인한 사용자 모두, 옮기기는 관리자만 한다.
begin;

create table if not exists public.office_agent_rooms (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  agent_id text not null check (char_length(agent_id) between 1 and 64),
  room_id text not null check (room_id in ('agent_room', 'meeting_room')),
  seat_index smallint check (seat_index between 0 and 11),
  primary key (user_id, agent_id),
  unique (user_id, room_id, seat_index),
  check ((room_id = 'agent_room') = (seat_index is not null))
);

alter table public.office_agent_rooms enable row level security;
revoke all on public.office_agent_rooms from anon, authenticated;
grant select, insert, update, delete on public.office_agent_rooms to authenticated;

drop policy if exists "select admin office agent rooms" on public.office_agent_rooms;
create policy "select admin office agent rooms" on public.office_agent_rooms
  for select to authenticated using (user_id in (select user_id from public.office_admins));

drop policy if exists "insert office agent rooms as admin" on public.office_agent_rooms;
create policy "insert office agent rooms as admin" on public.office_agent_rooms
  for insert to authenticated
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

drop policy if exists "update office agent rooms as admin" on public.office_agent_rooms;
create policy "update office agent rooms as admin" on public.office_agent_rooms
  for update to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins))
  with check ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

drop policy if exists "delete office agent rooms as admin" on public.office_agent_rooms;
create policy "delete office agent rooms as admin" on public.office_agent_rooms
  for delete to authenticated
  using ((select auth.uid()) = user_id and user_id in (select user_id from public.office_admins));

-- 처음 실행할 때만: 지금까지 추가한 직원을 모두 에이전트실로 옮긴다(추가한 순서대로 0번 자리부터).
insert into public.office_agent_rooms (user_id, agent_id, room_id, seat_index)
select user_id, agent_id, 'agent_room', (row_number() over (partition by user_id order by created_at) - 1)::smallint
from public.office_agents
where not is_removed
  and user_id in (select user_id from public.office_admins)
  and not exists (select 1 from public.office_agent_rooms)
on conflict do nothing;

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
