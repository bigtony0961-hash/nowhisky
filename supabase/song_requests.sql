-- 노위스키 · 신청곡 벽 (SQL Editor에서 한 번 실행)
-- 1.5층 벽에 붙이는 신청곡 종이. 쓴 사람은 서버에서만 알고, 다른 손님에게는 가수·제목·하고 싶은 말만 보여요.
-- 연락처·SNS 아이디·욕설·비방·성적인 내용은 서버에서도 막아요. (letters.sql 의 letter_check 를 그대로 써요 — letters.sql 을 먼저 실행해 두어야 해요)
-- 비밀 키는 이 파일에 없습니다.

create table if not exists public.song_requests (
  id         bigint generated always as identity primary key,
  author     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  artist     text not null check (char_length(artist) between 1 and 40),
  title      text not null check (char_length(title)  between 1 and 60),
  msg        text not null default '' check (char_length(msg) <= 60),
  reports    int  not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.song_request_reports (
  request_id bigint not null references public.song_requests(id) on delete cascade,
  reporter   uuid   not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, reporter)
);
alter table public.song_requests        enable row level security;
alter table public.song_request_reports enable row level security;

drop policy if exists song_requests_insert_own on public.song_requests;
create policy song_requests_insert_own on public.song_requests for insert to authenticated with check (author = auth.uid());
-- select/update/delete 정책이 없어서 표를 직접 읽거나 고칠 수 없어요. 읽기는 random_song_requests() 로만 가능해요.

create or replace function public.song_requests_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.letter_check(new.artist || ' ' || new.title || ' ' || new.msg) <> '' then raise exception 'wish_blocked'; end if;
  if exists (select 1 from public.song_requests where author = new.author and created_at > now() - interval '30 seconds') then raise exception 'wish_rate'; end if;
  if (select count(*) from public.song_requests where author = new.author and created_at > now() - interval '24 hours') >= 2 then raise exception 'wish_limit'; end if;
  new.artist := btrim(new.artist); new.title := btrim(new.title); new.msg := btrim(new.msg);
  return new;
end $$;
drop trigger if exists song_requests_guard on public.song_requests;
create trigger song_requests_guard before insert on public.song_requests for each row execute function public.song_requests_guard();

-- 벽에서 랜덤으로 한 번에 최대 24장 (기본 12장). 작성자 정보는 돌려주지 않아요. 로그인하지 않은 손님도 볼 수 있어요.
create or replace function public.random_song_requests(p_n int default 12)
returns table (id bigint, artist text, title text, msg text, created_at timestamptz)
language sql security definer set search_path = public as $$
  select s.id, s.artist, s.title, s.msg, s.created_at
  from public.song_requests s
  where not s.hidden
  order by random()
  limit least(greatest(coalesce(p_n,12),1),24);
$$;

-- 신고: 3명이 신고하면 벽에서 가려져요.
create or replace function public.report_song_request(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  insert into public.song_request_reports(request_id, reporter) values (p_id, auth.uid()) on conflict do nothing;
  update public.song_requests s set reports = (select count(*) from public.song_request_reports r where r.request_id = s.id),
         hidden = ((select count(*) from public.song_request_reports r where r.request_id = s.id) >= 3)
   where s.id = p_id;
end $$;

revoke all on function public.random_song_requests(int) from public;
revoke all on function public.report_song_request(bigint) from public;
grant execute on function public.random_song_requests(int) to anon, authenticated;
grant execute on function public.report_song_request(bigint) to authenticated;
-- 벽에는 최근 신청곡 200개만 남겨요. 200개가 넘으면 가장 오래된 것부터 지워요. (한 번에 보이는 건 12장씩, 버튼으로 다시 섞어요)
create or replace function public.song_requests_trim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.song_requests where id in (select id from public.song_requests order by created_at desc, id desc offset 200);
  return null;
end $$;
drop trigger if exists song_requests_trim on public.song_requests;
create trigger song_requests_trim after insert on public.song_requests for each statement execute function public.song_requests_trim();
