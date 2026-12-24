# Dev tests

These ran during development against plain Postgres 15 + PostgREST (Docker), with `shim.sql` standing in for Supabase's `auth` schema and roles. You don't need them to use the app.

```bash
# DB + RLS
cat shim.sql ../migrations/*.sql rls_test.sql | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
# API calls the app makes (needs PostgREST on :3010 with the JWT secret in the file)
node api_test.mjs
```
