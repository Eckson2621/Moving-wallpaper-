-- Validate additive motion constraints and require source-backed editorial metadata.
alter table public.wallpapers validate constraint wallpapers_motion_mode_check;
alter table public.wallpapers validate constraint wallpapers_scene_type_check;
alter table public.wallpapers validate constraint wallpapers_loop_duration_check;
alter table public.wallpapers validate constraint published_wallpapers_must_move;
create or replace function public.enforce_wallpaper_editorial_on_publish()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.is_published and new.scene_type in ('history','culture','tourism') then
  if not exists(select 1 from public.wallpaper_editorial e where e.wallpaper_id=new.id and length(trim(e.subject_name))>0 and length(trim(e.summary))>0 and jsonb_typeof(e.source_references)='array' and jsonb_array_length(e.source_references)>0 and coalesce(e.source_references->0->>'url','') like 'https://%') then
   raise exception 'editorial_source_required: add a subject, summary and HTTPS source before publishing';
  end if;
 end if;
 return new;
end; $$;
drop trigger if exists wallpaper_editorial_publish_guard on public.wallpapers;
create trigger wallpaper_editorial_publish_guard before insert or update of is_published on public.wallpapers for each row execute function public.enforce_wallpaper_editorial_on_publish();
