-- Supabase SQL Editor에서 한 번 실행한다.
create table public.shortcuts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  url text check (char_length(url) <= 2048),
  created_at timestamptz not null default now()
);

create index shortcuts_user_id_idx on public.shortcuts (user_id, created_at);

-- 로그인한 사용자가 자기 바로가기만 보고 추가할 수 있게 한다.
alter table public.shortcuts enable row level security;

revoke all on public.shortcuts from anon, authenticated;
grant select, insert on public.shortcuts to authenticated;

create policy "select own shortcuts" on public.shortcuts
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "insert own shortcuts" on public.shortcuts
  for insert to authenticated with check ((select auth.uid()) = user_id);
