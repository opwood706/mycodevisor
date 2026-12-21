-- shortcuts.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다.
-- 로그인한 사용자가 자기 바로가기만 수정하고 삭제할 수 있게 한다.
grant update (name, url), delete on public.shortcuts to authenticated;

create policy "update own shortcuts" on public.shortcuts
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "delete own shortcuts" on public.shortcuts
  for delete to authenticated using ((select auth.uid()) = user_id);
