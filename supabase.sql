-- PLAZA PARTY 2027 — база ответов + простой вход в админку по одному паролю.
-- Выполни ВЕСЬ файл в Supabase → SQL Editor → New query → Run.
-- Пароль организатора уже задан хешем в private-схеме. Сам пароль сообщён отдельно.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.party_responses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 50),
  contribution numeric(10,2) not null default 0 check (contribution >= 0 and contribution <= 10000),
  wishes text not null default '' check (char_length(wishes) <= 1000),
  drinks text[] not null default '{}',
  party_energy text not null,
  music_choice text not null default '',
  transport text not null default ''
);

-- Таблица с хешем пароля недоступна через публичный API Supabase.
create table if not exists private.party_admin_credentials (
  singleton boolean primary key default true check (singleton = true),
  password_hash text not null,
  updated_at timestamptz not null default now()
);
revoke all on table private.party_admin_credentials from public, anon, authenticated;

-- В базе хранится только bcrypt-хеш, сам пароль в файлах сайта не хранится.
insert into private.party_admin_credentials (singleton, password_hash)
values (true, '$2a$12$Faxr8GeqmFCiyiEAMk.bleO/cVqJOe0lDtc/srMgA/3RUq7SLPvgS')
on conflict (singleton) do nothing;

alter table public.party_responses enable row level security;

-- Гости могут отправлять анкеты, но не могут читать или менять записи.
drop policy if exists "Guests can submit a response" on public.party_responses;
drop policy if exists "Only organizers can read responses" on public.party_responses;
drop policy if exists "Anyone can submit a party response" on public.party_responses;
create policy "Anyone can submit a party response"
on public.party_responses
for insert
to anon, authenticated
with check (true);

revoke all on table public.party_responses from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant insert on table public.party_responses to anon, authenticated;

-- Единственная точка чтения анкет. Сравнение пароля выполняется внутри PostgreSQL.
-- SECURITY DEFINER нужен, чтобы функция могла прочитать закрытые таблицы.
create or replace function public.get_party_admin_responses(p_admin_password text)
returns setof public.party_responses
language plpgsql
security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  v_password_hash text;
begin
  if p_admin_password is null or char_length(p_admin_password) < 12 then
    raise exception using message = 'Неверный пароль организатора';
  end if;

  select credentials.password_hash
    into v_password_hash
    from private.party_admin_credentials as credentials
   where credentials.singleton = true;

  if v_password_hash is null
     or extensions.crypt(p_admin_password, v_password_hash) is distinct from v_password_hash then
    raise exception using message = 'Неверный пароль организатора';
  end if;

  return query
    select responses.*
      from public.party_responses as responses
     order by responses.created_at desc;
end;
$$;

revoke all on function public.get_party_admin_responses(text) from public;
grant execute on function public.get_party_admin_responses(text) to anon, authenticated;

-- Сменить пароль позже можно отдельным запросом в SQL Editor:
-- update private.party_admin_credentials
-- set password_hash = extensions.crypt('НОВЫЙ_ДЛИННЫЙ_ПАРОЛЬ', extensions.gen_salt('bf', 12)),
--     updated_at = now()
-- where singleton = true;
