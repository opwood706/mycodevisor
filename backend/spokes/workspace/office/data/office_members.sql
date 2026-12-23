-- Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 계정마다 고른 제1 사무실 직원. 계정당 한 명(user_id), 직원당 한 계정(agent_id)만 저장된다.
begin;

create table if not exists public.office_members (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  agent_id text not null unique check (char_length(agent_id) between 1 and 64),
  display_name text not null check (char_length(display_name) between 1 and 50),
  meeting_seen_at timestamptz -- 다목적 회의실에 있다고 마지막으로 알린 시각(회의실 연동에서 쓴다)
);

-- 회의실에서 앉은 의자(서 있으면 null). 이미 만든 표에도 추가되게 따로 둔다.
alter table public.office_members add column if not exists meeting_seat_id text check (char_length(meeting_seat_id) between 1 and 20);

-- 누가 어떤 직원인지는 로그인한 사용자 모두가 보고, 자기 선택만 바꿀 수 있게 한다.
alter table public.office_members enable row level security;

revoke all on public.office_members from anon, authenticated;
grant select, insert, update, delete on public.office_members to authenticated;

drop policy if exists "select office members" on public.office_members;
create policy "select office members" on public.office_members
  for select to authenticated using (true);

drop policy if exists "insert own office member" on public.office_members;
create policy "insert own office member" on public.office_members
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "update own office member" on public.office_members;
create policy "update own office member" on public.office_members
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "delete own office member" on public.office_members;
create policy "delete own office member" on public.office_members
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;

-- API가 새 컬럼을 바로 알아보게 한다.
notify pgrst, 'reload schema';
