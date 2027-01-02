-- Invoices, photos and scans go in a private bucket: links work only for signed-in staff.
insert into storage.buckets (id, name, public) values ('files', 'files', false);

create policy staff_files on storage.objects for all to authenticated
  using (bucket_id = 'files' and (select private.my_role()) in ('admin','user'))
  with check (bucket_id = 'files' and (select private.my_role()) in ('admin','user'));
