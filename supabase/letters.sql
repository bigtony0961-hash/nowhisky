-- 노위스키 · 교환편지통 (SQL Editor에서 한 번 실행)
-- 익명 편지: 누가 썼는지는 서버에서만 알고, 다른 손님에게는 내용만 보여요.
-- 연락처·SNS 아이디·욕설·비방·성적인 내용은 서버에서도 막아요 (앱에서 우회해도 저장되지 않아요).
-- 비밀 키는 이 파일에 없습니다.

create table if not exists public.letters (
  id         bigint generated always as identity primary key,
  author     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 2 and 200),
  reports    int  not null default 0,
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.letter_reports (
  letter_id  bigint not null references public.letters(id) on delete cascade,
  reporter   uuid   not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (letter_id, reporter)
);
alter table public.letters        enable row level security;
alter table public.letter_reports enable row level security;

drop policy if exists letters_insert_own on public.letters;
create policy letters_insert_own on public.letters for insert to authenticated with check (author = auth.uid());
-- select/update/delete 정책이 없으므로 표를 직접 읽거나 고칠 수는 없어요. 읽기는 아래 random_letter() 로만 가능해요.

create or replace function public.letter_check(t text) returns text
language plpgsql immutable set search_path = public as $$
declare r text := lower(normalize(coalesce(t,''), NFKC));
        n text; n2 text;
begin
  n := regexp_replace(r, '[[:space:][:punct:]·ㆍ_~]+', '', 'g');
  n2 := regexp_replace(n, '[0-9]', '', 'g');
  if r ~ '@|://|www\.|\.(com|kr|net|me|io|co|app|link|gg)([^a-z]|$)' then return 'contact'; end if;
  if n ~ '[0-9]{7,}' or n ~ '공일공|영일영' then return 'contact'; end if;
  if n ~ '인스타|insta|ig아이디|카톡|카카오|kakao|오픈채팅|오픈카톡|라인아이디|라인id|텔레그램|telegram|디엠|연락처|연락줘|연락주|연락해|전화번호|핸드폰번호|휴대폰번호|폰번호|번호알려|번호줘|번호남|문자주|페이스북|페북|트위터|스냅챗|snapchat|위챗|wechat' or n2 ~ '인스타|insta|ig아이디|카톡|카카오|kakao|오픈채팅|오픈카톡|라인아이디|라인id|텔레그램|telegram|디엠|연락처|연락줘|연락주|연락해|전화번호|핸드폰번호|휴대폰번호|폰번호|번호알려|번호줘|번호남|문자주|페이스북|페북|트위터|스냅챗|snapchat|위챗|wechat' or r ~ '(^|[^a-z])dm([^a-z]|$)' then return 'contact'; end if;
  if n ~ '시발|씨발|씨팔|시팔|ㅅㅂ|ㅆㅂ|병신|븅신|ㅂㅅ|ㅄ|좆|존나|졸라|지랄|ㅈㄹ|개새끼|개새|애미|느금|엿먹|꺼져|닥쳐|뒤져|죽어라|죽어버|죽일|죽여|미친놈|미친년|미친새|또라이|쓰레기같|쓰레기새|한심한|찌질|맘충|김치녀|한남|틀딱|fuck|shit|bitch|asshole|bastard|nigg|retard' or n2 ~ '시발|씨발|씨팔|시팔|ㅅㅂ|ㅆㅂ|병신|븅신|ㅂㅅ|ㅄ|좆|존나|졸라|지랄|ㅈㄹ|개새끼|개새|애미|느금|엿먹|꺼져|닥쳐|뒤져|죽어라|죽어버|죽일|죽여|미친놈|미친년|미친새|또라이|쓰레기같|쓰레기새|한심한|찌질|맘충|김치녀|한남|틀딱|fuck|shit|bitch|asshole|bastard|nigg|retard' then return 'abuse'; end if;
  if n ~ '섹스|야동|성관계|자위|좆|꼬추|딸딸|떡치|따먹|원나잇|조건만남|ㅅㅅ|야설|porn|sex|dick|pussy|cock|boob|nude|누드|애무|오르가|발정|젖꼭|유두|음경|음란' or n2 ~ '섹스|야동|성관계|자위|좆|꼬추|딸딸|떡치|따먹|원나잇|조건만남|ㅅㅅ|야설|porn|sex|dick|pussy|cock|boob|nude|누드|애무|오르가|발정|젖꼭|유두|음경|음란' then return 'sexual'; end if;
  return '';
end $$;

create or replace function public.letters_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.letter_check(new.body) <> '' then raise exception 'letter_blocked'; end if;
  if exists (select 1 from public.letters where author = new.author and created_at > now() - interval '60 seconds') then raise exception 'letter_rate'; end if;
  if (select count(*) from public.letters where author = new.author and created_at > now() - interval '24 hours') >= 10 then raise exception 'letter_limit'; end if;
  new.body := btrim(new.body);
  return new;
end $$;
drop trigger if exists letters_guard on public.letters;
create trigger letters_guard before insert on public.letters for each row execute function public.letters_guard();

-- 편지를 한 통 써야 받을 수 있어요 (교환). 내 편지·가려진 편지는 나오지 않고, 작성자 정보는 돌려주지 않아요.
create or replace function public.random_letter() returns table (id bigint, body text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  if not exists (select 1 from public.letters l where l.author = auth.uid()) then raise exception 'need_write'; end if;
  return query select l.id, l.body, l.created_at from public.letters l
    where not l.hidden and l.author <> auth.uid()
      and not exists (select 1 from public.letter_reports r where r.letter_id = l.id and r.reporter = auth.uid())
    order by random() limit 1;
end $$;

-- 신고: 서로 다른 3명이 신고하면 자동으로 가려져요.
create or replace function public.report_letter(p_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'need_login'; end if;
  insert into public.letter_reports (letter_id, reporter) values (p_id, auth.uid()) on conflict do nothing;
  update public.letters l set reports = (select count(*) from public.letter_reports r where r.letter_id = l.id),
         hidden = ((select count(*) from public.letter_reports r where r.letter_id = l.id) >= 3) where l.id = p_id;
end $$;

revoke all on function public.random_letter() from public, anon;
revoke all on function public.report_letter(bigint) from public, anon;
grant execute on function public.random_letter() to authenticated;
grant execute on function public.report_letter(bigint) to authenticated;
-- 통에는 최신 50통만 남겨요 (새 편지가 들어오면 가장 오래된 편지부터 지워져요).
create or replace function public.letters_trim() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.letters where id in (select id from public.letters order by created_at desc, id desc offset 50);
  return null;
end $$;
drop trigger if exists letters_trim on public.letters;
create trigger letters_trim after insert on public.letters for each statement execute function public.letters_trim();