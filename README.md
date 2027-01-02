# myERP

React app on Supabase (project `PRVK ERP`, Frankfurt).

- `npm run dev` / `npm run build`: build output goes to `dist/`. Serve `index.html` for unknown paths.
- `VITE_DEMO=true npm run build -- --base ./`: demo with made-up data, no database.
- `supabase/migrations`: tables and access rules, already applied to the project.
- `supabase/tests`: run on plain Postgres in this order: `local_stub.sql`, the migrations, `access_rules.sql`, `cloud_backup.sql`, `studies.sql`.
- New accounts start as `pending`. The first admin is set in the database; admins approve the rest in Settings.
- `base44/` is the old app's definition, kept until its data has been moved.
- Do not merge into `main` while the old app is in use: Base44 reads `main`.

## Hosting

The app runs on Cloudflare Workers as static files (`wrangler.jsonc`). Every push to the production branch chosen in Cloudflare (Settings > Build > Branch control) runs `npm run build` and then `npx wrangler deploy`.

## Backup

Settings > «Αντίγραφο ασφαλείας» (admin only) downloads one ZIP with every table (`data.json`, `myERP.xlsx`) and every referenced file. Restoring takes that ZIP, or the «myERP αντίγραφα» folder downloaded from Google Drive (all its ZIPs together), and first shows what is missing and what differs. It brings back missing records with their original ids and missing files; returning changed records to their old values is a separate button. It never deletes. Sign-in accounts are not in the backup: after a move to a new Supabase project, run the migrations, sign up, set the admin role, then restore.

Google Drive copy: an admin connects it in Settings. A script (`src/lib/driveBackupScript.gs.txt`) in their own Google account calls the `backup` function (`supabase/functions/backup`) every 6 hours with a read-only key; only the key's hash is stored (`cloud_backup` migration).
