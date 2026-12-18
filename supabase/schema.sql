-- 노위스키 · Supabase 스키마 (SQL Editor에서 한 번 실행)
-- 모든 테이블은 RLS로 "내 데이터만" 읽고 쓸 수 있습니다. 비밀 키는 이 파일에 없습니다.

create table if not exists public.profiles (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  nickname   text not null,
  role       text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.saves (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb check (octet_length(data::text) < 1500000),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.saves    enable row level security;

drop policy if exists profiles_select_own on public.profiles;
drop policy if exists profiles_insert_own on public.profiles;
drop policy if exists saves_select_own    on public.saves;
drop policy if exists saves_insert_own    on public.saves;
drop policy if exists saves_update_own    on public.saves;

create policy profiles_select_own on public.profiles for select to authenticated using (auth.uid() = user_id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check (auth.uid() = user_id and role = 'user');

create policy saves_select_own on public.saves for select to authenticated using (auth.uid() = user_id);
create policy saves_insert_own on public.saves for insert to authenticated with check (auth.uid() = user_id);
create policy saves_update_own on public.saves for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- "새 테이블에 API 접근 자동 허용"을 껐기 때문에 필요한 권한만 직접 부여
grant usage on schema public to authenticated;
grant select, insert         on public.profiles to authenticated;
grant select, insert, update on public.saves    to authenticated;
