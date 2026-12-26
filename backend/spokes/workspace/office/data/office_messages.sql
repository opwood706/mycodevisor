-- office_admins.sql과 office_meeting_approvals.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 제1회의실(meeting_room)과 제2회의실(agent_room)의 채팅. 제2회의실은 로그인한 사용자 모두,
-- 제1회의실은 관리자와 인증된 팀원만 읽고 쓴다. 보낸 메시지는 고치거나 지울 수 없다.
begin;

create table if not exists public.office_messages (
  message_id bigint generated always as identity primary key,
  room_id text not null check (room_id in ('agent_room', 'meeting_room')),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  content text not null check (char_length(content) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists office_messages_room on public.office_messages (room_id, message_id desc);

alter table public.office_messages enable row level security;
revoke all on public.office_messages from anon, authenticated;
grant select on public.office_messages to authenticated;
grant insert (room_id, user_id, display_name, content) on public.office_messages to authenticated;

drop policy if exists "select messages of my rooms" on public.office_messages;
create policy "select messages of my rooms" on public.office_messages
  for select to authenticated using (
    room_id = 'agent_room'
    or (select auth.uid()) in (select user_id from public.office_admins)
    or (select auth.uid()) in (select member_id from public.office_meeting_approvals)
  );

drop policy if exists "insert own messages in my rooms" on public.office_messages;
create policy "insert own messages in my rooms" on public.office_messages
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (
      room_id = 'agent_room'
      or (select auth.uid()) in (select user_id from public.office_admins)
      or (select auth.uid()) in (select member_id from public.office_meeting_approvals)
    )
  );

commit;

-- API가 새 표를 바로 알아보게 한다.
notify pgrst, 'reload schema';
