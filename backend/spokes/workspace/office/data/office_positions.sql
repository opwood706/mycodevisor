-- Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 계정마다 지금 보고 있는 공간과, 그 공간에서 오른쪽 클릭으로 옮겨 놓은 내 직원의 위치. x, y가 null이면 원래 자리다.
-- 공간에 들어갈 때마다 x, y를 null로 되돌린다. 지금 이용 중인지는 office_presence로 확인한다.
-- 조회는 로그인한 사용자 모두, 저장은 본인만 한다.
begin;

create table if not exists public.office_positions (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  room_id text not null check (room_id in ('office_1f', 'office_2f', 'agent_room', 'meeting_room')),
  x double precision check (x between 0 and 16),
  y double precision check (y between 0 and 16),
  check ((x is null) = (y is null))
);

alter table public.office_positions enable row level security;
revoke all on public.office_positions from anon, authenticated;
grant select, insert, update on public.office_positions to authenticated;

drop policy if exists "select office positions" on public.office_positions;
create policy "select office positions" on public.office_positions
  for select to authenticated using (true);

drop policy if exists "insert own office position" on public.office_positions;
create policy "insert own office position" on public.office_positions
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "update own office position" on public.office_positions;
create policy "update own office position" on public.office_positions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
