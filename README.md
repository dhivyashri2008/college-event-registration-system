# College Event Registration System

A full-stack web application where students browse college events and register for them, and administrators manage events and registrations from a secure dashboard.

Built with plain HTML, CSS and JavaScript on the front end, and Node.js, Express and SQLite on the back end. No React, Angular or Vue.

## Features

**Students**
- Modern home page with the next event highlighted and a list of upcoming events
- Event cards with images, date, time, venue and live seat availability
- Event details page and search / Upcoming / Past tabs
- Registration form (name, register number, department, year, email, mobile, event) with validation in the browser **and** on the server
- Duplicate registrations for the same event are blocked (by register number)
- Unique registration ID (for example `REG-2026-K7M2PX`) shown on a confirmation screen
- Check registration status with the registration ID

**Admin**
- Login and logout (bcrypt-hashed password, server-side session, brute-force limit)
- Dashboard with real counts: total events, students registered, upcoming events, completed events
- Add, edit and delete events (delete asks for confirmation)
- Manage capacity; a full event rejects new registrations, and capacity cannot be set below the current number of registrations
- View all registrations, search by name / register number / ID, filter by event, department and year
- View complete details of any registration, cancel a registration
- Export the (filtered) list to CSV, which opens directly in Excel

## Technology stack

| Part | Technology |
|------|-----------|
| Front end | HTML5, CSS3, JavaScript (no framework) |
| Back end | Node.js, Express.js |
| Database | SQLite via `better-sqlite3` |
| Security | `bcryptjs` password hashing, `express-session`, parameterized SQL, security headers |

> `bcryptjs` is the pure JavaScript build of bcrypt. It produces standard bcrypt hashes and needs no C++ compiler on Windows.

## Run on Windows 11

1. **Install Node.js** (LTS version) from <https://nodejs.org>. Accept the defaults.
2. Open the project folder, click the address bar in File Explorer, type `powershell`, press Enter.
3. Check the install:
   ```powershell
   node -v
   npm -v
   ```
4. Install the dependencies:
   ```powershell
   npm install
   ```
5. Create your settings file and edit it (Notepad is fine):
   ```powershell
   copy .env.example .env
   notepad .env
   ```
   Change `SESSION_SECRET` to any long random text and set your own `ADMIN_PASSWORD`.
6. Start the server:
   ```powershell
   npm start
   ```
7. Open <http://localhost:3000> in your browser. Press `Ctrl + C` in PowerShell to stop the server.

## Admin login

Open <http://localhost:3000/admin-login.html>.

- Username: the value of `ADMIN_USERNAME` in your `.env` (default `admin`)
- Password: the value of `ADMIN_PASSWORD` in your `.env` (the example file uses `ChangeMe@123`; change it)

The admin account is created automatically **the first time** the database is created. Changing `.env` later does not change an existing account. To start fresh, stop the server, delete `database/college_events.db` (and any `.db-wal` / `.db-shm` files next to it) and start again.

## Database setup

There is nothing to install. On first start the app creates `database/college_events.db`, builds the tables from `database/schema.sql`, adds 7 sample events (6 upcoming, 1 completed) and creates the admin account.

| Table | Purpose |
|-------|---------|
| `admins` | Admin usernames and bcrypt password hashes |
| `events` | Title, description, date, time, venue, capacity, image |
| `students` | One row per register number (name, department, year, email, mobile) |
| `registrations` | Links a student to an event. `UNIQUE(student_id, event_id)` prevents duplicates. Foreign keys with `ON DELETE CASCADE` |

## Run the tests

```powershell
npm test
```

This runs 14 checks against a temporary database: registration, duplicate rejection, full events, completed events, event add / update / delete, capacity rules, search and filters, SQL injection text, dashboard counts and validation.

## Project structure

```
college-event-registration/
├── public/                 files the browser can load
│   ├── index.html, events.html, event-details.html, register.html,
│   │   registration-status.html, admin-login.html, 404.html
│   ├── css/style.css
│   ├── js/                 common.js + one script per page
│   └── images/             event images (SVG)
├── private/admin-dashboard.html   served only to logged-in admins
├── routes/                 public.js (student API), admin.js (admin API)
├── middleware/             auth.js, errorHandler.js
├── database/               schema.sql, db.js, queries.js, seed.js, validate.js, util.js
├── test/logic.test.js
├── server.js
├── package.json
├── .env.example
└── .gitignore
```

## API overview

Student (no login): `GET /api/meta`, `GET /api/events`, `GET /api/events/:id`, `POST /api/registrations`, `GET /api/registrations/status/:code`

Admin (login required): `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/stats`, `GET|POST /api/admin/events`, `PUT|DELETE /api/admin/events/:id`, `GET /api/admin/registrations`, `GET /api/admin/registrations/export`, `GET|DELETE /api/admin/registrations/:id`

## Screenshots

Add screenshots to `docs/screenshots/` and link them here:

```
![Home](docs/screenshots/home.png)
![Events](docs/screenshots/events.png)
![Registration](docs/screenshots/register.png)
![Admin dashboard](docs/screenshots/admin-dashboard.png)
```

## Put it on GitHub

```powershell
git init
git add .
git commit -m "College Event Registration System"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

`.gitignore` already excludes `.env`, `node_modules` and the database files. Check `git status` before pushing to confirm `.env` is not listed.

## Troubleshooting

- **`npm install` fails on `better-sqlite3`**: install the current Node.js LTS release, delete the `node_modules` folder and run `npm install` again.
- **Port 3000 is in use**: set `PORT=3001` in `.env`.
- **Logged out after every restart**: set `SESSION_SECRET` in `.env`.

## Known limitations (good points to mention in a viva)

- Sessions are kept in server memory, so they reset when the server restarts. A production site would use a persistent session store.
- Registering again with an existing register number updates that student's saved name, email and mobile to the latest values entered.
- Event images are chosen from the built-in set; there is no image upload.
- Registration IDs are the only proof of booking; there is no email confirmation.
