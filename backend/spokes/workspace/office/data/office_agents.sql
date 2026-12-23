-- Supabase SQL Editor에서 한 번 실행한다.
-- 관리자 사무실 직원 변경 내역. 기본 직원 10명은 코드에 있고, 이 표에는 바뀐 것만 저장한다.
--   is_removed = false: 직접 추가한 직원(name, role, sprite, seat_index 필수)
--   is_removed = true : 사무실에서 뺀 기본 직원(agent_id만 저장). 행을 지우면 복원된다.
create table public.office_agents (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  agent_id text not null default gen_random_uuid()::text check (char_length(agent_id) between 1 and 64),
  name text check (char_length(name) between 1 and 20),
  role text check (char_length(role) between 1 and 20),
  sprite text check (sprite in ('secretary', 'marketing', 'eng_qa', 'hr')),
  seat_index smallint check (seat_index between 0 and 6),
  is_removed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, agent_id),
  unique (user_id, seat_index),
  check (is_removed or (name is not null and role is not null and sprite is not null and seat_index is not null))
);

-- 로그인한 사용자가 자기 사무실 직원만 보고, 추가하고, 지울 수 있게 한다.
alter table public.office_agents enable row level security;

revoke all on public.office_agents from anon, authenticated;
grant select, insert, delete on public.office_agents to authenticated;

create policy "select own office agents" on public.office_agents
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "insert own office agents" on public.office_agents
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "delete own office agents" on public.office_agents
  for delete to authenticated using ((select auth.uid()) = user_id);
