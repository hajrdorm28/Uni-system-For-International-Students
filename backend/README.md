# International Students University System - Backend (REST API)

Node.js + Express + MongoDB (Mongoose). JSON API only; no server-rendered pages.
The collections and field names follow the supplied database dump (`users`, `students`, `fees`,
`notifications`, `meetings`, `print_templates`, `print_logs`).

## Run it

```bash
npm install
cp .env.example .env        # set JWT_SECRET and MONGODB_URI
npm run seed                # loads data/seed/*.json (the supplied dump); add "-- --reset" to reload
npm start                   # http://localhost:4000   (npm run dev = auto-reload)
npm test                    # integration tests; needs a reachable MongoDB (uses MONGODB_URI)
```

Seeded demo accounts (password `1234`, as in the dump): staff `staff`; students `student1`..`student12`
(also by passport number, e.g. `P1234567`, or student ID `2026001`). Change these before going live.

## Folder structure

```
src/
  server.js               DB connection + HTTP server
  app.js                  middleware stack and route mounting
  config/env.js           environment variables
  models/index.js         Mongoose models (one per collection)
  middleware/             auth (JWT + role), validate (zod), upload (multer), errorHandler
  routes/                 public.js, auth.js, student.js, staff.js
  controllers/            authController, studentController, staffController
  services/               tokens (JWT), mailer, notify, serviceRows (status/amount logic)
  utils/                  errors, helpers
scripts/seed.js           imports the dump (hashes passwords)
data/seed/                the supplied dump (JSON)
tests/api.test.js         end-to-end tests
uploads/                  uploaded receipts (random file names, not web-accessible)
```

## Environment variables

See `.env.example`. Required in production: `JWT_SECRET` (>= 32 chars) and `MONGODB_URI`.
Others: `PORT, JWT_EXPIRES_IN, CORS_ORIGINS, FRONTEND_URL, UPLOAD_DIR, MAX_UPLOAD_MB, BCRYPT_ROUNDS,
MAX_FAILED_LOGINS, LOCK_MINUTES, RESET_TOKEN_MINUTES, DEFAULT_FEE_*`, and `SMTP_*`/`MAIL_FROM` for email.

## Authentication and authorization

* **Two separate sign-in endpoints**: `POST /api/auth/student/login` and `POST /api/auth/staff/login`,
  body `{ "identifier": "...", "secret": "..." }` (the field names used by the Frontend forms).
  The student endpoint only searches student accounts, the staff endpoint only staff accounts, so a
  student can never sign in through the staff route and vice versa. Same for forgot-password.
* **Student secret**: the password, or, until the student has set one, the date of birth (`YYYYMMDD`),
  exactly as the Frontend's first-login flow. Student identifier: passport number, username or student ID.
