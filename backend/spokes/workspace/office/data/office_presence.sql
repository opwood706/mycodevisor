-- Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 사무실 화면을 보고 있는 계정. 화면이 열려 있는 동안 seen_at을 계속 새로 쓰고, 나가거나 로그아웃하면 행을 지운다.
-- 갑자기 꺼져 행이 남아도 seen_at이 오래되면 이용하지 않는 것으로 본다(백엔드 ONLINE_TIMEOUT).
-- 조회는 로그인한 사용자 모두, 저장·삭제는 본인만 한다.
begin;

create table if not exists public.office_presence (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  seen_at timestamptz not null
);

alter table public.office_presence enable row level security;
revoke all on public.office_presence from anon, authenticated;
grant select, insert, update, delete on public.office_presence to authenticated;

drop policy if exists "select office presence" on public.office_presence;
create policy "select office presence" on public.office_presence
  for select to authenticated using (true);

drop policy if exists "insert own office presence" on public.office_presence;
create policy "insert own office presence" on public.office_presence
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "update own office presence" on public.office_presence;
create policy "update own office presence" on public.office_presence
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "delete own office presence" on public.office_presence;
create policy "delete own office presence" on public.office_presence
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
