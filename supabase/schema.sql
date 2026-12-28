create table if not exists public.site_content (
    id text primary key check (id = 'main'),
    content jsonb not null,
    updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;
grant select on public.site_content to anon, authenticated;
grant insert, update on public.site_content to authenticated;

drop policy if exists "Public can read portfolio content" on public.site_content;
create policy "Public can read portfolio content"
    on public.site_content
    for select
    to anon, authenticated
    using (true);

drop policy if exists "Portfolio admins can create content" on public.site_content;
create policy "Portfolio admins can create content"
    on public.site_content
    for insert
    to authenticated
    with check ((auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true');

drop policy if exists "Portfolio admins can update content" on public.site_content;
create policy "Portfolio admins can update content"
    on public.site_content
    for update
    to authenticated
    using ((auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true')
    with check ((auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'portfolio-assets',
    'portfolio-assets',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read portfolio assets" on storage.objects;
create policy "Public can read portfolio assets"
    on storage.objects
    for select
    to anon, authenticated
    using (bucket_id = 'portfolio-assets');

drop policy if exists "Portfolio admins can upload assets" on storage.objects;
create policy "Portfolio admins can upload assets"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'portfolio-assets'
        and (auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true'
    );

drop policy if exists "Portfolio admins can update assets" on storage.objects;
create policy "Portfolio admins can update assets"
    on storage.objects
    for update
    to authenticated
    using (
        bucket_id = 'portfolio-assets'
        and (auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true'
    )
    with check (
        bucket_id = 'portfolio-assets'
        and (auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true'
    );

drop policy if exists "Portfolio admins can delete assets" on storage.objects;
create policy "Portfolio admins can delete assets"
    on storage.objects
    for delete
    to authenticated
    using (
        bucket_id = 'portfolio-assets'
        and (auth.jwt() -> 'app_metadata' ->> 'portfolio_admin') = 'true'
    );

do $$
begin
    if exists (
        select 1
        from pg_publication
        where pubname = 'supabase_realtime'
    ) and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'site_content'
    ) then
        execute 'alter publication supabase_realtime add table public.site_content';
    end if;
end
$$;

-- After creating the admin account in Supabase Auth, run this once and replace
-- YOUR_ADMIN_EMAIL with that account's email. The service-role key is not needed.
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
--     || '{"portfolio_admin": true}'::jsonb
-- where email = lower('YOUR_ADMIN_EMAIL');
