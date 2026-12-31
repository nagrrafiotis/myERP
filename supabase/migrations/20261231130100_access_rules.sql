-- Access rules. Nobody reads or writes anything without signing in.
-- Roles: admin (everything), user (daily work, no payroll/bank/insurance),
-- client (reads only their own project), pending (nothing; every new account starts here).

create table public.app_user (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'pending' check (role in ('admin','user','client','pending')),
  allowed_project_id text,
  logo_url text,
  last_settings_saved_date timestamptz,
  last_backup_download_date timestamptz,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create trigger touch before update on public.app_user for each row execute function private.touch();

create function private.on_signup() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_user (id, email, full_name)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name');
  return new;
end $$;
revoke all on function private.on_signup() from public;
create trigger on_signup after insert on auth.users for each row execute function private.on_signup();

-- security definer: these read app_user without triggering its own rules.
create function private.my_role() returns text language sql stable security definer set search_path = '' as
$$ select role from public.app_user where id = (select auth.uid()) $$;
create function private.my_project() returns text language sql stable security definer set search_path = '' as
$$ select allowed_project_id from public.app_user where id = (select auth.uid()) and role = 'client' $$;
revoke all on function private.my_role(), private.my_project() from public;
grant execute on function private.my_role(), private.my_project() to authenticated;

alter table public.app_user enable row level security;
revoke all on public.app_user from anon, authenticated;
grant select on public.app_user to authenticated;
-- A person can change these columns on their own row, never their role or project.
grant update (full_name, logo_url, last_settings_saved_date, last_backup_download_date) on public.app_user to authenticated;
create policy read_self_or_staff on public.app_user for select to authenticated
  using (id = (select auth.uid()) or (select private.my_role()) in ('admin','user'));
create policy update_self on public.app_user for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Only an admin changes roles, through this function.
create function public.set_user_access(target uuid, new_role text, project text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if private.my_role() is distinct from 'admin' then
    raise exception 'Only an admin can change access' using errcode = '42501';
  end if;
  if target = auth.uid() and new_role <> 'admin' then
    raise exception 'An admin cannot remove their own admin role';
  end if;
  update public.app_user
     set role = new_role, allowed_project_id = case when new_role = 'client' then project end
   where id = target;
end $$;
revoke all on function public.set_user_access(uuid, text, text) from public, anon;
grant execute on function public.set_user_access(uuid, text, text) to authenticated;

do $$ declare
  t text;
  admin_only text[] := array['bank_transaction','employee','insurance_contribution','monthly_contribution','payroll','work_days_report'];
  client_own text[] := array['budget_item','expense','income','invoice','project','task'];
  client_lists text[] := array['project_phase','subcategory'];
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'app_user' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy staff on public.%I for all to authenticated using ((select private.my_role()) = any(%L)) with check ((select private.my_role()) = any(%L))',
      t, case when t = any(admin_only) then array['admin'] else array['admin','user'] end,
         case when t = any(admin_only) then array['admin'] else array['admin','user'] end);
    if t = any(client_own) then
      execute format('create policy client_reads_own_project on public.%I for select to authenticated using (%I = (select private.my_project()))',
        t, case when t = 'project' then 'id' else 'project_id' end);
    elsif t = any(client_lists) then
      execute format('create policy client_reads on public.%I for select to authenticated using ((select private.my_role()) = ''client'')', t);
    end if;
  end loop;
end $$;
