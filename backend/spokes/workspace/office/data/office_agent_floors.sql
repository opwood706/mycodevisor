-- office_agent_rooms.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 직원을 다른 층 사무실로 옮길 수 있게 한다. 이미 저장된 행은 바꾸지 않는다.
--   room_id = 'office_1f'   : 제1사무실(1층) seat_index번 빈자리(0~9)
--   room_id = 'office_2f'   : 제2사무실(2층) seat_index번 빈자리(0~10)
--   room_id = 'agent_room'  : 제2회의실 seat_index번 자리(0~11)
--   room_id = 'meeting_room': 제1회의실에 서 있다(seat_index 없음)
-- 자기 층의 자기 자리에 있는 직원은 지금처럼 행이 없다.
begin;

-- 공간과 자리를 제한하던 예전 조건을 지우고 새 조건으로 바꾼다.
do $$
declare
  old_check text;
begin
  for old_check in
    select conname from pg_constraint
    where conrelid = 'public.office_agent_rooms'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ~ '(room_id|seat_index)'
  loop
    execute format('alter table public.office_agent_rooms drop constraint %I', old_check);
  end loop;
end $$;

alter table public.office_agent_rooms
  add constraint office_agent_rooms_room_id_check check (room_id in ('office_1f', 'office_2f', 'agent_room', 'meeting_room')),
  add constraint office_agent_rooms_seat_index_check check (seat_index between 0 and 11),
  add constraint office_agent_rooms_seat_check check ((room_id <> 'meeting_room') = (seat_index is not null));

commit;

notify pgrst, 'reload schema';
