# International Students Portal (static front-end, no build step)

Open `index.html` in a browser, or run `python3 -m http.server` in this folder.

## Demo accounts
| Role | Sign in at | Username / ID | Secret |
|---|---|---|---|
| Student | `login.html` | Passport `A12345678` | Date of birth `20050417` (first login) |
| Staff | `staff-login.html` | `staff01` | `staff123` |

Reset-password demo: open `forgot.html`, enter `A12345678` + `amina.okafor@example.com`
(staff: `forgot.html?role=staff`, `staff01` + `mona.hassan@university.example`).
The reset link is shown in a "Demo only" box because no real email is sent.

## Pages
| Page | Script | Purpose |
|---|---|---|
| `index.html` | `home.js` | Landing page, contact form |
| `login.html` / `staff-login.html` | `login.js` / `staff-login.js` | Separate sign-in per role (captcha + lockout) |
| `forgot.html` → `reset.html` | `forgot.js`, `reset.js` | Emailed, single-use reset link that expires after 30 minutes |
| `profile.html`, `service.html` | `profile.js`, `service.js` | Student services, uploads, password change |
| `notifications.html` | `notifications.js` | Student notifications with unread count and "mark all as read" |
| `dashboard.html` | `dashboard.js` | Staff: students, document review, meetings (one student or a group), notifications/announcements, fee reports |

## Connecting a real backend
All data access is in `js/app.js` (section "Mock data store"). It is stored in the browser
(localStorage) for the demo. Replace these functions with `fetch()` calls to your API; the pages only use them:

`App.login`, `App.db` / `App.save`, `App.sendEmail`, `App.createStudent`, `App.changePassword`,
`App.requestReset`, announcements and group meetings (`sendAnnouncement`, `meetingForm` in `dashboard.js`), `App.completeReset`, `App.notificationsOf`, `App.files` (uploads).

Things the demo does **only for show** and a real server must do properly:
- hash passwords; never store them (or reset tokens) in plain text
- generate, store (hashed) and expire reset tokens server-side, and actually send the email
- enforce login lockout, role checks and the inactivity timeout on the server
- remove the "Demo accounts" boxes and the "Demo only" reset-link box
