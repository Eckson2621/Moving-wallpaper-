-- Preserve the two-variant and editorial-source invariants after publication.
drop trigger if exists wallpaper_editorial_publish_guard on public.wallpapers;
create trigger wallpaper_editorial_publish_guard before insert or update of is_published,is_dynamic,scene_type on public.wallpapers for each row execute function public.enforce_wallpaper_editorial_on_publish();

create or replace function public.enforce_published_wallpaper_variant_count()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_wallpaper_id uuid;
begin
 v_wallpaper_id:=case when tg_op='DELETE' then old.wallpaper_id else new.wallpaper_id end;
 if exists(select 1 from public.wallpapers w where w.id=v_wallpaper_id and w.is_published and w.is_dynamic)
    and (select count(*) from public.wallpaper_motion_variants v where v.wallpaper_id=v_wallpaper_id and v.is_active)<2 then
  raise exception 'dynamic_variants_required: a published dynamic wallpaper must keep at least two active motion variants';
 end if;
 return null;
end; $$;
drop trigger if exists published_wallpaper_variant_count_guard on public.wallpaper_motion_variants;
create trigger published_wallpaper_variant_count_guard after insert or update or delete on public.wallpaper_motion_variants for each row execute function public.enforce_published_wallpaper_variant_count();

create or replace function public.enforce_published_wallpaper_editorial_metadata()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare v_wallpaper_id uuid; v_subject text; v_summary text; v_sources jsonb;
begin
 if tg_op='DELETE' then
  v_wallpaper_id:=old.wallpaper_id; v_subject:=null; v_summary:=null; v_sources:=null;
 else
  v_wallpaper_id:=new.wallpaper_id; v_subject:=new.subject_name; v_summary:=new.summary; v_sources:=new.source_references;
 end if;
 if exists(select 1 from public.wallpapers w where w.id=v_wallpaper_id and w.is_published and w.scene_type in ('history','culture','tourism'))
    and (tg_op='DELETE' or length(trim(coalesce(v_subject,'')))=0 or length(trim(coalesce(v_summary,'')))=0 or coalesce(jsonb_typeof(v_sources),'null')<>'array' or jsonb_array_length(coalesce(v_sources,'[]'::jsonb))=0 or coalesce(v_sources->0->>'url','') not like 'https://%') then
  raise exception 'editorial_source_required: published history, culture and tourism wallpapers must retain a subject, summary and HTTPS source';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end; $$;
drop trigger if exists published_wallpaper_editorial_metadata_guard on public.wallpaper_editorial;
create trigger published_wallpaper_editorial_metadata_guard before insert or update or delete on public.wallpaper_editorial for each row execute function public.enforce_published_wallpaper_editorial_metadata();

revoke all on function public.enforce_published_wallpaper_variant_count() from public,anon,authenticated;
revoke all on function public.enforce_published_wallpaper_editorial_metadata() from public,anon,authenticated;
