-- MAMU: enforce motion-only published wallpaper content and index catalogue queries.
alter table public.wallpapers
  add constraint published_wallpapers_must_move
  check (not is_published or content_type <> 'image') not valid;
create index if not exists wallpapers_published_category_order_idx
  on public.wallpapers(category_id, sort_order) where is_published = true;
create index if not exists wallpaper_motion_variants_active_idx
  on public.wallpaper_motion_variants(wallpaper_id, priority desc) where is_active = true;
insert into public.wallpaper_categories(slug,name,description,sort_order,group_key,icon_key,region_scope)
values ('call-screen','Call Screen Themes','Mandhari za skrini ya simu wakati wa simu, kulingana na uwezo wa kila mfumo.',23,'call_theme','phone-call','global')
on conflict (slug) do update set name=excluded.name,description=excluded.description,group_key=excluded.group_key,icon_key=excluded.icon_key,region_scope=excluded.region_scope;
