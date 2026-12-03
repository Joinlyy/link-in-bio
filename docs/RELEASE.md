# How to release a change

The same steps for a feature and for an urgent fix. Nothing here costs money.

## 1. Work on a branch, not on main

```
git checkout -b fix-short-name
```

Make the change, then run the checks on your own computer:

```
npm test
npm run build
```

## 2. Open a pull request

Push the branch and open a pull request on GitHub. Two things happen on their own:
- GitHub runs the tests and the build (the "Checks and deploy" workflow).
- Vercel makes a preview link of the website. Open it and try the change with the real app. Nobody else sees it.

Merge only when the checks are green and the preview looks right.

## 3. Merging to main releases it

After the merge, the same workflow:
1. Runs the tests and the build again.
2. Applies new database migrations (`supabase db push`).
3. Deploys the edge functions.
4. Waits two minutes for Vercel, then runs `scripts/live-check.mjs` against the live site.

Vercel publishes the website itself. A red run in GitHub means something basic is broken: look at it straight away.

## 4. If a release goes wrong

- **Website bug:** Vercel, Deployments, open the last good one, Promote to Production (instant rollback). Then fix on a branch.
- **Edge function bug:** check out the last good commit and run `supabase functions deploy <name>`.
- **Database change:** write a new migration that undoes it. Never edit a migration that already ran.

## Rules for database migrations

- Add things first (a column, a table). Remove old things in a later release, once no code uses them.
- Deploy order is always: database first, then the code that uses it. The old code must keep working for a few minutes.
- Test the SQL in a rolled-back transaction before pushing it.

## One-time setup (needed once)

In GitHub, repository Settings, Secrets and variables, Actions, add:
- `SUPABASE_ACCESS_TOKEN`: create it at supabase.com/dashboard/account/tokens.
- `SUPABASE_DB_PASSWORD`: only the database password (Supabase, Project Settings, Database, Reset password).
- `SUPABASE_ANON_KEY` (optional): the public key already in the website, used by the live check to confirm plan prices.

To get the results in Slack, type this in the channel: `/github subscribe Joinlyy/link-in-bio workflows:{event:"push" branch:"main"}`
