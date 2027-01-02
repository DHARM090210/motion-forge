-- Apply once to a backed-up Supabase project. Requires public signups OFF.
begin;
create table public.mf_members (
 user_id uuid primary key references auth.users(id), role text not null check(role in ('owner','admin','creator','viewer'))
);
create unique index mf_one_owner on public.mf_members(role) where role='owner';
create function public.mf_role() returns text language sql stable security definer set search_path='' as $$
 select m.role from public.mf_members m join auth.users u on u.id=m.user_id
 where m.user_id=auth.uid() and u.email_confirmed_at is not null
 and (m.role<>'owner' or lower(u.email)=current_setting('request.jwt.claims',true)::jsonb->>'email')
$$;
revoke all on function public.mf_role() from public,anon;
grant execute on function public.mf_role() to authenticated;
create table public.mf_versions (
 id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references auth.users,
 created_at timestamptz not null default now(), file_sha text not null check(file_sha ~ '^[0-9a-f]{64}$'),
 details jsonb not null check(jsonb_typeof(details)='object' and length(details::text)<32000),
 unique(file_sha,author,created_at)
);
create table public.mf_jobs(
 id uuid primary key default gen_random_uuid(),author uuid not null default auth.uid() references auth.users,
 title text not null check(length(title) between 1 and 120), created_at timestamptz not null default now(),
 stage text not null default 'queued' check(stage in ('queued','working','failed','cancelled')),
 attempts int not null default 0 check(attempts between 0 and 3), reason text check(length(reason)<500)
);
create table public.mf_decisions(
 version_id uuid primary key references public.mf_versions, owner_id uuid not null default auth.uid() references auth.users,
 decision text not null check(decision in ('approved','rejected')),checked boolean not null,
 updated_at timestamptz not null default now(), check(decision='rejected' or checked)
);
alter table public.mf_members enable row level security;
alter table public.mf_versions enable row level security;
alter table public.mf_jobs enable row level security;
alter table public.mf_decisions enable row level security;
revoke all on public.mf_members,public.mf_versions,public.mf_jobs,public.mf_decisions from public,anon,authenticated;
grant select on public.mf_members,public.mf_versions,public.mf_jobs,public.mf_decisions to authenticated;
grant insert(file_sha,details) on public.mf_versions to authenticated;
grant insert(title),update(stage,attempts,reason) on public.mf_jobs to authenticated;
grant insert(version_id,decision,checked,updated_at),update(version_id,decision,checked,updated_at) on public.mf_decisions to authenticated;
create policy own_membership on public.mf_members for select to authenticated using(user_id=auth.uid());
create policy read_versions on public.mf_versions for select to authenticated using(public.mf_role() is not null);
create policy add_version on public.mf_versions for insert to authenticated with check(author=auth.uid() and public.mf_role() in ('creator','admin','owner'));
create policy read_jobs on public.mf_jobs for select to authenticated using(public.mf_role() is not null);
create policy add_job on public.mf_jobs for insert to authenticated with check(author=auth.uid() and public.mf_role() in ('creator','admin','owner'));
create policy change_job on public.mf_jobs for update to authenticated using(public.mf_role() in ('admin','owner') or (public.mf_role()='creator' and author=auth.uid()));
create policy read_decisions on public.mf_decisions for select to authenticated using(public.mf_role() is not null);
create policy decide on public.mf_decisions for insert to authenticated with check(public.mf_role()='owner' and owner_id=auth.uid());
create policy reconsider on public.mf_decisions for update to authenticated using(public.mf_role()='owner' and owner_id=auth.uid());
-- Only an encrypted account record is stored remotely in the existing Netlify vault.
-- Reserve the storage namespace with deny rules. Local media never needs a storage grant.
create policy mf_deny_media on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'motion-forge-private') with check(bucket_id<>'motion-forge-private');
commit;
