-- Offers and studies: what a client pays PRVK for studies, and what PRVK pays its partners.
-- direction 'in' = client to PRVK, 'out' = PRVK to a partner.
-- What stays with PRVK is kept as one "extras" record per project in general_income, always recalculated here.

create table public.study_offer (
  id text primary key default gen_random_uuid()::text,
  project_id text not null, direction text not null check (direction in ('in','out')),
  phase text not null default 'Μελέτη', party text not null, amount numeric, position numeric default 0, notes text,
  extra jsonb, created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.study_offer (project_id);

-- amount is net of VAT. A payment with no amount yet is kept with to_confirm.
-- An offer with payments cannot be deleted, so no payment disappears unseen.
create table public.study_payment (
  id text primary key default gen_random_uuid()::text,
  offer_id text not null references public.study_offer(id),
  date date, amount numeric, vat_amount numeric, method text check (method in ('cash','bank')),
  to_confirm boolean not null default false, notes text,
  extra jsonb, created_date timestamptz not null default now(), updated_date timestamptz not null default now(),
  created_by text default (auth.jwt() ->> 'email')
);
create index on public.study_payment (offer_id);

do $$ declare t text; begin
  foreach t in array array['study_offer','study_payment'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy admin on public.%I for all to authenticated using ((select private.my_role()) = ''admin'') with check ((select private.my_role()) = ''admin'')', t);
  end loop;
end $$;

create function private.study_result(target text, out net numeric, out last_date date, out payments bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case o.direction when 'in' then p.amount else -p.amount end), 0), max(p.date), count(p.amount)
  from public.study_offer o join public.study_payment p on p.offer_id = o.id where o.project_id = target
$$;

create function private.sync_extras(target text) returns void
language plpgsql security definer set search_path = '' as $$
declare r record; project_label text;
begin
  if target is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('extras-' || target));
  select * into r from private.study_result(target);
  if r.payments = 0 then
    delete from public.general_income where id = 'extras-' || target;
    return;
  end if;
  select name into project_label from public.project where id = target;
  insert into public.general_income as g (id, description, income_type, project_id, project_name, category, net_amount, vat_amount, total_amount, date, notes, transferred)
  values ('extras-' || target, 'extras', 'project', target, project_label, 'Υπηρεσίες', r.net, 0, r.net, r.last_date, 'Αυτόματο από Προσφορές/Μελέτες', true)
  on conflict (id) do update set net_amount = excluded.net_amount, total_amount = excluded.total_amount, date = excluded.date, project_name = excluded.project_name;
end $$;

create function private.on_study_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'study_offer' then
    if tg_op <> 'INSERT' then perform private.sync_extras(old.project_id); end if;
    if tg_op <> 'DELETE' then perform private.sync_extras(new.project_id); end if;
  else
    if tg_op <> 'INSERT' then perform private.sync_extras((select project_id from public.study_offer where id = old.offer_id)); end if;
    if tg_op <> 'DELETE' then perform private.sync_extras((select project_id from public.study_offer where id = new.offer_id)); end if;
  end if;
  return null;
end $$;
create trigger sync_extras after insert or update or delete on public.study_offer for each row execute function private.on_study_change();
create trigger sync_extras after insert or update or delete on public.study_payment for each row execute function private.on_study_change();

-- The extras record cannot drift: its amounts are always the result above, and it goes only when the payments go.
create function private.guard_extras() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if old.id not like 'extras-%' then return case tg_op when 'DELETE' then old else new end; end if;
  select * into r from private.study_result(substr(old.id, 8));
  if tg_op = 'DELETE' then
    if r.payments > 0 then raise exception 'Το extras υπολογίζεται από τις Προσφορές/Μελέτες και δεν διαγράφεται από εδώ.'; end if;
    return old;
  end if;
  new.id := old.id; new.description := 'extras'; new.income_type := 'project'; new.project_id := old.project_id;
  if r.payments > 0 then new.net_amount := r.net; new.vat_amount := 0; new.total_amount := r.net; new.date := r.last_date; end if;
  return new;
end $$;
create trigger guard_extras before update or delete on public.general_income for each row execute function private.guard_extras();

revoke all on function private.study_result(text), private.sync_extras(text), private.on_study_change(), private.guard_extras() from public;
