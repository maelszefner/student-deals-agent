-- Initial Snatch backend schema with strict RLS, role grants, and auto-provisioning trigger.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default '',
  auth_provider text not null default 'email' check (auth_provider in ('google', 'email', 'guest')),
  birth_year integer,
  birth_month integer,
  birth_day integer,
  alcohol_offers_unlocked boolean not null default true,
  weekly_spend integer not null default 65,
  goals text[] not null default '{}',
  food_likes text[] not null default '{}',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_configs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  city text not null default 'Madrid',
  postal_code text not null default '',
  country text not null default 'Spain',
  currency text not null default 'EUR',
  radius_km numeric(5,1) not null default 5,
  latitude double precision,
  longitude double precision,
  supermarkets text[] not null default '{}',
  frequency text not null default 'weekly' check (frequency in ('daily', 'twice_weekly', 'weekly')),
  expo_push_token text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_recipes (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('loved', 'custom')),
  recipe_id text not null,
  recipe_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, recipe_id)
);

create index if not exists idx_saved_recipes_user_kind_created
  on public.saved_recipes (user_id, kind, created_at desc);

create table if not exists public.taste_signals (
  user_id uuid primary key references auth.users(id) on delete cascade,
  liked_tags jsonb not null default '{}'::jsonb,
  disliked_tags jsonb not null default '{}'::jsonb,
  liked_ingredients jsonb not null default '{}'::jsonb,
  disliked_ingredients jsonb not null default '{}'::jsonb,
  tag_weights jsonb not null default '{}'::jsonb,
  unlocked_styles text[] not null default '{}',
  seen_wildcards text[] not null default '{}',
  total_right integer not null default 0,
  total_left integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Explicit role grants
revoke all on public.profiles, public.user_configs, public.saved_recipes, public.taste_signals from public, anon;
grant select, insert, update, delete on public.profiles, public.user_configs, public.saved_recipes, public.taste_signals to authenticated;

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.user_configs enable row level security;
alter table public.saved_recipes enable row level security;
alter table public.taste_signals enable row level security;

-- Profiles RLS policies
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Users can delete own profile"
  on public.profiles for delete
  to authenticated
  using ((select auth.uid()) = id);

-- User Configs RLS policies
create policy "Users can view own config"
  on public.user_configs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own config"
  on public.user_configs for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own config"
  on public.user_configs for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own config"
  on public.user_configs for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Saved Recipes RLS policies
create policy "Users can view own saved recipes"
  on public.saved_recipes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own saved recipes"
  on public.saved_recipes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own saved recipes"
  on public.saved_recipes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own saved recipes"
  on public.saved_recipes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Taste Signals RLS policies
create policy "Users can view own taste signals"
  on public.taste_signals for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can insert own taste signals"
  on public.taste_signals for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own taste signals"
  on public.taste_signals for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own taste signals"
  on public.taste_signals for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Automatically maintain updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trg_user_configs_updated_at
  before update on public.user_configs
  for each row execute function public.set_updated_at();

create trigger trg_taste_signals_updated_at
  before update on public.taste_signals
  for each row execute function public.set_updated_at();

-- Auto-provision profile, config, and taste_signals rows on auth.users signup
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider text;
  v_name text;
begin
  v_provider := coalesce(new.raw_app_meta_data->>'provider', 'email');
  if v_provider not in ('google', 'email', 'guest') then
    v_provider := 'email';
  end if;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    ''
  );

  insert into public.profiles (id, email, name, auth_provider)
  values (new.id, coalesce(new.email, ''), v_name, v_provider)
  on conflict (id) do nothing;

  insert into public.user_configs (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.taste_signals (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
