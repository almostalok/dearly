-- Run once in a new Supabase project. Only the server role reads these tables.
create table public.projects (
 id uuid primary key, owner uuid not null references auth.users on delete cascade,
 name text not null, doc jsonb, updated timestamptz default now(), slug text, repo text, vercel text, live text, head text, lease timestamptz
);
create table public.connections (
 owner uuid references auth.users on delete cascade, provider text, secret text not null, primary key(owner,provider)
);
create table public.deployments (
 id uuid primary key default gen_random_uuid(), project uuid references projects on delete cascade, created timestamptz default now(), provider_id text, status text not null, url text
);
create table public.attempts (visitor text primary key, since timestamptz, hits int);
alter table projects enable row level security;
alter table connections enable row level security;
alter table deployments enable row level security;
alter table attempts enable row level security;
grant all on projects,connections,deployments,attempts to service_role;
create function public.allow_attempt(k text) returns boolean language sql as $$
insert into attempts as a values (k,now(),1) on conflict(visitor) do update
set hits=case when a.since<now()-interval '10 minutes' then 1 else a.hits+1 end,
since=case when a.since<now()-interval '10 minutes' then now() else a.since end
returning hits<=8;
$$;
revoke execute on function public.allow_attempt(text) from public,anon,authenticated;
grant execute on function public.allow_attempt(text) to service_role;
insert into storage.buckets(id,name,public,file_size_limit) values ('media','media',false,12000000);
create policy "Personal uploads" on storage.objects for insert to authenticated with check (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "Read own uploads" on storage.objects for select to authenticated using (bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
