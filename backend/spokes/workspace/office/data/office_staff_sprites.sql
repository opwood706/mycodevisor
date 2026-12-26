-- office_agents.sql, office_member_agents.sql을 실행한 뒤 Supabase SQL Editor에서 한 번 실행한다. 다시 실행해도 된다.
-- 추가하는 직원의 캐릭터가 남직원(male_staff)·여직원(female_staff)으로 바뀌었다.
-- 예전 값도 계속 허용한다. 이미 저장된 직원은 고치지 않고, 백엔드가 새 캐릭터로 바꿔 보여 준다.
begin;

alter table public.office_agents drop constraint if exists office_agents_sprite_check;
alter table public.office_agents add constraint office_agents_sprite_check
  check (sprite in ('male_staff', 'female_staff', 'secretary', 'marketing', 'eng_qa', 'hr'));

alter table public.office_member_agents drop constraint if exists office_member_agents_sprite_check;
alter table public.office_member_agents add constraint office_member_agents_sprite_check
  check (sprite in ('male_staff', 'female_staff', 'secretary', 'marketing', 'eng_qa', 'hr'));

commit;
