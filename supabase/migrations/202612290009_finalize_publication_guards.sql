-- Finalize MAMU editorial and dynamic-motion publication guards.
alter table public.wallpapers validate constraint wallpapers_motion_mode_check;
alter table public.wallpapers validate constraint wallpapers_scene_type_check;
alter table public.wallpapers validate constraint wallpapers_loop_duration_check;
alter table public.wallpapers validate constraint published_wallpapers_must_move;
alter table public.wallpapers validate constraint published_wallpapers_require_motion_asset;
alter table public.wallpapers validate constraint premium_motion_must_be_private;
create or replace function public.enforce_wallpaper_editorial_on_publish()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.is_published and new.scene_type in ('history','culture','tourism') then
  if not exists(select 1 from public.wallpaper_editorial e where e.wallpaper_id=new.id and length(trim(e.subject_name))>0 and length(trim(e.summary))>0 and jsonb_typeof(e.source_references)='array' and jsonb_array_length(e.source_references)>0 and coalesce(e.source_references->0->>'url','') like 'https://%') then
   raise exception 'editorial_source_required: add a subject, summary and HTTPS source before publishing';
  end if;
 end if;
 if new.is_published and new.is_dynamic then
  if (select count(*) from public.wallpaper_motion_variants v where v.wallpaper_id=new.id and v.is_active)<2 then
   raise exception 'dynamic_variants_required: add at least two time/weather motion variants before publishing';
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists wallpaper_editorial_publish_guard on public.wallpapers;
create trigger wallpaper_editorial_publish_guard before insert or update of is_published on public.wallpapers for each row execute function public.enforce_wallpaper_editorial_on_publish();
revoke all on function public.enforce_wallpaper_editorial_on_publish() from public,anon,authenticated;
drop policy if exists "MAMU public poster read" on storage.objects;
