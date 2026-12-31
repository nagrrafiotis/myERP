-- ERP schema, translated from base44/entities/*.jsonc.
-- Ids stay text so records exported from Base44 keep their ids and links.
-- project_id and similar links are indexed but have no foreign keys yet: old data
-- may contain links to deleted records. Add the keys after the import is checked.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_date := now(); return new; end $$;

create table public.bank_transaction (
  id text primary key default gen_random_uuid()::text,
  "date" date,
  "description" text,
  "amount" numeric,
  "transaction_type" text,
  "payment_source" text,
  "reference" text,
  "counterparty" text,
  "reconciled" boolean default false,
  "reconciled_with" text,
  "reconciled_id" text,
  "reconciled_note" text,
  "notes" text,
  "file_url" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.bank_transaction for each row execute function private.touch();

create table public.board (
  id text primary key default gen_random_uuid()::text,
  "title" text,
  "description" text,
  "color" text default '#0073EA',
  "visibility" text default 'private',
  "view_type" text default 'table',
  "columns" jsonb,
  "groups" jsonb,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.board for each row execute function private.touch();

create table public.budget_item (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "source_offer_id" text,
  "category" text,
  "subcategory" text,
  "description" text,
  "quantity" numeric default 1,
  "unit" text,
  "unit_cost" numeric,
  "total_cost" numeric,
  "vat_percent" numeric,
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.budget_item (project_id);
create index on public.budget_item (source_offer_id);
create trigger touch before update on public.budget_item for each row execute function private.touch();

create table public.budget_template (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  "category" text,
  "subcategory" text,
  "description" text,
  "unit" text,
  "unit_cost" numeric,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.budget_template for each row execute function private.touch();

create table public.category_rule (
  id text primary key default gen_random_uuid()::text,
  "keyword" text,
  "category" text,
  "subcategory" text,
  "priority" numeric default 0,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.category_rule for each row execute function private.touch();

create table public.construction_note (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "date" date,
  "weather" jsonb,
  "technicians" jsonb,
  "engineers" jsonb,
  "subcontractors" jsonb,
  "visitors" jsonb,
  "equipment_used" jsonb,
  "materials_delivered" jsonb,
  "safety_observations" text,
  "photos" jsonb,
  "notes" text,
  "work_performed" text,
  "issues" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.construction_note (project_id);
create trigger touch before update on public.construction_note for each row execute function private.touch();

create table public.contact (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  "afm" text,
  "eponymia" text,
  "doy" text,
  "address" text,
  "city" text,
  "postal_code" text,
  "emails" jsonb,
  "phones" jsonb,
  "iban" text,
  "website" text,
  "company" text,
  "position" text,
  "category" text default 'other',
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.contact for each row execute function private.touch();

create table public.dropdown_list (
  id text primary key default gen_random_uuid()::text,
  "list_name" text,
  "options" jsonb,
  "colors" jsonb,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.dropdown_list for each row execute function private.touch();

create table public.employee (
  id text primary key default gen_random_uuid()::text,
  "employee_name" text,
  "employee_afm" text,
  "employee_amka" text,
  "specialty" text,
  "contract_type" text,
  "bank_name" text,
  "bank_account" text,
  "basic_salary" numeric,
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.employee for each row execute function private.touch();

create table public.expense (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "category" text,
  "subcategory" text,
  "payee" text,
  "description" text,
  "date" date,
  "amount" numeric,
  "payment_source" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.expense (project_id);
create trigger touch before update on public.expense for each row execute function private.touch();

create table public.general_expense (
  id text primary key default gen_random_uuid()::text,
  "description" text,
  "expense_type" text default 'operational',
  "project_id" text,
  "project_name" text,
  "category" text,
  "amount" numeric,
  "date" date,
  "payment_source" text,
  "payee" text,
  "partner" text,
  "notes" text,
  "file_url" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.general_expense (project_id);
create trigger touch before update on public.general_expense for each row execute function private.touch();

create table public.general_income (
  id text primary key default gen_random_uuid()::text,
  "description" text,
  "income_type" text default 'operational',
  "project_id" text,
  "project_name" text,
  "category" text,
  "net_amount" numeric,
  "vat_amount" numeric,
  "total_amount" numeric,
  "date" date,
  "payment_source" text,
  "payer" text,
  "invoice_number" text,
  "notes" text,
  "file_url" text,
  "transferred" boolean default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.general_income (project_id);
create trigger touch before update on public.general_income for each row execute function private.touch();

create table public.income (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "source" text,
  "description" text,
  "date" date,
  "amount" numeric,
  "payment_source" text,
  "category" text default 'sales',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.income (project_id);
create trigger touch before update on public.income for each row execute function private.touch();

create table public.insurance_contribution (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "full_name" text,
  "payee" text,
  "work_phase" text,
  "work_month" text,
  "num_stamps" numeric,
  "salary_amount" numeric,
  "notes" text,
  "sent_to_expense" boolean default false,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.insurance_contribution (project_id);
create trigger touch before update on public.insurance_contribution for each row execute function private.touch();

create table public.invoice (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "invoice_number" text,
  "vendor_client" text,
  "vendor_eponymia" text,
  "vendor_afm" text,
  "date" date,
  "due_date" date,
  "type" text,
  "category" text,
  "subcategory" text,
  "payment_source" text,
  "payment_method" text,
  "description" text,
  "items" jsonb,
  "subtotal" numeric,
  "tax_amount" numeric,
  "total_amount" numeric,
  "notes" text,
  "image_url" text,
  "status" text default 'pending',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.invoice (project_id);
create trigger touch before update on public.invoice for each row execute function private.touch();

create table public.item (
  id text primary key default gen_random_uuid()::text,
  "board_id" text,
  "group_id" text,
  "title" text,
  "order_index" numeric,
  "data" jsonb,
  "priority" text default 'medium',
  "color" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.item (board_id);
create trigger touch before update on public.item for each row execute function private.touch();

create table public.meeting (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "title" text,
  "date" date,
  "time" text,
  "location" text,
  "participants" jsonb,
  "topics" jsonb,
  "deliverables" jsonb,
  "decisions" jsonb,
  "comments" jsonb,
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.meeting (project_id);
create trigger touch before update on public.meeting for each row execute function private.touch();

create table public.monthly_contribution (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "month" text,
  "employer_amount" numeric,
  "employee_amount" numeric,
  "total_amount" numeric,
  "num_stamps" numeric,
  "file_url" text,
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.monthly_contribution (project_id);
create trigger touch before update on public.monthly_contribution for each row execute function private.touch();

create table public.offer (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "title" text,
  "vendor" text,
  "offer_type" text,
  "date" date,
  "file_url" text,
  "file_name" text,
  "items" jsonb,
  "total_amount" numeric,
  "notes" text,
  "status" text default 'draft',
  "transferred_date" date,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.offer (project_id);
create trigger touch before update on public.offer for each row execute function private.touch();

create table public.payment_source (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.payment_source for each row execute function private.touch();

create table public.payroll (
  id text primary key default gen_random_uuid()::text,
  "payroll_type" text default 'operational',
  "project_id" text,
  "project_name" text,
  "employee_name" text,
  "employee_afm" text,
  "employee_amka" text,
  "specialty" text,
  "contract_type" text,
  "period" text,
  "period_type" text default 'regular',
  "payment_date" date,
  "basic_salary" numeric,
  "gross_salary" numeric,
  "ika_etam" numeric,
  "efka_contribution" numeric,
  "total_insurance_deductions" numeric,
  "income_tax" numeric,
  "net_salary" numeric,
  "advance_payment" numeric default 0,
  "final_payment" numeric,
  "insurance_days" numeric,
  "apd_insurance_days" numeric,
  "working_days" numeric,
  "employer_insurance_amount" numeric,
  "payment_source" text,
  "bank_name" text,
  "bank_account" text,
  "apd_file_url" text,
  "payslip_file_url" text,
  "notes" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.payroll (project_id);
create trigger touch before update on public.payroll for each row execute function private.touch();

create table public.project (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  "description" text,
  "status" text default 'planning',
  "property_type" text,
  "address" text,
  "land_size" numeric,
  "building_coefficient" numeric,
  "built_area" numeric,
  "budget" numeric,
  "budget_items" jsonb,
  "start_date" date,
  "target_completion" date,
  "progress" numeric default 0,
  "cover_image" text,
  "priority" text default 'medium',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.project for each row execute function private.touch();

create table public.project_phase (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  "order" numeric,
  "color" text default 'bg-blue-100 text-blue-700',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create trigger touch before update on public.project_phase for each row execute function private.touch();

create table public.project_update (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "date" date,
  "title" text,
  "description" text,
  "type" text default 'general',
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.project_update (project_id);
create trigger touch before update on public.project_update for each row execute function private.touch();

create table public.subcategory (
  id text primary key default gen_random_uuid()::text,
  "name" text,
  "phase_id" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.subcategory (phase_id);
create trigger touch before update on public.subcategory for each row execute function private.touch();

create table public.task (
  id text primary key default gen_random_uuid()::text,
  "title" text,
  "description" text,
  "project_id" text,
  "phase" text,
  "status" text default 'todo',
  "priority" text default 'medium',
  "assignee" text,
  "due_date" date,
  "estimated_hours" numeric,
  "tags" jsonb,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.task (project_id);
create trigger touch before update on public.task for each row execute function private.touch();

create table public.work_days_report (
  id text primary key default gen_random_uuid()::text,
  "project_id" text,
  "date" date,
  "protocol_number" text,
  "project_registry_number" text,
  "project_owner" text,
  "total_work_days" numeric,
  "phases" jsonb,
  "file_url" text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.work_days_report (project_id);
create trigger touch before update on public.work_days_report for each row execute function private.touch();
