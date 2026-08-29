# Eastwood Aquarium TTM Quarantine Tracker

A staff-facing application for recording marine fish quarantine sessions using a Tank Transfer Method workflow. It tracks livestock lots, owners/customers, tubs, scheduled and completed transfers, mortality, species pricing, payment status, and survival statistics.

> **Husbandry warning:** This application does not determine whether a schedule, treatment, concentration, exposure time, or release decision is medically appropriate. Eastwood Aquarium must configure and approve its protocols with its aquatic veterinarian or designated fish-health expert.

## Phase 1 production foundation

The application now uses:

- SQLite with WAL and transactional commands;
- local staff authentication and server-side sessions;
- viewer, technician, manager, and administrator roles;
- runtime Zod validation and referential-integrity checks;
- optimistic concurrency through dataset revisions;
- immutable audit entries for mutations;
- automatic migration from the former JSON datastore;
- daily online SQLite backups with retention;
- guided, auditable source-to-destination transfer completion;
- frontend and backend automated tests.

## Roles

| Role | Access |
|---|---|
| Viewer | Read-only access |
| Technician | Operational fish, session, transfer, and mortality updates |
| Manager | Technician access plus owners, configuration, and destructive record actions |
| Administrator | Manager access plus staff account management |

Server-side authorization is authoritative. The UI also presents viewer accounts in read-only mode.

## Quick start with Docker Compose

### 1. Create environment settings

Copy `.env.example` to `.env` and replace the example credentials:

```bash
cp .env.example .env
```

Required on the first startup:

```env
TTM_ADMIN_USERNAME=admin
TTM_ADMIN_PASSWORD=replace-with-a-long-unique-password
```

The password must contain at least 12 characters. It is used only to create the first administrator when the user table is empty; it is not stored as plaintext. After the first administrator can sign in, remove `TTM_ADMIN_PASSWORD` (and optionally `TTM_ADMIN_USERNAME`) from `.env` and restart the container so the bootstrap secret is no longer present in its runtime environment.

### 2. Start the application

```bash
docker compose up -d --build
```

The default binding is deliberately limited to:

```text
http://127.0.0.1:8085
```

Use a TLS-terminating reverse proxy for remote access. To publish on another trusted interface, set `TTM_BIND_ADDRESS` deliberately. Do not expose the service directly to the public internet over plain HTTP.

Session cookies are HTTPS-only by default, so signing in over plain `http://` fails silently (the browser drops the cookie). When the tracker is served over plain HTTP on a trusted LAN — for example an Unraid box without a TLS-terminating reverse proxy — set both of these in `.env`:

```env
TTM_BIND_ADDRESS=0.0.0.0
TTM_SECURE_COOKIES=false
```

Leave `TTM_SECURE_COOKIES` unset whenever HTTPS is in front of the tracker.

### 3. Sign in and create staff accounts

Sign in with the bootstrap administrator account, open **Staff**, and create individual accounts with the minimum necessary role.

## Telegram reminders and morning digest

The server can push transfer reminders to Telegram: a heads-up before each
transfer is due (default 3 hours), an alert the moment one becomes overdue,
and a morning digest of the day's transfers, overdue work, and holding-tank
count. Reminders are recorded in the database, so restarts never re-send.

Setup:

