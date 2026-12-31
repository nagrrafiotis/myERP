-- Checks the Google Drive backup key. Runs after access_rules.sql, in the same session.
reset role; select pg_temp.be('user'); set role authenticated;
select pg_temp.ok('staff cannot create a backup key', pg_temp.denied('select public.create_backup_key()'));
select pg_temp.ok('staff cannot see the backup status', pg_temp.denied('select public.backup_status()'));
select pg_temp.ok('signed-in people cannot export directly', pg_temp.denied('select public.backup_export()'));
select pg_temp.ok('signed-in people cannot read the key', pg_temp.denied('select * from private.backup_access'));
reset role; select pg_temp.be('anon'); set role anon;
select pg_temp.ok('visitors cannot create a key', pg_temp.denied('select public.create_backup_key()'));
select pg_temp.ok('visitors cannot export', pg_temp.denied('select public.backup_export()'));
select pg_temp.ok('visitors cannot check keys', pg_temp.denied('select public.backup_check(''x'')'));
reset role; select pg_temp.be('admin'); set role authenticated;
select pg_temp.ok('no connection at first', public.backup_status() is null);
select set_config('test.old', public.create_backup_key(), false) \g /dev/null
select set_config('test.key', public.create_backup_key(), false) \g /dev/null
select pg_temp.ok('the key is long', length(current_setting('test.key')) = 64);
reset role; set role service_role;
select pg_temp.ok('the new key works', public.backup_check(current_setting('test.key')));
select pg_temp.ok('the old key stopped working', not public.backup_check(current_setting('test.old')));
select pg_temp.ok('a wrong key cannot report a finished backup', not public.backup_check('wrong', true));
select pg_temp.ok('a finished backup is recorded', public.backup_check(current_setting('test.key'), true));
select pg_temp.ok('the export has every table', (select count(*) from jsonb_object_keys(public.backup_export() -> 'tables')) = 27);
select pg_temp.ok('the export has rows and files', jsonb_array_length(public.backup_export() #> '{tables,payroll}') > 0 and public.backup_export() -> 'files' ? 'a.pdf');
reset role; set role authenticated;
select pg_temp.ok('the admin sees the date', public.backup_status() ->> 'last_backup_date' is not null);
select public.delete_backup_key() \g /dev/null
select pg_temp.ok('disconnected', public.backup_status() is null);
reset role;
