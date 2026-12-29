-- MAMU pan-African content and genuinely moving wallpaper foundation.
-- This migration is additive; it does not remove existing content or subscription data.

alter table public.wallpaper_categories
  add column if not exists group_key text not null default 'mood',
  add column if not exists icon_key text not null default 'sparkles',
  add column if not exists region_scope text not null default 'global';

alter table public.wallpapers
  add column if not exists mood_tags text[] not null default '{}',
  add column if not exists country_code text,
  add column if not exists region_slug text,
  add column if not exists location_name text,
  add column if not exists scene_type text not null default 'art',
  add column if not exists motion_mode text not null default 'loop',
  add column if not exists motion_url text,
  add column if not exists poster_url text,
  add column if not exists loop_duration_seconds integer,
  add column if not exists is_dynamic boolean not null default false,
  add column if not exists editorial_note text,
  add column if not exists source_notes text;

do $$ begin
  alter table public.wallpapers add constraint wallpapers_motion_mode_check
    check (motion_mode in ('loop','time_weather','interactive','live_photo'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.wallpapers add constraint wallpapers_scene_type_check
    check (scene_type in ('emotion','tourism','history','culture','nature','city','abstract','luxury','call_theme','art'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.wallpapers add constraint wallpapers_loop_duration_check
    check (loop_duration_seconds is null or loop_duration_seconds between 2 and 180);
exception when duplicate_object then null; end $$;

create table if not exists public.african_regions (
  slug text primary key, name text not null, description text not null default '',
  sort_order integer not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.african_countries (
  code char(2) primary key, name text not null,
  region_slug text not null references public.african_regions(slug),
  is_active boolean not null default true
);
create table if not exists public.wallpaper_motion_variants (
  id uuid primary key default gen_random_uuid(),
  wallpaper_id uuid not null references public.wallpapers(id) on delete cascade,
  variant_code text not null, asset_path text not null, poster_path text,
  motion_type text not null default 'video',
  time_windows text[] not null default '{}',
  weather_conditions text[] not null default '{}',
  region_codes text[] not null default '{}',
  priority integer not null default 0, is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(wallpaper_id, variant_code),
  constraint motion_variant_type_check check (motion_type in ('video','live_photo','layered','webm'))
);
create table if not exists public.wallpaper_editorial (
  id uuid primary key default gen_random_uuid(),
  wallpaper_id uuid not null unique references public.wallpapers(id) on delete cascade,
  subject_name text, subject_type text not null default 'story',
  country_code char(2) references public.african_countries(code),
  historical_period text, summary text not null default '', legacy text not null default '',
  cultural_context text not null default '',
  source_references jsonb not null default '[]'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint wallpaper_editorial_type_check check (subject_type in ('historical_figure','tourism','cultural_value','story'))
);

alter table public.african_regions enable row level security;
alter table public.african_countries enable row level security;
alter table public.wallpaper_motion_variants enable row level security;
alter table public.wallpaper_editorial enable row level security;

drop policy if exists "public can read active African regions" on public.african_regions;
create policy "public can read active African regions" on public.african_regions for select to anon, authenticated using (is_active);
drop policy if exists "public can read active African countries" on public.african_countries;
create policy "public can read active African countries" on public.african_countries for select to anon, authenticated using (is_active);
drop policy if exists "public can read active motion variants for published wallpapers" on public.wallpaper_motion_variants;
create policy "public can read active motion variants for published wallpapers" on public.wallpaper_motion_variants for select to anon, authenticated using (is_active and exists (select 1 from public.wallpapers w where w.id = wallpaper_id and w.is_published));
drop policy if exists "public can read published editorial" on public.wallpaper_editorial;
create policy "public can read published editorial" on public.wallpaper_editorial for select to anon, authenticated using (is_published and exists (select 1 from public.wallpapers w where w.id = wallpaper_id and w.is_published));

drop policy if exists "admins manage African regions" on public.african_regions;
create policy "admins manage African regions" on public.african_regions for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));
drop policy if exists "admins manage African countries" on public.african_countries;
create policy "admins manage African countries" on public.african_countries for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));
drop policy if exists "admins manage motion variants" on public.wallpaper_motion_variants;
create policy "admins manage motion variants" on public.wallpaper_motion_variants for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));
drop policy if exists "admins manage editorial" on public.wallpaper_editorial;
create policy "admins manage editorial" on public.wallpaper_editorial for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));
drop policy if exists "admins manage wallpaper categories" on public.wallpaper_categories;
create policy "admins manage wallpaper categories" on public.wallpaper_categories for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));
drop policy if exists "admins manage wallpapers" on public.wallpapers;
create policy "admins manage wallpapers" on public.wallpapers for all to authenticated using (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid()))) with check (exists (select 1 from public.admin_roles ar where ar.user_id = (select auth.uid())));

