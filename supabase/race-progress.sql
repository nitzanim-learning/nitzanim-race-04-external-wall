-- New race reporting table only. The shared wall is intentionally untouched.
begin;
create table public.race_progress (
  id bigint generated always as identity primary key,
  team_name text not null,
  station smallint not null,
  completed_at timestamptz not null default now()
);
alter table public.race_progress enable row level security;
revoke all privileges on table public.race_progress from public, anon, authenticated;
grant select on table public.race_progress to anon;
grant insert (team_name, station) on table public.race_progress to anon;
create policy race_progress_anon_insert on public.race_progress
  for insert to anon with check (true);
create policy race_progress_anon_select on public.race_progress
  for select to anon using (true);
commit;
