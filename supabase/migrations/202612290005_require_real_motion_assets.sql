-- Published wallpapers must have moving media; premium media must stay in private storage.
do $$ begin
  alter table public.wallpapers add constraint published_wallpapers_require_motion_asset
    check (not is_published or asset_path is not null or motion_url is not null);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.wallpapers add constraint premium_motion_must_be_private
    check (not is_premium or motion_url is null);
exception when duplicate_object then null; end $$;
