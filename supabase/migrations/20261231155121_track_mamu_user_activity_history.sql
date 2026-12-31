create table if not exists public.user_activity_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 event_type text not null check (event_type in ('wallpaper_locked','wallpaper_unlocked','wallpaper_previewed','app_open','subscription_view')),
 wallpaper_id uuid references public.wallpapers(id) on delete set null,
 category_slug text,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index if not exists user_activity_events_user_created_idx on public.user_activity_events(user_id,created_at desc);
alter table public.user_activity_events enable row level security;
revoke all on public.user_activity_events from anon,authenticated;
grant select,insert on public.user_activity_events to authenticated;
grant all on public.user_activity_events to service_role;
create policy "active users read own activity" on public.user_activity_events for select to authenticated
using (user_id=(select auth.uid()) and private.is_account_active());
create policy "active users record own activity" on public.user_activity_events for insert to authenticated
with check (user_id=(select auth.uid()) and private.is_account_active());