* **JWT (HS256)** with the role as its *audience* (`student` / `staff`), a password-version claim, and
  `JWT_EXPIRES_IN` expiry (15 min = the Frontend's inactivity timeout). Send `Authorization: Bearer <token>`.
  `POST /api/auth/refresh` returns a fresh token while the user is active. Changing/resetting a password
  invalidates older tokens.
* **Authorization**: `/api/student/*` accepts only student tokens, `/api/staff/*` only staff tokens
  (otherwise 403). Role comes from the token and database, never from the request. Students can only
  reach their own records.
* Passwords are hashed with bcrypt. Failed logins: 5 wrong attempts lock the account for 5 minutes
  (429 + `Retry-After`) and IP rate-limits apply. Wrong credentials always return the same generic 401.
* Errors are `{ "error": { "code", "message", "details?" } }`; internal details go only to the server log.
* Reset flow: `POST /api/auth/{student|staff}/forgot-password` `{identifier,email}` (same answer whether or not
  the account exists; a single-use token valid 30 min is emailed, only its hash is stored),
  `GET /api/auth/reset-password/:token` (valid? + role), `POST /api/auth/reset-password` `{token,newPassword}`.

## Endpoints

| Method & path | Who | Purpose (Frontend page) |
|---|---|---|
| `POST /api/auth/student/login`, `/staff/login` | public | sign-in pages |
| `POST /api/auth/student/forgot-password`, `/staff/forgot-password` | public | forgot.html |
| `GET /api/auth/reset-password/:token`, `POST /api/auth/reset-password` | public | reset.html |
| `GET /api/auth/me`, `POST /api/auth/refresh`, `PUT /api/auth/password` | any signed-in | profile (change password), session |
| `GET /api/student/me` | student | profile |
| `GET /api/student/services` | student | service tiles, progress, fee totals |
| `GET /api/student/services/:key[?feeId=]` | student | service.html (`key`: medical, enrollment, book, residency, additional) |
| `POST /api/student/services/:key/document[?feeId=]` | student | upload signed paper/receipt (multipart field `file`; PDF/PNG/JPEG, 5 MB) |
| `GET /api/student/services/:key/document[?feeId=]` | student | view own upload |
| `POST /api/student/services/:key/paper[?feeId=]` | student | printable paper data (logged in `print_logs`) |
| `GET /api/student/notifications`, `POST /api/student/notifications/read-all` | student | notifications.html |
| `GET /api/staff/overview` | staff | dashboard overview |
| `GET/POST /api/staff/students`, `GET/PUT /api/staff/students/:id` | staff | student list (`?q=&filter=all\|pending\|incomplete\|done`), add, view, edit |
| `POST /api/staff/students/import` | staff | CSV import (Frontend parses the CSV, sends `{students:[...]}`) |
| `POST /api/staff/students/:id/fees` | staff | add additional fee |
| `GET /api/staff/documents[?status=pending\|all]`, `GET .../:ref/file`, `POST .../:ref/approve`, `POST .../:ref/reject {reason}` | staff | review queue |
| `GET/POST /api/staff/meetings` | staff | meetings (`audience`: `student`, `all`, `faculty:<name>`) |
| `GET/POST /api/staff/notifications` | staff | announcements + email log |
| `GET /api/staff/reports/fees` | staff | paid/unpaid per student |
| `POST /api/contact`, `GET /api/health` | public | landing-page contact form, health check |

`ref` in the document routes is `svc-<studentId>-<service>` or `fee-<feeId>` (returned by `GET /documents`).
Status values in responses: `not_started | pending | completed | rejected`.

## Deviations from the files (and why)

1. **Status vocabulary.** The dump stores `notstarted | pending | approved | rejected`; the Frontend
   displays `not_started | pending | completed | rejected`. The database keeps the dump's values; the API
   translates (`approved` <-> `completed`).
2. **Credentials only in `users`.** The dump has a plain-text `password` in both `users` and `students`.
   Passwords are now bcrypt-hashed in `users.passwordHash`, and the `password` field is dropped from `students`
   (a student is linked to their account by `username`).
3. **Added fields/collections that the Frontend needs but the dump lacks:** `students.faculty`,
   `fees.due`, `notifications.subject`, `users.phone/staffNo/department` (staff profile), `doc.storedName`
   (file location, never exposed), collections `password_resets`, `announcements`, `messages` (contact form),
   and login-lockout fields on `users`.
4. **Student IDs.** The Frontend's "student number" is the dump's `students.id` (e.g. `2026001`).
5. **Meetings** use the Frontend's field names (`place`, `note`, `audience`, `recipients`) because the dump's
   `meetings` collection is empty.
6. **Fee name.** Staff may send `name` (dump) or `title` (Frontend); it is stored as `name`.

## Assumptions (missing or conflicting information)

* The Frontend contains two data layers: the pages load `js/app.js` (passport + DOB/passcode sign-in,
  uploads, announcements, group meetings), while `api.js`/`student.js`/`staff.js` (username + password, matches
  the dump) are not loaded by any page. The API supports both sign-in styles (see above) and follows
  `app.js` for page behaviour.
* The database is MongoDB (dump `_id`s are ObjectIds). The class diagram in the README (applications,
  programs, courses, housing) does not match the dump/ERD/Frontend, so it was not implemented.
  The ERD `PAYMENT` table has no data or Frontend use, so no payments model/endpoint exists; paid/unpaid is
  derived from approved items, as the Frontend does.
* `users.json` contains one record that is really a fee (no username/role); the seed skips it. It has
  no account for student2 (2026002); the seed creates one from `students.json` (same username/password).
* Seeded documents in the dump have no file content, so downloading them returns 404 "File not available".
* Only one print template exists (`ENROLL_CERT`, purpose "Tuition Fee"); it is used for the Enrollment paper.
  Other services return paper data only (the Frontend prints those itself). No template-management endpoints
  were added (not in the Frontend).
* The captcha on the sign-in pages is client-side only in the Frontend; the API does not verify captchas
  (rate limiting and account lockout protect it instead). Add a server-verified captcha if required.
* JWTs are stateless: there is no logout endpoint (the Frontend just discards the token); tokens expire
  after 15 minutes or when the password changes.
* Email: without `SMTP_*` settings, emails are only logged to the console. Seeded notifications are not re-sent.
* New students created without a password sign in with their date of birth first; if staff supply a password
  (min. 8 characters) it is used instead. Default fee amounts (1200/350/600) come from the Frontend's mock and
  are configurable.
* To use this API the Frontend's mock functions must be replaced with `fetch()` calls (as its README says);
  the Frontend itself was not modified.
