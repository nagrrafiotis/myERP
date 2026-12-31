-- Lets a script in the owner's Google account read everything, to keep a copy in Google Drive.
-- An admin creates the key in Settings. Only its hash is stored, and it can read but not change anything.
create table private.backup_access (
  only_row boolean primary key default true check (only_row),
  key_hash text not null, created_date timestamptz not null default now(), last_backup_date timestamptz
);
alter table private.backup_access enable row level security;

create function public.create_backup_key() returns text language plpgsql security definer set search_path = '' as $$
declare new_key text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if private.my_role() is distinct from 'admin' then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  insert into private.backup_access (key_hash) values (encode(sha256(new_key::bytea), 'hex'))
  on conflict (only_row) do update set key_hash = excluded.key_hash, created_date = now(), last_backup_date = null;
  return new_key;
end $$;

create function public.delete_backup_key() returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from 'admin' then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  delete from private.backup_access where only_row;
end $$;

-- Null when Google Drive is not connected.
create function public.backup_status() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from 'admin' then raise exception 'Only an admin can do this' using errcode = '42501'; end if;
  return (select jsonb_build_object('created_date', created_date, 'last_backup_date', last_backup_date) from private.backup_access);
end $$;

-- The two below are called only by the "backup" function on the server.
create function public.backup_check(given_key text, finished boolean default false) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if finished then
    update private.backup_access set last_backup_date = now() where key_hash = encode(sha256(given_key::bytea), 'hex');
    return found;
  end if;
  return exists (select 1 from private.backup_access where key_hash = encode(sha256(given_key::bytea), 'hex'));
end $$;

create function public.backup_export() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t text; rows jsonb; tables jsonb := '{}';
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'public' and tablename <> 'app_user' order by 1 loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r) order by r.created_date, r.id), ''[]'') from public.%I r', t) into rows;
    tables := tables || jsonb_build_object(t, rows);
  end loop;
  return jsonb_build_object('app', 'myERP', 'version', 1, 'exported_at', now(), 'tables', tables,
    'users', (select coalesce(jsonb_agg(to_jsonb(u)), '[]') from public.app_user u),
    'files', (select coalesce(jsonb_agg(o.name order by o.name), '[]') from storage.objects o where o.bucket_id = 'files'));
end $$;

revoke all on function public.create_backup_key(), public.delete_backup_key(), public.backup_status(),
  public.backup_check(text, boolean), public.backup_export() from public, anon, authenticated;
grant execute on function public.create_backup_key(), public.delete_backup_key(), public.backup_status() to authenticated;
grant execute on function public.backup_check(text, boolean), public.backup_export() to service_role;
