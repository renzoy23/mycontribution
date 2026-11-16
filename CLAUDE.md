# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

A recreation of the public sss.gov.ph homepage (Vite + React 18 + Tailwind CSS 3 + lucide-react), whose visual target is the live page. It also includes a de-branded "DemoPortal" made of:
- a read-only member area: `/login`, `/dashboard`, `/member-details`, `/my-contributions`
- an admin console under `/admin`

Both are backed by a Node.js + Express + PostgreSQL API in `server/`. There is no state library or frontend test suite. Requires Node.js 20.6+ (the server uses `node --env-file`).

## Commands

```bash
npm install
npm run dev       # Vite dev server on 0.0.0.0, usually http://localhost:5173; proxies /api to 127.0.0.1:4000 (API_PORT overrides)
npm run dev:api   # API server (same as `npm --prefix server run dev`)
npm run build     # production build to dist/
npm run preview   # serve the production build
npm run lint      # ESLint; it reports false "unused" warnings for JSX components (config doesn't track JSX usage)
```

Server (run inside `server/`, after copying `.env.example` to `.env`):

```bash
npm install                          # also runs `prisma generate`
npm run db:migrate                   # apply migrations (prisma migrate deploy)
npm run create-admin -- <username>   # the only way to create the first ADMIN; prints a temporary password
npm run db:seed                      # demo member "juan.demo" + contributions; needs an admin first
npm run db:reset                     # drop and re-migrate (then create-admin and seed again)
npm run db:studio                    # browse the data
npm run reset-password -- <username> # temp password + unlock; the recovery path for a locked-out admin
npm run reset-otp -- <username>      # removes the sign-in PIN number (lost phone); admins re-register at next sign-in
npm run db:test:setup                # create/migrate the test DB (<db>_test); rerun after new migrations
npm test                             # node:test suites in server/tests (empties the test DB's tables)
```

## Architecture

- `src/data/site.js` is the single source of all content and image URLs: nav menu, banner slides, quick links, featured slides, services, bulletin, resource tiles, footer seals/social/gov links. Components only render it. Change content here, not in JSX.
  - `navItems` copies the live menu as a tree of `{ label, href, children? }`, up to three levels deep. The header renders top-level items that have `children` as dropdown toggles. The mobile overlay shows every level expanded.
  - Titles and descriptions can use a small markup: `**bold**` and `\n` for line breaks, rendered by `RichText.jsx`.
- `App.jsx` renders the page in source order: Header → BannerCarousel → QuickLinks (gray band with the cards that overlap the banner, plus the featured carousel) → Services → Bulletin → Resources ("Need something else?") → Footer (agency band, GovPH band, copyright).
- `Carousel.jsx` is the shared stand-in for the source's Owl Carousel. It autoplays, pauses on hover or focus, and supports arrow keys. Prev/next buttons stay hidden until keyboard focus. `renderDots` draws an optional pager (the numbered squares in Bulletin).
- Styling follows the source theme stylesheet (`wp-content/themes/SSS-child/style.css`): Montserrat, `brand` `#005E94`, text `ink` `#484848`, pale blue `#cde4f1`, all in `tailwind.config.js`.
  - The `.wrap` class in `src/index.css` copies the theme's 90/85/80/70% content-width steps. `.wrap-header` does the same for the header.
  - Custom screens: `nav` (1400px) is where the single-row desktop menu appears, and `wide` (1600px) is the source's widest layout.
