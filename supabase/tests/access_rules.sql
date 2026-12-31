-- Checks who can see and change what. Any failure stops the run.
create function pg_temp.be(who text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', case when who = 'anon' then '' else
    (select json_build_object('sub', id, 'email', email)::text from auth.users where email = who || '@test') end, false);
end $$;
create function pg_temp.ok(label text, cond boolean) returns void language plpgsql as $$
begin if cond is not true then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;
create function pg_temp.denied(cmd text) returns boolean language plpgsql as $$
begin execute cmd; return false; exception when insufficient_privilege then return true; end $$;

insert into auth.users (id, email) select gen_random_uuid(), r || '@test' from unnest(array['admin','user','client','new']) r;
insert into project (id, name) values ('p1','A'), ('p2','B');
insert into invoice (project_id, total_amount) values ('p1',10), ('p2',20);
insert into payroll (employee_name) values ('X');
insert into bank_transaction (amount) values (5);
insert into contact (name, iban) values ('C','GR00');
insert into storage.objects (bucket_id, name) values ('files','a.pdf');
select pg_temp.ok('new accounts start as pending', (select bool_and(role = 'pending') from app_user));
update app_user set role = 'admin' where email = 'admin@test';

select pg_temp.be('admin'); set role authenticated;
select set_user_access((select id from app_user where email='user@test'), 'user');
select set_user_access((select id from app_user where email='client@test'), 'client', 'p1');
select pg_temp.ok('admin sees payroll and bank', (select count(*) from payroll)=1 and (select count(*) from bank_transaction)=1);
select pg_temp.ok('admin sees files', (select count(*) from storage.objects)=1);
reset role;

select pg_temp.be('user'); set role authenticated;
select pg_temp.ok('user sees all projects and invoices', (select count(*) from project)=2 and (select count(*) from invoice)=2);
select pg_temp.ok('user sees no payroll or bank', (select count(*) from payroll)=0 and (select count(*) from bank_transaction)=0);
select pg_temp.ok('user cannot make themselves admin', pg_temp.denied('update app_user set role=''admin'' where id=auth.uid()'));
select pg_temp.ok('user cannot call set_user_access', pg_temp.denied('select set_user_access(auth.uid(),''admin'')'));
insert into expense (project_id, amount) values ('p1', 7);
select pg_temp.ok('author is recorded', (select created_by from expense)='user@test');
reset role;

select pg_temp.be('client'); set role authenticated;
select pg_temp.ok('client sees only own project', (select array_agg(id) from project)=array['p1'] and (select sum(total_amount) from invoice)=10);
select pg_temp.ok('client sees no contacts, payroll or files', (select count(*) from contact)=0 and (select count(*) from payroll)=0 and (select count(*) from storage.objects)=0);
select pg_temp.ok('client cannot add', pg_temp.denied('insert into expense (project_id, amount) values (''p1'',1)'));
with d as (delete from invoice returning 1) select pg_temp.ok('client cannot delete', (select count(*) from d)=0);
select pg_temp.ok('client cannot switch project', pg_temp.denied('update app_user set allowed_project_id=''p2'' where id=auth.uid()'));
reset role;

select pg_temp.be('new'); set role authenticated;
select pg_temp.ok('pending account sees nothing', (select count(*) from project)=0 and (select count(*) from invoice)=0 and (select count(*) from contact)=0);
reset role;

select pg_temp.be('anon'); set role anon;
select pg_temp.ok('no sign-in: invoices refused', pg_temp.denied('select * from invoice'));
select pg_temp.ok('no sign-in: project phases refused', pg_temp.denied('select * from project_phase'));
select pg_temp.ok('no sign-in: users refused', pg_temp.denied('select * from app_user'));
reset role;

select pg_temp.ok('every table has access rules on', (select bool_and(relrowsecurity) from pg_class where relnamespace='public'::regnamespace and relkind='r'));
select pg_temp.ok('no table is granted to anon', not exists (select 1 from information_schema.role_table_grants where grantee='anon' and table_schema='public'));
