drop policy if exists "MAMU active account access" on storage.objects;
create policy "MAMU active account access" on storage.objects as restrictive for all to anon, authenticated
using (private.is_account_active()) with check (private.is_account_active());
