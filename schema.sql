-- Run once in a new Supabase project. No credentials belong here.
begin;
create schema if not exists wish_private;
revoke all on schema wish_private from public,anon,authenticated;
create table wish_private.admins(uid uuid primary key references auth.users(id) on delete cascade);
create table wish_private.visitors(id uuid primary key, last_sent timestamptz not null);
alter table wish_private.visitors enable row level security;
create table wish_private.cards(
 id uuid primary key, seq bigint generated always as identity unique,
 created_at timestamptz default now() not null, img text not null, thumb text not null
);
create index wish_created on wish_private.cards(created_at);
create table wish_private.state(singleton boolean primary key default true check(singleton),revision bigint not null default 0);
insert into wish_private.state default values;
alter table wish_private.cards enable row level security;
alter table wish_private.admins enable row level security;
alter table wish_private.state enable row level security;
create function public.wish_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from wish_private.admins where uid=auth.uid())
$$;
create function public.wish_index(known bigint) returns jsonb language sql stable security definer set search_path='' as $$
 select case when known=revision then null else jsonb_build_object('revision',revision,'ids',
 coalesce((select jsonb_agg(id order by seq desc) from wish_private.cards),'[]'::jsonb)) end from wish_private.state
$$;
create function public.wish_get(ids uuid[], originals boolean) returns table(id uuid,img text)
language sql stable security definer set search_path='' as $$
 select c.id,case when originals then c.img else c.thumb end from wish_private.cards c
 where c.id=any(ids) limit 40
$$;
create function public.wish_add(card_id uuid, png text, preview text, visitor_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare admin boolean:=public.wish_admin(); source text; raw bytea; remaining integer;
begin
 if png is null or preview is null or length(png)>500000 or length(preview)>65000 then raise exception 'image size'; end if;
 foreach source in array array[png,preview] loop
  if left(source,22)<>'data:image/png;base64,' then raise exception 'format'; end if;
  raw:=decode(substr(source,23),'base64');
  if length(raw)<33 or substring(raw from 1 for 8)<>decode('89504e470d0a1a0a','hex')
    or substring(raw from 13 for 4)<>decode('49484452','hex')
    or substring(raw from 17 for 8) not in (decode('000003c000000280','hex'),decode('000000f0000000a0','hex')) then raise exception 'dimensions'; end if;
 end loop;
 perform 1 from wish_private.state for update;
 if exists(select 1 from wish_private.cards where id=card_id) then return; end if;
 if not admin then
  if visitor_id is null then raise exception 'visitor required'; end if;
  select ceil(extract(epoch from last_sent + interval '3 minutes' - clock_timestamp()))::integer into remaining
    from wish_private.visitors where id=visitor_id;
  if remaining>0 then raise exception 'wish_wait:%',remaining; end if;
  delete from wish_private.visitors where last_sent <= clock_timestamp()-interval '3 minutes';
  insert into wish_private.visitors values(visitor_id,clock_timestamp());
 end if;
 if not admin and ((select count(*) from wish_private.cards where created_at>now()-interval '1 minute')>=120
 or (select count(*) from wish_private.cards)>=2500) then raise exception 'capacity'; end if;
 insert into wish_private.cards(id,img,thumb) values(card_id,png,preview);
 update wish_private.state set revision=revision+1 where singleton=true;
end $$;
create function public.wish_remove(ids uuid[]) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.wish_admin() then raise exception 'denied'; end if;
 perform 1 from wish_private.state for update;
 delete from wish_private.cards where id=any(ids);
 update wish_private.state set revision=revision+1 where singleton=true;
end $$;
revoke all on function public.wish_admin(), public.wish_remove(uuid[]), public.wish_get(uuid[],boolean), public.wish_index(bigint), public.wish_add(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.wish_admin(), public.wish_remove(uuid[]) to authenticated;
grant execute on function public.wish_get(uuid[],boolean), public.wish_index(bigint), public.wish_add(uuid,text,text,uuid) to anon,authenticated;
commit;
