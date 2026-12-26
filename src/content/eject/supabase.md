---
title: Replacing Supabase (service)
---

We use Supabase just as a database, so it's fairly easy to replace it with something else. We chose Supabase because of the combination of stability, ease of use, and price.

It's easiest to replace Supabase with another cloud Postgres database:

- Change `DATABASE_URL` to a new URL provided by your database provider (this could be a local instance of Postgres). Migrations only create empty tables, so copy any existing data separately
- Before running `pnpm migrate` on the new database, remove RLS-specific code from the migrations in `src/db/*.sql`. Remove these two lines for every table, otherwise the migration fails because regular Postgres doesn't have the `service_role` role. You can also skip the Row Level Security step when you add new tables. Only do this once none of your environments use Supabase, because new Supabase databases would be created without RLS:

```diff
- ALTER TABLE prompt_likes ENABLE ROW LEVEL SECURITY;
- CREATE POLICY "service" ON "public"."prompt_likes" AS PERMISSIVE FOR ALL TO service_role USING (true);
```

If you'd like to use a different database that is [supported by Drizzle ORM](https://orm.drizzle.team/docs/installation-and-db-connection) - like PostgreSQL, MySQL, SQLite, including local and services - change `src/db/schema.ts`, `src/db/db.ts`, `src/db/scripts/migrate.ts`, and `drizzle.config.ts` according to documentation. The existing migrations only work with Postgres, so you'd have to generate new ones.

We don't have instructions for completely removing the database yet.
