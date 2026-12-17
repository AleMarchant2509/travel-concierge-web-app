# Supabase setup

Supabase is optional until a project is configured. Without it, the existing
browser-session planning flow remains available. Local data is never attached
to an account automatically.

## Configure a project

1. Create a Supabase project and enable email/password authentication.
2. Add the project URL and **publishable/anon** key to `.env.local` using
   `.env.example` as a template. Set `NEXT_PUBLIC_SITE_URL` to the exact local
   or deployed origin used for authentication redirects.
3. Allow `/auth/callback` on that origin in Supabase Auth URL configuration.
   Password-reset links are exchanged there before opening `/update-password`.
4. Review and apply `migrations/202612160001_thalassa_v2.sql` once to the
   intended project. This workspace has not applied it to a remote database.
5. Restart the Next.js server, create an account, and test with two separate
   users. Use My trips to create journeys or explicitly import the current
   browser-session trip.

Only the public anon key belongs in `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Never put
the Supabase `service_role` key or `OPENAI_API_KEY` in a `NEXT_PUBLIC_*` variable.
The application uses authenticated server clients and row-level security; it
does not use a service-role client.

## Data and concurrency

Trips own their brief, immutable itinerary versions, editable budget lines and
concierge messages. Deleting a trip cascades to its data. Brief, itinerary and
budget writes use expected revisions/versions; a conflict is reported rather
than silently overwriting another session. Brief changes made in Budget are
serialized and use the latest returned revision. Duplicate trips copy the
latest itinerary and budget, but intentionally do not copy concierge
conversations.

Browser-session data is temporary. Import is explicit, transactional, and
idempotent for a given local trip key. A repeat import reports the existing
cloud trip and does not replace it.

## RLS isolation check

`tests/rls_isolation.sql` is preserved as a transactional SQL script for manual
execution with `psql -v ON_ERROR_STOP=1`. The separate
`tests/rls_isolation_pgtap.sql` suite is intended for Supabase CLI:

```sh
supabase test db supabase/tests/rls_isolation_pgtap.sql
```

Pass the explicit pgTAP file path; the default CLI test path includes SQL files
under `supabase/tests`, including the preserved manual script. The CLI test
command does not apply migrations or reset the database. Start a local stack
and apply the migration locally before running the test.

After applying the migration to a local Supabase database, run
`tests/rls_isolation.sql` using a database role that can create fixture users
and switch to the `authenticated` role (for example the local Supabase SQL
editor). The script runs in a transaction and rolls back its fixtures. It checks
that a second user cannot read, modify, delete or add data to another user's
trip and related records, that anonymous table access is denied, and that the
owner retains access.

The pgTAP suite was executed against the local PostgreSQL 17.12 container using
`psql`; all 42 assertions passed. The preserved manual SQL test also passed.
The test fixtures and temporary pgTAP extension were rolled back. The Supabase
CLI and host `psql` are not installed in this workspace.
