-- Remove birthday columns from public.profiles and default user_configs.frequency to twice_weekly.
alter table public.profiles
  drop column if exists birth_year,
  drop column if exists birth_month,
  drop column if exists birth_day;

alter table public.user_configs
  alter column frequency set default 'twice_weekly';
