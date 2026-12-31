# Deployment guide

Do these in order. Steps 1–3 are safe to do today: nothing in them changes your live site.

## 0. What changes where

| Place | Change |
|---|---|
| TiDB (live) | Additive migration: new tables and a few new columns. No rows are deleted or edited. |
| Render (live API) | New code and new environment variables. |
| Vercel (live site) | New build. One optional variable. |
| TiDB (new, second cluster) | The demo database. |
| Render (new service) | The demo API. |
| Vercel (new project) | The demo site. |

**Render redeploys on every push to `main`.** Put the new code on a branch first and merge only at step 6. Because the new server refuses to start on an un-migrated database, a too-early deploy fails safely and Render keeps the old version running.

## 1. Secure the live admin account (if not done already)

In Render → your API service → Environment, set `ADMIN_PASSWORD` to a strong password and `JWT_SECRET` to a new random string (32+ characters), then let it redeploy. Then sign in as admin → Users and make sure no other account has the admin role. (With the new version, only `admin@lullpathagar.edu` can ever be an administrator, and the password is only changed through Settings.)

## 2. Put the code on a branch

Unzip the project **next to** your current folder (do not overwrite it), copy your two `.env` files into it (`backend/.env`, `frontend/.env`), then:

```bash
cd boi-ghor-updated
git checkout -b feature/teachers-and-demo   # already on this branch if you used the zip
git add -A
git commit -m "Teacher panel, book requests, single admin, demo portal"
git push -u origin feature/teachers-and-demo
```

## 3. Back up and check the live database (read-only)

1. In TiDB Cloud, take a backup or create a branch of your cluster (a branch is a copy you can throw away).
2. From the `backend` folder:

```bash
npm install
npm run preflight
```

This only reads. It reports your TiDB version, any unexpected admin accounts, duplicate emails and duplicate authors. **Send me the output** before continuing if it says "STOP" or lists anything unexpected. Duplicate authors are reported but left alone.

## 4. Build the demo database first (your rehearsal on TiDB)

1. In TiDB Cloud, create a **second, separate cluster** (free tier is fine). Create a database named `boi_ghor_demo` and a SQL user for it.
2. Create `backend/.env.demo` from `backend/.env.demo.example` and fill in the **demo** cluster's host, user, password and database. Never paste the live cluster's details here.
3. From `backend`:

```bash
npm run seed:demo
```

It refuses to touch any database that is not empty or already marked as demo. Run it twice if you like; nothing duplicates. Then try it locally: `npm run start:demo` and open the demo frontend against it.

## 5. Migrate the live database

From `backend` (your normal `backend/.env` points at the live TiDB):

```bash
npm run migrate
```

It shows the target and asks you to type the database name. It creates the new tables, adds the `teacher` role and a few columns, and can be run again safely. Nothing is deleted. Old code keeps working after the migration, so there is no rush between this step and step 6.

## 6. Deploy the live API (Render)

In Render → your existing API service → Environment, make sure these exist:

| Variable | Value |
|---|---|
| `JWT_SECRET` | random, 32+ characters (the server refuses to start otherwise) |
| `TEACHER_ACCESS_CODE` | 6+ characters, **not** `1234`. Without it, teacher sign-up and sign-in stay off. |
| `FRONTEND_ORIGINS` | your live Vercel address, e.g. `https://boi-ghor.vercel.app` (no trailing slash; comma-separate more) |
| `ADMIN_PASSWORD` | only used if the admin account is missing; keep it set to a strong value |
| your existing database variables | unchanged (`DB_MODE`, `TIDB_*`) |
| `LIBRARY_TIMEZONE`, `DAILY_FINE_RATE` | optional; defaults are `Asia/Dhaka` and `10` |

`ADMIN_EMAIL` is no longer used; delete it. Then merge your branch into `main` (or deploy the branch). Check the Render logs show `LULL PATHAGAR backend (production) running`, and no "Administrator account created" line (the admin already exists).

## 7. Deploy the live site (Vercel)

No new variables are needed. Optionally add `VITE_DEMO_URL` (your demo site's address) to show an "Explore the demo" link on the sign-in page. The new `frontend/vercel.json` makes direct links such as `/admin-login` work after a refresh.

## 8. Create the demo API (Render, new service)

New Web Service from the same GitHub repo: Root Directory `backend`, Build Command `npm install`, Start Command `npm start`. Environment variables:

| Variable | Value |
|---|---|
| `APP_MODE` | `demo` |
| `DEMO_DB_HOST`, `DEMO_DB_PORT`, `DEMO_DB_USER`, `DEMO_DB_PASSWORD`, `DEMO_DB_NAME` | the **demo** cluster |
| `JWT_SECRET` | a different random string from the live one |
| `FRONTEND_ORIGINS` | the demo site's address (step 9) |
| `TEACHER_ACCESS_CODE` | optional; defaults to `1234` in demo mode |

Do **not** add any `TIDB_*` or `DB_*` variables to this service. Demo mode ignores them anyway.

## 9. Create the demo site (Vercel, new project)

Import the same repo; Root Directory `frontend`. Environment variables:

| Variable | Value |
|---|---|
| `VITE_API_URL` | demo API address + `/api` |
| `VITE_APP_MODE` | `demo` |
| `VITE_LIVE_URL` | your real site (optional) |

Go back to the demo API and set `FRONTEND_ORIGINS` to this site's address.

## 10. Check everything

- Live site: `/admin-login` is empty (no pre-filled password); you can sign in with your real admin password; Settings → change password works and survives a Render restart.
- Live site: register a teacher with the correct code; wrong code is refused; the teacher cannot sign in without the code.
- Demo site: banner reads "DEMO – Sample Data Only" (and "DEMO ADMIN – Sample Data Only" for the admin); all three demo logins work.
- Demo changes never appear on the live site.

## 11. Rolling back

Redeploy the previous version on Render. The migration is additive, so the old code still runs on the migrated database. (The old code resets the admin password to `ADMIN_PASSWORD` on start, so keep that variable set to your real password if you roll back.)

## Everyday tasks

- **Forgot the admin password:** `cd backend && npm run admin:reset-password`
- **Change the teacher code:** change `TEACHER_ACCESS_CODE` on Render; all teachers are signed out and use the new code.
- **Reset the demo by hand:** `npm run reset:demo` (it also resets itself every 6 hours).

## Known limits

- Rate limits are kept in the server's memory, so they restart with the server.
- Render's free plan puts idle services to sleep; the demo takes up to a minute to wake.
- A teacher must register as a teacher. An existing student account cannot be converted.
- Tested against MySQL 8 here; step 4 is your first run on TiDB, which is why the demo goes first.
