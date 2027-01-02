-- A payment in the partners' column can be marked "to PRVK" (study_payment.extra.to_prvk).
-- That money stays with PRVK, so it is not subtracted from the "extras" income.
create or replace function private.study_result(target text, out net numeric, out last_date date, out payments bigint)
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(case when o.direction = 'in' then p.amount when p.extra ->> 'to_prvk' = 'true' then 0 else -p.amount end), 0), max(p.date), count(p.amount)
  from public.study_offer o join public.study_payment p on p.offer_id = o.id where o.project_id = target
$$;