- Search is a GET form that submits `?s=` to the public sss.gov.ph search, as the source does.
- **DemoPortal pages:** `App.jsx` switches on pathname. Routes: `/login`, `/login/verify`, `/setup-otp`, `/change-password`, `/dashboard`, `/member-details`, `/my-contributions`, and `/admin/*`, which is handed to the admin console's own router.
  - Sign-in PIN screens live in `src/components/otp/`:
    - `OtpVerify.jsx` (`/login/verify`): an option card with GET PIN, then a countdown ring, "Return to options", 6 PIN boxes and LOG IN. The layout follows the user's reference.
    - `SetupOtp.jsx` (`/setup-otp`): an admin registers their own number and confirms it with a PIN.
    - `OtpUi.jsx`: the shared pieces.
    - Keep all wording DemoPortal-only: never "My.SSS", "SSS branch", or SSS imagery.
  - `homeFor(me)` sends users onward in order: `/change-password`, then `/setup-otp` (when `me.otp.setupRequired`), then home.
  - `src/lib/api.js`:
    - `api()` is the fetch wrapper; errors come back as `ApiError` with `status`, `code` and `details`.
    - `useApi(path)` fetches data for a component.
    - `useSession(role)` gates a page and redirects to wherever the user belongs.
    - `homeFor(me)` gives that destination; `signOut()` ends the session.
    - On a 401 or `PASSWORD_CHANGE_REQUIRED`, the helpers redirect on their own.
  - `src/lib/format.js` formats API values: `formatDate` (`YYYY-MM-DD` dates are shown in UTC so they never shift a day), `formatDateTime`, `formatMoney`.
  - `Dashboard.jsx` puts `me` in `MeContext`. Member Details and My Contributions read `/api/me/details` and `/api/me/contributions?fund=…`. The Services, Loans, PRN cards and Quick Links are still static demo UI.
  - `AuthLayout.jsx` is the de-branded two-panel layout for login and change-password.
  - **Admin console** (`src/admin/`) uses react-router-dom 6, pinned. `AdminApp.jsx` holds the routes and the layout, which gates on `useSession('ADMIN')`. Pages:
    - `/admin/members`, `/members/new`, `/members/:id?tab=profile|address|id-card|coverage|contributions|account`
    - `ContributionsTab.jsx` is the editable year × month grid. Fund tabs sit above it, one year row is edited at a time, and changed cells are highlighted. A reason is required when a posted amount changes, and there's a "fill empty months" helper. It shows the PUT response directly through `useApi().setData`.
    - `/admin/users`, `/users/new` (admins only; member accounts are created from the member record), `/users/:id`
    - `/admin/employers`
  - Shared pieces: `ui.jsx` holds the components (Field, Table, Badge, TempPasswordNotice…). `hooks.js` has `useForm`, which puts server `details` under the matching fields, plus `useDebounced`, `query` and `AdminContext`. `memberForm.js` holds the field definitions.
  - A temporary password reaches the next page through router state. That page copies it into React state and clears the history entry, so Back or Reload never shows it again.
  - `useApi` returns `reload()` and keeps the previous data visible while reloading. After a save, forms reset from the server's response so they show the normalized values.
- All images are hotlinked from `sss.gov.ph/wp-content/uploads`.

## Backend (`server/`)

- Express 5 app in `server/src/app.js`, bound to 127.0.0.1 only; the browser reaches it through Vite's `/api` proxy.
- Prisma 6 (pinned; 7 changed client setup) on PostgreSQL. Schema: `server/prisma/schema.prisma`. Tables: `users`, `sessions`, `otp_challenges`, `members`, `member_addresses`, `member_contacts`, `member_id_cards`, `employers`, `coverage_history`, `contributions`, `audit_logs`.
  - The `*_init` migration ends with hand-written SQL (CHECK constraints, append-only trigger on `audit_logs`). Keep it when changing migrations.
  - Contributions are one row per member + fund + month (`Decimal(12,2)`); the API pivots them into the year x month table. They are never hard-deleted: corrected with a reason or `VOIDED`.
  - "Latest ER" and "Reporting Date/ID" on Member Details are derived from `coverage_history`, not stored.
- **Access model:** members have read-only access to their own data; every write is admin-only.
  - `/api/me/*` is GET-only (plus change-password), and the member always comes from the session, never from a URL or body parameter.
  - All writes live under `/api/admin/*` behind `requireRole('ADMIN')`, and each one adds an `audit_logs` row.
  - No self-registration: accounts are created by an admin, the first admin by `scripts/create-admin.js`.
  - Hiding buttons in the UI is not the protection; the server checks.
