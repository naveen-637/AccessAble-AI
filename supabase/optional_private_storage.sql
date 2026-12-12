-- Optional manual setup. AccessAble AI does not store raw uploads.
-- Apply only if you need a separate, private bucket for synthetic test assets.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('accessable-private', 'accessable-private', false, 10485760,
        array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/png','image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists accessable_private_add on storage.objects;
drop policy if exists accessable_private_read on storage.objects;
drop policy if exists accessable_private_remove on storage.objects;

create policy accessable_private_add on storage.objects for insert to authenticated
with check (bucket_id = 'accessable-private' and (storage.foldername(name))[1] = (select auth.uid())::text
            and owner_id = (select auth.uid())::text);
create policy accessable_private_read on storage.objects for select to authenticated
using (bucket_id = 'accessable-private' and (storage.foldername(name))[1] = (select auth.uid())::text
       and owner_id = (select auth.uid())::text);
create policy accessable_private_remove on storage.objects for delete to authenticated
using (bucket_id = 'accessable-private' and (storage.foldername(name))[1] = (select auth.uid())::text
       and owner_id = (select auth.uid())::text);
