create extension if not exists pgcrypto;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

update public.profiles
set full_name = left(btrim(coalesce(full_name, '')), 80)
where char_length(coalesce(full_name, '')) > 80;

do $mig$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_full_name_length_check'
  ) then
    alter table public.profiles
    add constraint profiles_full_name_length_check
    check (char_length(full_name) <= 80);
  end if;
end;
$mig$;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  category text check (category is null or char_length(category) <= 80),
  description text not null check (char_length(description) between 2 and 700),
  image_url text check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://')),
  link_url text check (link_url is null or (char_length(link_url) <= 2048 and link_url ~* '^https://')),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  category text check (category is null or char_length(category) <= 80),
  description text not null check (char_length(description) between 2 and 700),
  image_url text check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://')),
  link_url text check (link_url is null or (char_length(link_url) <= 2048 and link_url ~* '^https://')),
  is_published boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_title_length_check') then
    alter table public.services add constraint services_title_length_check check (char_length(title) between 2 and 120);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_category_length_check') then
    alter table public.services add constraint services_category_length_check check (category is null or char_length(category) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_description_length_check') then
    alter table public.services add constraint services_description_length_check check (char_length(description) between 2 and 700);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_image_https_check') then
    alter table public.services add constraint services_image_https_check check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_link_https_check') then
    alter table public.services add constraint services_link_https_check check (link_url is null or (char_length(link_url) <= 2048 and link_url ~* '^https://'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.services'::regclass and conname = 'services_sort_order_check') then
    alter table public.services add constraint services_sort_order_check check (sort_order >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_title_length_check') then
    alter table public.projects add constraint projects_title_length_check check (char_length(title) between 2 and 120);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_category_length_check') then
    alter table public.projects add constraint projects_category_length_check check (category is null or char_length(category) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_description_length_check') then
    alter table public.projects add constraint projects_description_length_check check (char_length(description) between 2 and 700);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_image_https_check') then
    alter table public.projects add constraint projects_image_https_check check (image_url is null or (char_length(image_url) <= 2048 and image_url ~* '^https://'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_link_https_check') then
    alter table public.projects add constraint projects_link_https_check check (link_url is null or (char_length(link_url) <= 2048 and link_url ~* '^https://'));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.projects'::regclass and conname = 'projects_sort_order_check') then
    alter table public.projects add constraint projects_sort_order_check check (sort_order >= 0);
  end if;
end;
$mig$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists services_set_updated_at on public.services;
create trigger services_set_updated_at
before update on public.services
for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_full_name text;
begin
  v_full_name := left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 80);
  insert into public.profiles (user_id, full_name)
  values (new.id, v_full_name)
  on conflict (user_id) do nothing;
  return new;
end;
$fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_axis_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_axis_admin() from public;
grant execute on function public.is_axis_admin() to authenticated;

alter table public.profiles enable row level security;
alter table public.admin_users enable row level security;
alter table public.services enable row level security;
alter table public.projects enable row level security;

revoke all on public.profiles from anon, authenticated;
revoke all on public.admin_users from anon, authenticated;
revoke all on public.services from anon, authenticated;
revoke all on public.projects from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select on public.services, public.projects to anon, authenticated;
grant insert, update, delete on public.services, public.projects to authenticated;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Published content is public and admins can read all" on public.services;
drop policy if exists "Public can read published services" on public.services;
drop policy if exists "Admins can read all services" on public.services;
create policy "Public can read published services"
on public.services for select
to anon, authenticated
using (is_published = true);

create policy "Admins can read all services"
on public.services for select
to authenticated
using (public.is_axis_admin());

drop policy if exists "Admins can manage services" on public.services;
create policy "Admins can manage services"
on public.services for all
to authenticated
using (public.is_axis_admin())
with check (public.is_axis_admin());

drop policy if exists "Published content is public and admins can read all" on public.projects;
drop policy if exists "Public can read published projects" on public.projects;
drop policy if exists "Admins can read all projects" on public.projects;
create policy "Public can read published projects"
on public.projects for select
to anon, authenticated
using (is_published = true);

create policy "Admins can read all projects"
on public.projects for select
to authenticated
using (public.is_axis_admin());

drop policy if exists "Admins can manage projects" on public.projects;
create policy "Admins can manage projects"
on public.projects for all
to authenticated
using (public.is_axis_admin())
with check (public.is_axis_admin());

create index if not exists services_published_order_idx on public.services (is_published, sort_order, created_at);
create index if not exists projects_published_order_idx on public.projects (is_published, sort_order, created_at);

-- After creating the owner's Auth account, add its Auth user UUID here:
-- insert into public.admin_users (user_id) values ('AUTH_USER_UUID');
create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  phone text not null check (phone ~ '^[0-9]{8,15}$'),
  email text check (email is null or char_length(email) <= 160),
  company text not null check (char_length(company) between 2 and 120),
  service text not null check (char_length(service) between 2 and 120),
  website text check (website is null or (char_length(website) <= 300 and website ~* '^https://')),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in ('new','reviewing','contacted','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contact_rate_limits (
  ip_hash text primary key check (char_length(ip_hash) = 64),
  window_start timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

drop trigger if exists contact_requests_set_updated_at on public.contact_requests;
create trigger contact_requests_set_updated_at
before update on public.contact_requests
for each row execute function public.set_updated_at();

alter table public.contact_requests enable row level security;
alter table public.contact_rate_limits enable row level security;
revoke all on public.contact_requests from anon, authenticated;
revoke all on public.contact_rate_limits from anon, authenticated;
grant select, update (status) on public.contact_requests to authenticated;

drop policy if exists "Admins can read contact requests" on public.contact_requests;
create policy "Admins can read contact requests"
on public.contact_requests for select
to authenticated
using (public.is_axis_admin());

drop policy if exists "Admins can update contact request status" on public.contact_requests;
create policy "Admins can update contact request status"
on public.contact_requests for update
to authenticated
using (public.is_axis_admin())
with check (public.is_axis_admin());

create or replace function public.submit_contact_request(
  p_name text,
  p_phone text,
  p_email text,
  p_company text,
  p_service text,
  p_website text,
  p_message text,
  p_ip_hash text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_id uuid;
  v_count integer;
begin
  if char_length(coalesce(p_ip_hash,'')) <> 64 then
    raise exception 'invalid_request';
  end if;
  insert into public.contact_rate_limits (ip_hash, window_start, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_start = case when public.contact_rate_limits.window_start < now() - interval '10 minutes' then now() else public.contact_rate_limits.window_start end,
        request_count = case when public.contact_rate_limits.window_start < now() - interval '10 minutes' then 1 else public.contact_rate_limits.request_count + 1 end
  returning request_count into v_count;
  if v_count > 5 then
    raise exception 'rate_limited';
  end if;
  insert into public.contact_requests (name, phone, email, company, service, website, message)
  values (btrim(p_name), p_phone, nullif(btrim(coalesce(p_email,'')),''), btrim(p_company), btrim(p_service), nullif(btrim(coalesce(p_website,'')),''), btrim(p_message))
  returning id into v_id;
  return v_id;
end;
$fn$;

revoke all on function public.submit_contact_request(text,text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_contact_request(text,text,text,text,text,text,text,text) to service_role;
