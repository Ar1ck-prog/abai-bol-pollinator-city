-- Схема Supabase для Pollinator City. Запуск: Supabase → SQL Editor → вставить файл → Run.
-- Скрипт можно запускать повторно: он ничего не удаляет и только добавляет недостающее.

create extension if not exists pgcrypto;

-- Профили жителей (1:1 с auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Житель',
  points integer not null default 0,
  photos_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Фото с координатами
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  url text not null,
  storage_path text,
  lat double precision not null,
  lng double precision not null,
  h3 text,
  taken_at timestamptz not null default now(),
  source text not null check (source in ('citizen','mapillary','drone','satellite')),
  sha256 text not null,
  external_id text,
  points integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.photos add column if not exists h3 text;
alter table public.photos add column if not exists sha256 text;
alter table public.photos add column if not exists external_id text;
alter table public.photos add column if not exists points integer not null default 0;
create unique index if not exists photos_sha256_key on public.photos(sha256);
create unique index if not exists photos_external_key on public.photos(source, external_id) where external_id is not null;
create index if not exists photos_latlng_idx on public.photos(lat, lng);
create index if not exists photos_user_time_idx on public.photos(user_id, created_at desc);
create index if not exists photos_h3_idx on public.photos(h3);

-- Что ИИ нашёл на фото
create table if not exists public.detections (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.photos(id) on delete cascade,
  plant_id text not null,
  species text not null,
  species_latin text,
  kind text not null check (kind in ('tree','shrub','flowers','grass')),
  blooming boolean not null default false,
  bloom_months smallint[] not null default '{}',
  pollinator_value smallint not null default 0 check (pollinator_value between 0 and 3),
  confidence real not null default 0,
  lat double precision,
  lng double precision,
  h3 text,
  created_at timestamptz not null default now()
);
alter table public.detections add column if not exists plant_id text;
alter table public.detections add column if not exists lat double precision;
alter table public.detections add column if not exists lng double precision;
alter table public.detections add column if not exists h3 text;
create index if not exists detections_photo_idx on public.detections(photo_id);
create index if not exists detections_h3_idx on public.detections(h3);
-- выборка растений в границах района для карты (observedPlants)
create index if not exists detections_latlng_idx on public.detections(lat, lng) where lat is not null;
-- рейтинг жителей (/api/leaderboard): топ по баллам
create index if not exists profiles_points_idx on public.profiles(points desc) where points > 0;

-- Журнал начисления баллов: одно начисление на фото, защита от двойного начисления
create table if not exists public.point_events (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  photo_id uuid not null unique references public.photos(id) on delete cascade,
  points integer not null,
  reason text,
  created_at timestamptz not null default now()
);

-- Атомарно начислить баллы за фото. Повторный вызов для того же фото ничего не меняет.
create or replace function public.award_points(p_user uuid, p_photo uuid, p_points integer, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare total integer;
begin
  insert into point_events(user_id, photo_id, points, reason) values (p_user, p_photo, p_points, p_reason)
  on conflict (photo_id) do nothing;
  if found then
    update profiles set points = points + p_points, photos_count = photos_count + 1 where id = p_user returning points into total;
  else
    select points into total from profiles where id = p_user;
  end if;
  return coalesce(total, 0);
end $$;
revoke all on function public.award_points(uuid, uuid, integer, text) from public, anon, authenticated;

-- Сохранить фото, распознавания и баллы ОДНОЙ транзакцией.
-- Блокировка на пользователя: параллельные загрузки одного жителя идут по очереди,
-- поэтому дневной лимит и «то же место» нельзя обойти одновременными запросами.
-- Если что-то упало, не сохраняется ничего (ни фото без распознаваний, ни баллы без фото).
create or replace function public.ingest_photo(
  p_user uuid, p_url text, p_path text, p_lat double precision, p_lng double precision, p_h3 text,
  p_taken_at timestamptz, p_source text, p_sha256 text, p_external_id text, p_detections jsonb,
  p_points integer, p_reason text, p_cell_bonus integer, p_cap integer, p_daily_limit integer, p_same_place_m double precision
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_photo uuid; v_new_cell boolean; v_dup text; v_points integer := 0; v_total integer; v_reason text := p_reason;
begin
  if p_user is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  end if;

  -- тот же файл уже есть: ничего не пишем, баллов нет
  select id into v_photo from photos where sha256 = p_sha256;
  if found then
    select points into v_total from profiles where id = p_user;
    return jsonb_build_object('photo_id', v_photo, 'points', 0, 'total', coalesce(v_total, 0), 'duplicate', 'same_file');
  end if;

  v_new_cell := p_h3 is null or not exists (select 1 from photos where h3 = p_h3);

  if p_user is not null and p_source = 'citizen' then
    if (select count(*) from photos where user_id = p_user and points > 0 and created_at >= now() - interval '24 hours') >= p_daily_limit then
      v_dup := 'daily_limit';
    elsif exists (
      select 1 from photos
      where user_id = p_user and points > 0 and created_at >= now() - interval '24 hours'
        and 2 * 6371000 * asin(sqrt(power(sin(radians(lat - p_lat) / 2), 2)
          + cos(radians(p_lat)) * cos(radians(lat)) * power(sin(radians(lng - p_lng) / 2), 2))) < p_same_place_m
    ) then
      v_dup := 'same_place';
    end if;
  end if;

  insert into photos(user_id, url, storage_path, lat, lng, h3, taken_at, source, sha256, external_id)
  values (p_user, p_url, p_path, p_lat, p_lng, p_h3, p_taken_at, p_source, p_sha256, p_external_id)
  returning id into v_photo;

  insert into detections(photo_id, plant_id, species, species_latin, kind, blooming, bloom_months, pollinator_value, confidence, lat, lng, h3)
  select v_photo, d->>'plant_id', d->>'species', d->>'species_latin', d->>'kind',
         coalesce((d->>'blooming')::boolean, false),
         coalesce(array(select jsonb_array_elements_text(coalesce(d->'bloom_months', '[]'::jsonb))::smallint), '{}'),
         coalesce((d->>'pollinator_value')::smallint, 0), coalesce((d->>'confidence')::real, 0), p_lat, p_lng, p_h3
  from jsonb_array_elements(coalesce(p_detections, '[]'::jsonb)) as d;

  if p_user is not null and p_source = 'citizen' and v_dup is null then
    if v_new_cell then v_reason := concat_ws(', ', nullif(v_reason, ''), 'первое фото в этой зоне'); end if;
    v_points := least(p_cap, p_points + case when v_new_cell then p_cell_bonus else 0 end);
    update photos set points = v_points where id = v_photo;
    v_total := award_points(p_user, v_photo, v_points, v_reason);
  else
    select points into v_total from profiles where id = p_user;
  end if;

  return jsonb_build_object('photo_id', v_photo, 'points', v_points, 'total', coalesce(v_total, 0), 'duplicate', v_dup);
end $$;
revoke all on function public.ingest_photo(uuid, text, text, double precision, double precision, text, timestamptz, text, text, text, jsonb, integer, text, integer, integer, integer, double precision) from public, anon, authenticated;

-- Профиль создаётся сам при регистрации
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email, ''), '@', 1), 'Житель'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- RLS: читать фото и распознавания могут все, писать — только сервер (service role обходит RLS)
alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.detections enable row level security;
alter table public.point_events enable row level security;
drop policy if exists "photos are public" on public.photos;
create policy "photos are public" on public.photos for select using (true);
drop policy if exists "detections are public" on public.detections;
create policy "detections are public" on public.detections for select using (true);
drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select using (auth.uid() = id);
drop policy if exists "own point events" on public.point_events;
create policy "own point events" on public.point_events for select using (auth.uid() = user_id);

-- Бакет для фото: публичное чтение, загрузка только через API
insert into storage.buckets (id, name, public) values ('photos', 'photos', true) on conflict (id) do nothing;