1. Message [@BotFather](https://t.me/BotFather) on Telegram, send `/newbot`,
   and copy the bot token.
2. Send your new bot any message, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser and copy the
   `chat.id` value. (For a group, add the bot to the group first.)
3. Add to `.env` and restart the container:

```env
TZ=Australia/Sydney
TTM_TELEGRAM_BOT_TOKEN=123456:ABC-your-token
TTM_TELEGRAM_CHAT_ID=123456789
TTM_REMINDER_LEAD_HOURS=3
TTM_DIGEST_HOUR=8
```

`TZ` controls the times shown in messages and when the digest fires. Leave
the token unset to disable notifications entirely.

## Prebuilt Docker image

Every push builds an image via GitHub Actions and publishes it to
`ghcr.io/basizeland/ttm`. Once the GitHub package is set to public (repo →
Packages → ttm → Package settings → Change visibility), updating on the
server no longer compiles anything:

```bash
git pull            # keeps docker-compose.yml and .env.example current
docker compose pull
docker compose up -d
```

`docker compose up -d --build` still builds locally from the checkout when
needed. If the package stays private, run `docker login ghcr.io` on the
server with a GitHub token that has `read:packages` first.

## Install as an app (PWA)

The tracker ships a web app manifest, so it can be pinned as an app:

- **iPhone/iPad:** open the tracker in Safari → Share → *Add to Home Screen*.
- **Android/desktop Chrome:** the *Install app* option appears when the
  tracker is served over HTTPS (a TLS reverse proxy); over plain LAN HTTP,
  *Add to home screen* still creates a shortcut with the tracker's icon.

## Local development

Requirements:

- Node.js 22 or newer;
- npm;
- a compiler toolchain supported by `better-sqlite3` when no prebuilt binary is available.

Install dependencies:

```bash
npm ci
cd server && npm ci && cd ..
```

Start the backend:

```bash
export DATA_DIR="$PWD/server/data"
export TTM_ADMIN_USERNAME=admin
export TTM_ADMIN_PASSWORD='replace-with-a-long-development-password'
npm --prefix server start
```

Start Vite in another terminal:

```bash
npm run dev
```

Vite proxies `/api` to `http://127.0.0.1:3001`.

## Verification commands

```bash
npm test
npm run lint
npm run build
npm audit
npm --prefix server test
npm --prefix server audit
```

## Data storage

The server stores data beneath `DATA_DIR`:

```text
ttm.sqlite                 primary SQLite database
ttm.sqlite-wal             transient WAL file while running
ttm.sqlite-shm             transient shared-memory file while running
photos/                    fish photo files referenced from the database
backups/ttm-*.sqlite       online backup snapshots
backups/pre-migration-*.sqlite  automatic snapshot before a schema upgrade
ttm-data.json.migrated-backup  retained legacy JSON after migration
```

Docker Compose mounts this directory from the `ttm-data` named volume.

### Legacy JSON migration

On startup, when SQLite contains no application entities and `ttm-data.json` exists:

1. the legacy JSON is parsed and validated;
2. existing fish receive an immutable `initialQuantity` when absent;
3. records are imported transactionally;
4. the original file is copied to `ttm-data.json.migrated-backup`;
5. a migration marker prevents a second import.

Do not delete the original or migrated backup until the imported data has been checked.

## Backups and restoration

The server creates an online SQLite backup at startup and every 24 hours. The newest 14 snapshots are retained. These in-volume backups protect against application mistakes but **not host or volume loss**. Copy backups to separate storage on a schedule and test restoration periodically.

### Restore procedure

1. Stop the application.
2. Make a safety copy of the complete data directory or Docker volume.
3. Select a verified file from `backups/`.
4. Replace `ttm.sqlite` with the selected backup.
5. Remove stale `ttm.sqlite-wal` and `ttm.sqlite-shm` files only while the application is stopped.
6. Start the application.
7. Sign in and verify owners, fish, active sessions, next transfers, and mortality totals.

Example for a filesystem deployment:

```bash
cp ttm.sqlite ttm.sqlite.before-restore
cp backups/ttm-YYYY-MM-DDTHH-MM-SS-sssZ.sqlite ttm.sqlite
rm -f ttm.sqlite-wal ttm.sqlite-shm
```

Never copy a live `ttm.sqlite` file directly as the backup strategy; use the generated online snapshots or SQLite's backup tooling.

## Concurrency and synchronization

The client no longer uploads the entire database. Each mutation is submitted as a validated command with the revision on which it was based. The server applies the command in one SQLite transaction and increments the revision.

If another device changed the data first, the stale command receives HTTP `409`. The client loads the latest snapshot and reports that the original action was not applied. It does not silently overwrite the other device.

A failed initial load leaves the application in a non-editable recovery state. Empty startup state is never automatically saved.

## Transfer completion records

A completed transfer records:

- actual start and completion timestamps;
- the authenticated staff member;
- fish-level source and destination tub movements;
- destination preparation, parameter matching, and equipment checks;
- notes or deviations.

Transfers must be completed in sequence. Phase 2 should add versioned, expert-approved protocol templates, container sanitation states, server-side notifications, and formal release criteria.

## Security notes

- Passwords are hashed with salted `scrypt`.
- Session tokens are random, stored as SHA-256 hashes, and sent in `HttpOnly`, `SameSite=Strict` cookies.
- Production cookies require HTTPS unless `TTM_SECURE_COOKIES=false` is set deliberately for trusted-LAN plain-HTTP deployments.
- CORS is not enabled; state-changing cross-origin requests are rejected.
- Login attempts are rate limited.
- Helmet and nginx security headers are enabled.
- The API validates request shape, business rules, and roles server-side.
- Keep the reverse proxy, Node image, npm dependencies, and host patched.

## Architecture

```text
Browser (React/Vite)
        │ same-origin HTTPS
        ▼
      nginx
        │ /api
        ▼
Express command API
        │ validated transaction
        ▼
SQLite WAL + audit log
        │ online backup
        ▼
backups/*.sqlite
```

## Repository layout

```text
src/                  React/TypeScript frontend
server/app.js         Express routes and middleware
server/auth.js        password hashing and sessions
server/database.js    SQLite schema, migration, revisions, transactions
server/domain.js      validation, roles, and business rules
server/backup.js      online backup and retention
server/test/          backend integration/domain tests
Dockerfile            production frontend/backend image
docker-compose.yml    persistent single-site deployment
```

## Known next-phase work

- Expert-approved, versioned quarantine protocol templates.
- Container/equipment inventory and sanitation/drying states.
- Server-side transfer reminders, acknowledgement, and escalation.
- Structured water-quality, feeding, symptom, treatment, and release events.
- Forced first-login password changes, password reset, and account deactivation.
- More granular technician/manager UI visibility.
