alter table public.wallpapers add column if not exists is_archived boolean not null default false;
alter table public.wallpapers add column if not exists archived_at timestamptz;
alter table public.wallpapers add column if not exists source_url text;
alter table public.wallpapers add column if not exists license_name text;
alter table public.wallpapers add column if not exists license_url text;
alter table public.wallpapers add column if not exists creator_credit text;
alter table public.wallpaper_motion_variants add column if not exists duration_seconds integer;
alter table public.wallpaper_motion_variants add column if not exists trim_start_seconds numeric;
alter table public.wallpaper_motion_variants add column if not exists trim_end_seconds numeric;
create table if not exists public.wallpaper_sources (
 id uuid primary key default gen_random_uuid(),
 wallpaper_id uuid not null references public.wallpapers(id) on delete cascade,
 source_url text not null,
 source_name text,
 creator text,
 credit text,
 license_name text,
 license_url text,
 verified_at timestamptz,
 verification_note text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists wallpaper_sources_wallpaper_idx on public.wallpaper_sources(wallpaper_id);
alter table public.wallpaper_sources enable row level security;
revoke all on public.wallpaper_sources from anon, authenticated;
grant all on public.wallpaper_sources to service_role;
drop trigger if exists audit_wallpaper_sources_changes on public.wallpaper_sources;
create trigger audit_wallpaper_sources_changes after insert or update or delete on public.wallpaper_sources for each row execute function public.capture_super_admin_audit();