- Users are disabled, never deleted (the audit trigger blocks FK updates on `audit_logs`).
- **Auth** (`src/routes/auth.js`, `src/middleware/auth.js`, `src/lib/session.js`):
  - Sessions: random token in an httpOnly, SameSite=Lax cookie `dp_session` (Path=/api). Only its SHA-256 is stored in `sessions`. 30 min idle, 8 h absolute.
  - `loadSession` runs on every /api request. Routes are mounted with `guard(role)` = requireAuth → requirePasswordCurrent → requireRole.
  - A temporary or expired password blocks everything but `/api/auth/*` (403 `PASSWORD_CHANGE_REQUIRED`).
  - 5 wrong passwords set status LOCKED; an admin or `reset-password` unlocks. Login is also rate-limited.
  - "Last login" comes from the second-newest `LOGIN` row in `audit_logs`; there is no column for it.
  - `sameOrigin` refuses writes whose Origin host differs from Host. That's why Vite's proxy uses `changeOrigin: false`; don't change it.
  - Errors are `HttpError(status, message, code, details)`, returned as `{ error, code, details? }`. Validate request bodies with `validate(zodSchema)`.
- **Sign-in PIN by SMS** (`src/services/otp.js`, `src/lib/sms.js`, `src/lib/phone.js`; second migration `*_otp`):
  - **When it applies:** if `users.otp_enabled` is on, or the role is in `OTP_REQUIRED_ROLES` (default `ADMIN`). Numbers are stored in E.164 form (`+639XXXXXXXXX`), shown masked as `+63***12****7`, and never returned in full.
  - **Sign-in steps:**
    1. `POST /login`: a correct password returns `{ otpRequired, options }` and sets an httpOnly `dp_otp` cookie (Path=/api/auth, 10 min). No session yet, and no text sent.
    2. `/login/otp/send`: the GET PIN tap. Texts a 6-digit PIN, valid 5 min. Only SHA-256(challenge id + PIN) is stored, in `otp_challenges`.
    3. `/login/otp/verify`: creates the session and confirms the number.
    - `GET /login/otp` resumes the step after a reload; `/login/otp/cancel` drops it.
  - **Limits:**
    - 60 s between sends; 5 texts per hour and 20 per day per account, counted from `OTP_SENT` audit rows.
    - 5 wrong PINs end the step.
    - A wrong PIN also counts toward the account lockout, the same as a wrong password.
    - A failed text uses up neither the wait nor the limits.
  - **Setup and management:**
    - An admin whose role requires PINs but who has no confirmed number gets a session, but the guard (`requireOtpReady`) returns 403 `OTP_SETUP_REQUIRED` until they finish `/api/auth/otp/setup` and `/setup/verify`.
    - Members can't set their own number. An admin sets it with `PUT /api/admin/users/:id/otp` (`{ mobile | useContactMobile, enabled }`); not for your own account. The number is confirmed by the member's first PIN sign-in.
  - **SMS drivers** (`SMS_DRIVER`):
    - `console` (default): prints the PIN in the API terminal.
    - `memory`: used by the tests.
    - `smsgate`: SMS Gateway for Android in local-server mode (`SMSGATE_URL`, `SMSGATE_USERNAME`, `SMSGATE_PASSWORD`), sending `{ textMessage: { text }, phoneNumbers }`.
    - The text reads "DemoPortal code: …" and must never mention SSS.
  - **Tests** force `SMS_DRIVER=memory` and `OTP_REQUIRED_ROLES=''`. `otp.test.js` imports `otp-env.js` first to require PINs for admins.
- Tests (`server/tests/`) run the real app over HTTP against `<db>_test`. A guard change should come with a test.
  - For a browser check, start a second API on another port against the test DB (`DATABASE_URL=<test url> PORT=4010`) and Vite with `API_PORT=4010`. Never point automated logins at the user's dev server on 4000; it uses the real `contridb`.