insert into public.african_regions(slug,name,description,sort_order) values
('east','Afrika Mashariki','Milima, fukwe, savanna, miji na urithi wa Afrika Mashariki.',1),
('west','Afrika Magharibi','Historia za falme, muziki, pwani na tamaduni za Afrika Magharibi.',2),
('north','Afrika Kaskazini','Majangwa, milima, miji ya kale na urithi wa Sahara.',3),
('central','Afrika ya Kati','Misitu ya mvua, mito, wanyamapori na tamaduni za Afrika ya Kati.',4),
('south','Afrika Kusini','Savanna, majangwa, milima na miji ya kusini mwa bara.',5)
on conflict (slug) do update set name=excluded.name, description=excluded.description, sort_order=excluded.sort_order;

insert into public.african_countries(code,name,region_slug) values
('DZ','Algeria','north'),('EG','Misri','north'),('LY','Libya','north'),('MA','Morocco','north'),('SD','Sudan','north'),('TN','Tunisia','north'),('EH','Western Sahara','north'),
('AO','Angola','central'),('CM','Cameroon','central'),('CF','Central African Republic','central'),('TD','Chad','central'),('CG','Congo','central'),('CD','DR Congo','central'),('GQ','Equatorial Guinea','central'),('GA','Gabon','central'),('ST','Sao Tome and Principe','central'),
('BI','Burundi','east'),('KM','Comoros','east'),('DJ','Djibouti','east'),('ER','Eritrea','east'),('ET','Ethiopia','east'),('KE','Kenya','east'),('MG','Madagascar','east'),('MW','Malawi','east'),('MU','Mauritius','east'),('MZ','Mozambique','east'),('RW','Rwanda','east'),('SC','Seychelles','east'),('SO','Somalia','east'),('SS','South Sudan','east'),('TZ','Tanzania','east'),('UG','Uganda','east'),('ZM','Zambia','east'),('ZW','Zimbabwe','east'),
('BJ','Benin','west'),('BF','Burkina Faso','west'),('CV','Cabo Verde','west'),('CI','Cote d’Ivoire','west'),('GM','Gambia','west'),('GH','Ghana','west'),('GN','Guinea','west'),('GW','Guinea-Bissau','west'),('LR','Liberia','west'),('ML','Mali','west'),('MR','Mauritania','west'),('NE','Niger','west'),('NG','Nigeria','west'),('SN','Senegal','west'),('SL','Sierra Leone','west'),('TG','Togo','west'),
('BW','Botswana','south'),('LS','Lesotho','south'),('NA','Namibia','south'),('ZA','South Africa','south'),('SZ','Eswatini','south')
on conflict (code) do update set name=excluded.name, region_slug=excluded.region_slug;

insert into public.wallpaper_categories(slug,name,description,sort_order,group_key,icon_key,region_scope) values
('happiness','Furaha','Sherehe, familia, mafanikio na nyakati za furaha.',11,'emotion','smile','global'),
('love','Mapenzi','Mahaba, upendo, ndoa na mahusiano.',12,'emotion','heart','global'),
('african-history','Historia ya Afrika','Makamanda, viongozi, falme na mashujaa wenye historia iliyothibitishwa.',14,'history','landmark','africa'),
('african-tourism','Utalii wa Afrika','Vivutio, hifadhi, milima, fukwe na miji ya Afrika.',15,'tourism','mountain','africa'),
('african-values','Maadili ya Afrika','Utu, heshima, ukarimu, mshikamano na hekima za jamii.',16,'culture','users','africa'),
('tanzania-dynamic','Tanzania Inayobadilika','Mandhari ya Tanzania yanayoendana na muda na hali ya hewa.',17,'dynamic','cloud-sun','TZ'),
('africa-east','Afrika Mashariki','Mandhari na urithi wa nchi za Afrika Mashariki.',18,'region','globe','east'),
('africa-west','Afrika Magharibi','Mandhari na urithi wa nchi za Afrika Magharibi.',19,'region','globe','west'),
('africa-north','Afrika Kaskazini','Mandhari na urithi wa nchi za Afrika Kaskazini.',20,'region','globe','north'),
('africa-central','Afrika ya Kati','Mandhari na urithi wa nchi za Afrika ya Kati.',21,'region','globe','central'),
('africa-south','Afrika Kusini','Mandhari na urithi wa nchi za Afrika Kusini.',22,'region','globe','south')
on conflict (slug) do update set name=excluded.name, description=excluded.description, group_key=excluded.group_key, icon_key=excluded.icon_key, region_scope=excluded.region_scope;

insert into public.app_settings(key,value) values
('wallpaper_modes','{"default":"smart_auto","available":["smart_auto","manual"],"fallback":"time_only"}'::jsonb),
('dynamic_wallpaper_rules','{"dayparts":["sunrise","morning","noon","sunset","night"],"weather":["clear","cloudy","rain","storm","fog"],"location_enabled":true,"location_optional":true}'::jsonb),
('supported_motion_formats','{"android":["mp4","webm","layered"],"ios":["live_photo","video_preview"],"web":["mp4","webm"]}'::jsonb)
on conflict (key) do update set value=excluded.value, updated_at=now();
