# BOI GHOR — Digital Library

A full-stack library management system: React + Vite, Node.js + Express, MySQL-compatible database (TiDB Cloud in production).

**Live demo (sample data only):** `https://YOUR-DEMO-SITE.vercel.app`

## Demo logins

The demo is a separate site with its own database. Everything in it is sample data, it resets every few hours, and nothing you do there can reach the real library.

| Role | Email | Password | Extra |
|---|---|---|---|
| Administrator | `demo.admin@lullpathagar.edu` | `DemoAdmin@2026` | open `/admin-login` |
| Teacher | `demo.teacher@lullpathagar.edu` | `DemoTeacher@2026` | verification code `1234` |
| Student | `demo.student@lullpathagar.edu` | `DemoStudent@2026` | |

The demo sign-in pages also have "Fill in" buttons for these. The three shared logins keep their passwords, so the change-password form is switched off for them; create your own demo account to try it.

## Features

**Students** — catalogue and department browsing, search, issue and return (14-day loans), reservations with queue positions, ratings, wishlist, fines and checkout, notices, due-date reminders, profile and password change.

**Teachers** — everything students have, plus 30-day loans, a **Request a New Book** form (title, author, publisher, ISBN, subject, reason) with Pending / Approved / Rejected status and the administrator's reply, and notifications when a request is decided. Teachers sign up and sign in with a verification code that is checked on the server.

**Administrator** (one account, `admin@lullpathagar.edu`) — dashboard and statistics; books, authors, departments; students and teachers (view, edit, deactivate, loan history); issue tracking and returns; reservation queues; book-request approvals; fines; reports with CSV export; notices; system settings.

Adding a book takes an **author name**, not a dropdown: an existing author is reused (ignoring case and extra spaces), a new one is created in the same step.

## Security model

- Roles come from the database on every request, never from the token or the request body. Teacher accounts can only be created through the code-protected endpoint; the role cannot be chosen at sign-up.
- Exactly one account, `admin@lullpathagar.edu`, can act as administrator. Any other row with the admin role has no powers. The server never resets or promotes accounts at startup.
- Passwords are hashed with bcrypt, never returned by the API, and changing one signs out the other sessions.
- Sign-in, sign-up, teacher-code and password attempts are rate limited. The teacher code lives only in a server environment variable.
- The demo runs as a separate server on a separate database with its own secret. It reads only `DEMO_DB_*` settings, and every database carries an environment marker that stops demo tools touching a live database (and the live server starting on a demo one).

## Project layout

```text
frontend/   React + Vite app (one build is the real site, another build with VITE_APP_MODE=demo is the demo)
backend/    Express API, migrations (db/migrations), demo seed data (db/seeds), command-line tools (scripts)
database/   Original schema.sql (sample catalogue)
DEPLOYMENT.md   Step-by-step rollout for Render, Vercel and TiDB
```

## Run it locally

Requires Node.js 18+ and MySQL 8 (or a TiDB Cloud database).

```bash
# 1. Backend
cd backend
cp .env.example .env        # fill in the database, JWT_SECRET, ADMIN_PASSWORD, TEACHER_ACCESS_CODE
npm install
npm run migrate             # creates or updates every table (asks you to type the database name)
npm start                   # http://localhost:5000

# 2. Frontend (second terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

`ADMIN_PASSWORD` is used once, to create `admin@lullpathagar.edu` if it does not exist. Afterwards change the password from **Settings**; the server never overwrites it. Forgotten it? `npm run admin:reset-password`.

## Backend commands

| Command | What it does |
|---|---|
| `npm run preflight` | Read-only report on the database before migrating |
| `npm run migrate` | Applies the schema changes; never deletes rows; safe to repeat |
| `npm run seed:demo` | Builds or refreshes the **demo** database from `.env.demo` |
| `npm run reset:demo` | Wipes and reseeds the demo database |
| `npm run start:demo` | Runs the demo API locally |
| `npm run admin:reset-password` | Sets a new password for the administrator |
| `npm test` | Integration tests (needs a local MySQL; see `tests/helpers.js`) |

## Notes

This is a course/portfolio project: checkout is a simulated payment (borrowers can mark their own fines paid, and the administrator can record cash payments), password-reset email is simulated, and cover uploads are stored as data URLs. Use strong secrets, HTTPS and backups for anything real.