- **Member API** (`src/routes/me.js`):
  - `GET /api/me/details` returns the profile, the derived employment fields, addresses, contact, ID card, and coverage newest first.
  - `GET /api/me/contributions?fund=MONTHLY|SE_VM|FLEXI_FUND|MPF|PENSION_BOOSTER` returns posted rows as `{ year, months[12] }`, newest year first, plus a summary.
  - Dates are `YYYY-MM-DD` and money is a 2-decimal string. Any non-GET request returns 405 `READ_ONLY`.
- **Admin API** (`src/routes/admin/`, mounted behind `guard('ADMIN')`):
  - `users.js`: list/search accounts, create (ADMIN, or MEMBER linked to a member), edit email, `POST :id/status` (lock/unlock/disable), `POST :id/reset-password`.
    - Temporary passwords are returned once in the response and never stored in clear.
    - An admin can't change their own status or reset their own password, so one active admin always remains.
  - `members.js`: list/search, create (optionally with the login account in the same transaction), `PATCH` profile, `PUT` addresses/contact/id-card, and coverage `POST`/`PATCH`/`DELETE`. Members are never deleted.
  - `employers.js`: list, create, edit. Employers are not deletable.
  - `contributions.js`, mounted at `/members/:id/contributions`:
    - `GET ?fund=` returns the admin grid: every cell with its status, voided ones included, plus year totals and a summary.
    - `PUT /:fund/:year` with `{ months[12], reason }` saves one fund-year. Each month is compared with what's stored:
      - empty → amount: CREATE
      - voided → amount: REPOST
      - amount → other amount: UPDATE (needs `reason`)
      - amount → blank or 0: VOID (needs `reason`)
    - Each changed month gets its own audit row. The response is the fresh grid plus `changed`.
    - Shared pivot code lives in `src/services/contributions.js`, which `/api/me/contributions` also uses.
  - Input helpers live in `src/lib/validation.js`:
    - Text is trimmed and uppercased; emails are lowercased.
    - In a PATCH, a missing key means "keep" and `null` or `""` means "clear".
    - `conflict()` returns a 409 and `fieldError()` a 400, each attached to one form field.
  - Audit `before`/`after` hold only the changed fields (`diff()` in `src/lib/audit.js`). A save that changes nothing writes no audit row.
  - `src/services/members.js` (`loadMemberDetail`) serializes a member for both `/api/me` and admin. The admin view adds record ids and the login account.
  - Database errors that slip past the route checks (P2002, P2025, P2003, CHECK) are mapped to 409/404/400 in `app.js`.
- Build phases: 1 scaffold/schema/seed (done) → 2 auth/sessions (done) → 3 member API + pages on live data (done) → 4 admin console: accounts, members, employers (done) → 5 admin contribution entry (done) + audit log viewer (to do) → sign-in PIN by SMS (done; authenticator app option later) → 6 permission tests and hardening.

## Constraints

- This is a labeled demo, **not** an official SSS site. Keep the disclosure in the `index.html` title/meta and in the footer's copyright bar.
- The SSS-styled homepage must not host sign-in forms, credential/ID inputs, payment, or submission handling. Its account actions link out to the genuine portals (`officialLogin` and the other official URLs in `site.js`).
  - The one exception is the header button to `/login`, which the user chose to keep. It must stay labeled "DemoPortal Login", never "Login to My.SSS" or anything else that presents the demo sign-in as SSS's.
- The working sign-in lives only on the de-branded DemoPortal pages (no SSS name, logo, or My.SSS wording). Keep them de-branded.
- Demo data only: never load real SSS numbers or real people's records. Don't deploy a working login on a public host that looks like SSS.
  - The one exception is sign-in PIN mobile numbers. Real numbers are allowed only for people who agreed to it (the user and their testers). They are personal data under the Data Privacy Act: keep them masked in every response, log and audit row.
- `BrandMark` in `src/components/Brand.jsx` is an original approximation, not the official SSS logo. It's used in the header and the agency footer. Don't replace it with the official logo asset unless that asset is authorized.
