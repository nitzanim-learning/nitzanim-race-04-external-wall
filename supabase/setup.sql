begin;

create table if not exists public.wall_posts (
  team smallint primary key check (team between 1 and 30),
  person text not null check (length(person) between 1 and 80),
  advice text not null check (length(advice) between 1 and 240),
  created_at timestamptz not null default now(),
  reported boolean not null default false,
  hidden boolean not null default false
);
create table if not exists public.wall_clue (
  singleton boolean primary key default true check (singleton),
  clue text not null check (length(clue) <= 100)
);
alter table public.wall_posts enable row level security;
alter table public.wall_clue enable row level security;
revoke all on public.wall_posts, public.wall_clue from public, anon, authenticated;

create or replace function public.wall_read()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'notes', coalesce((select jsonb_agg(jsonb_build_object('team',team,'person',person,'advice',advice) order by team desc)
      from public.wall_posts where not hidden), '[]'::jsonb),
    'clue', coalesce((select clue from public.wall_clue where singleton),'')
  );
$$;

create or replace function public.wall_submit(p_team integer,p_person text,p_advice text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_person text := btrim(regexp_replace(coalesce(p_person,''),'[[:space:]]+',' ','g'));
  v_advice text := btrim(regexp_replace(coalesce(p_advice,''),'[[:space:]]+',' ','g'));
  v_content text;
begin
  if p_team is null or p_team not between 1 and 30 or length(v_person) not between 1 and 80 or length(v_advice) not between 1 and 240 then
    return 'invalid';
  end if;
  v_content := v_person || ' ' || v_advice;
  if v_content ~* 'https?:|www\.|@|([+0-9][ ().-]*){7}|(^|[ !,.?])(זונה|כלבה|מטומטמת|תתאבדי|fuck|bitch)($|[ !,.?])' then
    return 'invalid';
  end if;
  insert into public.wall_posts(team,person,advice) values(p_team,v_person,v_advice) on conflict(team) do nothing;
  if not found then return 'duplicate'; end if;
  return 'saved';
end;
$$;

create or replace function public.wall_report(p_team integer)
returns text language plpgsql security definer set search_path = '' as $$
begin
  update public.wall_posts set reported = true where team = p_team and not hidden and not reported;
  return 'received';
end;
$$;

revoke all on function public.wall_read() from public,anon,authenticated;
revoke all on function public.wall_submit(integer,text,text) from public,anon,authenticated;
revoke all on function public.wall_report(integer) from public,anon,authenticated;
grant execute on function public.wall_read(), public.wall_submit(integer,text,text), public.wall_report(integer) to anon;
notify pgrst, 'reload schema';
commit;
