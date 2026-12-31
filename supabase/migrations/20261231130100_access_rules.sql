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

alter table public.bank_transaction enable row level security;
revoke all on public.bank_transaction from anon, authenticated;
grant select, insert, update, delete on public.bank_transaction to authenticated;
create policy staff on public.bank_transaction for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

alter table public.board enable row level security;
revoke all on public.board from anon, authenticated;
grant select, insert, update, delete on public.board to authenticated;
create policy staff on public.board for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.budget_item enable row level security;
revoke all on public.budget_item from anon, authenticated;
grant select, insert, update, delete on public.budget_item to authenticated;
create policy staff on public.budget_item for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.budget_item for select to authenticated
  using (project_id = (select private.my_project()));

alter table public.budget_template enable row level security;
revoke all on public.budget_template from anon, authenticated;
grant select, insert, update, delete on public.budget_template to authenticated;
create policy staff on public.budget_template for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.category_rule enable row level security;
revoke all on public.category_rule from anon, authenticated;
grant select, insert, update, delete on public.category_rule to authenticated;
create policy staff on public.category_rule for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.construction_note enable row level security;
revoke all on public.construction_note from anon, authenticated;
grant select, insert, update, delete on public.construction_note to authenticated;
create policy staff on public.construction_note for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.contact enable row level security;
revoke all on public.contact from anon, authenticated;
grant select, insert, update, delete on public.contact to authenticated;
create policy staff on public.contact for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.dropdown_list enable row level security;
revoke all on public.dropdown_list from anon, authenticated;
grant select, insert, update, delete on public.dropdown_list to authenticated;
create policy staff on public.dropdown_list for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.employee enable row level security;
revoke all on public.employee from anon, authenticated;
grant select, insert, update, delete on public.employee to authenticated;
create policy staff on public.employee for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

alter table public.expense enable row level security;
revoke all on public.expense from anon, authenticated;
grant select, insert, update, delete on public.expense to authenticated;
create policy staff on public.expense for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.expense for select to authenticated
  using (project_id = (select private.my_project()));

alter table public.general_expense enable row level security;
revoke all on public.general_expense from anon, authenticated;
grant select, insert, update, delete on public.general_expense to authenticated;
create policy staff on public.general_expense for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.general_income enable row level security;
revoke all on public.general_income from anon, authenticated;
grant select, insert, update, delete on public.general_income to authenticated;
create policy staff on public.general_income for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.income enable row level security;
revoke all on public.income from anon, authenticated;
grant select, insert, update, delete on public.income to authenticated;
create policy staff on public.income for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.income for select to authenticated
  using (project_id = (select private.my_project()));

alter table public.insurance_contribution enable row level security;
revoke all on public.insurance_contribution from anon, authenticated;
grant select, insert, update, delete on public.insurance_contribution to authenticated;
create policy staff on public.insurance_contribution for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

alter table public.invoice enable row level security;
revoke all on public.invoice from anon, authenticated;
grant select, insert, update, delete on public.invoice to authenticated;
create policy staff on public.invoice for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.invoice for select to authenticated
  using (project_id = (select private.my_project()));

alter table public.item enable row level security;
revoke all on public.item from anon, authenticated;
grant select, insert, update, delete on public.item to authenticated;
create policy staff on public.item for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.meeting enable row level security;
revoke all on public.meeting from anon, authenticated;
grant select, insert, update, delete on public.meeting to authenticated;
create policy staff on public.meeting for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.monthly_contribution enable row level security;
revoke all on public.monthly_contribution from anon, authenticated;
grant select, insert, update, delete on public.monthly_contribution to authenticated;
create policy staff on public.monthly_contribution for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

alter table public.offer enable row level security;
revoke all on public.offer from anon, authenticated;
grant select, insert, update, delete on public.offer to authenticated;
create policy staff on public.offer for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.payment_source enable row level security;
revoke all on public.payment_source from anon, authenticated;
grant select, insert, update, delete on public.payment_source to authenticated;
create policy staff on public.payment_source for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.payroll enable row level security;
revoke all on public.payroll from anon, authenticated;
grant select, insert, update, delete on public.payroll to authenticated;
create policy staff on public.payroll for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');

alter table public.project enable row level security;
revoke all on public.project from anon, authenticated;
grant select, insert, update, delete on public.project to authenticated;
create policy staff on public.project for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.project for select to authenticated
  using (id = (select private.my_project()));

alter table public.project_phase enable row level security;
revoke all on public.project_phase from anon, authenticated;
grant select, insert, update, delete on public.project_phase to authenticated;
create policy staff on public.project_phase for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads on public.project_phase for select to authenticated
  using ((select private.my_role()) = 'client');

alter table public.project_update enable row level security;
revoke all on public.project_update from anon, authenticated;
grant select, insert, update, delete on public.project_update to authenticated;
create policy staff on public.project_update for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));

alter table public.subcategory enable row level security;
revoke all on public.subcategory from anon, authenticated;
grant select, insert, update, delete on public.subcategory to authenticated;
create policy staff on public.subcategory for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads on public.subcategory for select to authenticated
  using ((select private.my_role()) = 'client');

alter table public.task enable row level security;
revoke all on public.task from anon, authenticated;
grant select, insert, update, delete on public.task to authenticated;
create policy staff on public.task for all to authenticated
  using ((select private.my_role()) in ('admin','user')) with check ((select private.my_role()) in ('admin','user'));
create policy client_reads_own_project on public.task for select to authenticated
  using (project_id = (select private.my_project()));

alter table public.work_days_report enable row level security;
revoke all on public.work_days_report from anon, authenticated;
grant select, insert, update, delete on public.work_days_report to authenticated;
create policy staff on public.work_days_report for all to authenticated
  using ((select private.my_role()) = 'admin') with check ((select private.my_role()) = 'admin');
