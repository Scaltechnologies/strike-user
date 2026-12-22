# STRIKE website

Public website for STRIKE (www.strikeapp.in), plus a small API for the parts
that need a server: contact enquiries, support conversations, careers and the
newsroom. STRIKE staff manage those at `/admin`.

```
strike-user/
├── src/                 React 19 + Vite + Tailwind website
│   ├── config/links.js  All external links (Play Store apps, LinkedIn, App Store)
│   ├── content/legal/   Privacy Policy, Terms, Account Deletion (owner-supplied text)
│   ├── services/        API client (api.js) and feature services
│   └── pages/admin/     Admin panel (lazy-loaded, staff only)
├── server/              Website API: Node 24, Express 5, SQLite (node:sqlite)
├── scripts/             check-legal.mjs and brand-asset scripts
└── docs/LEGAL_REVIEW.md Legal/business items awaiting approval
```

## Local development

Requires **Node.js 22.13 or newer** (Node 24 recommended; CI uses Node 24).

```bash
# 1. Website
npm install
npm run dev               # http://localhost:5173 (use --port 5174 if you prefer)

# 2. API, in a second terminal
cd server
npm install
cp .env.example .env      # then fill in the values, see below
npm run hash-password     # prints ADMIN_PASSWORD_HASH for .env
npm run dev               # http://localhost:8787
```

The Vite dev server proxies `/api` and `/uploads` to the API, so the browser
talks to a single origin. If the API isn't running, the contact form, Support
Hub, careers and newsroom show a clear "couldn't reach the servers" message.
They never fake a success.

For local development, set `NODE_ENV=development` and
`CORS_ORIGINS=http://localhost:5173` in `server/.env`.

## Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run dev` / `build` / `preview` | Vite dev server, production build to `dist/`, preview of the build |
| root | `npm run lint` | ESLint (website, API and scripts) |
| root | `npm run check:legal` | Integrity checks for the legal documents (see `docs/LEGAL_REVIEW.md` for open warnings) |
| server | `npm start` / `npm run dev` | Start the API (dev mode restarts on file changes) |
| server | `npm test` | API integration tests (boot the real app against a temporary database) |
| server | `npm run migrate` | Apply database migrations without starting the server |
| server | `npm run backup -- <file>` | Consistent copy of the database, safe while the API runs |
| server | `npm run hash-password` | Generate an admin password hash |

## Environment variables

### Website (build time), see `.env.example`

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty)* | API origin. Leave empty when the API is served on the same origin under `/api` (recommended). |
| `VITE_DEV_API_TARGET` | `http://localhost:8787` | Development only: where `npm run dev` proxies API calls. |

### API (runtime), see `server/.env.example`

| Variable | Required in production | Purpose |
|---|---|---|
| `NODE_ENV` | yes (`production`) | Turns on production checks and HSTS. |
| `PORT` | – | Port to listen on (default 8787). |
| `TRUST_PROXY` | yes, behind nginx (`1`) | Number of proxies in front, for correct client IPs in rate limiting. |
| `CORS_ORIGINS` | yes | Comma-separated website origins allowed to call the API. |
| `SITE_URL` | yes | Public site URL, used in email links. |
| `DATA_DIR`, `DB_FILE` | – | Where the SQLite database and uploads live (default `server/data/`). |
| `ADMIN_EMAIL` | yes | Admin login email. |
| `ADMIN_PASSWORD_HASH` | yes | From `npm run hash-password`. Never store the plain password. |
| `SESSION_SECRET` | yes, 32+ chars | Signs admin sessions. |
| `TICKET_TOKEN_SECRET` | yes, 32+ chars | Derives support-conversation access keys. Rotating it invalidates all existing customer links. |
| `SESSION_TTL_SECONDS` | – | Admin session length (default 8 hours). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | recommended | Outgoing email. Without SMTP, submissions are still saved and visible in `/admin`, but no emails are sent. The UI and admin panel say so. |
| `NOTIFY_EMAIL` | – | Inbox for new enquiries, tickets and applications (default support.striketechnologies@gmail.com). |

The API **refuses to start** with `NODE_ENV=production` if the admin
credentials, either secret, or `CORS_ORIGINS` are missing.

Never commit `.env` files. `.gitignore` excludes them, along with `server/data/`.

## API

Public:

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Status, database check, and whether email/admin are configured |
| `POST /api/contact` | Contact enquiry → stored, then notifies `NOTIFY_EMAIL` |
| `POST /api/support/tickets` | Start a support conversation; returns ticket and access key |
| `GET /api/support/tickets/:id` | Conversation (requires `X-Ticket-Token`) |
| `POST /api/support/tickets/:id/messages` | Customer reply (requires `X-Ticket-Token`) |
| `GET /api/jobs`, `GET /api/jobs/:id` | Open positions |
| `POST /api/applications` | Job or general application (multipart, optional resume) |
| `GET /api/articles`, `GET /api/articles/:slug` | Published newsroom articles |
| `GET /uploads/covers/:file` | Article cover images |

Admin (`Authorization: Bearer <token>` from `POST /api/admin/login`):
`GET /me`, `GET /summary`; support inbox
`GET /support/tickets?status=&q=`, `GET|PATCH /support/tickets/:id`,
`POST /support/tickets/:id/messages`; `GET|PATCH /enquiries`;
`GET|POST /jobs`, `PATCH|DELETE /jobs/:id`; `GET /applications`,
`PATCH /applications/:id`, `GET /applications/:id/resume`;
`GET|POST /articles`, `PATCH|DELETE /articles/:id`. All paths are under `/api/admin`.

### Security measures

- Every input is validated, trimmed and length-capped on the server, mirroring the client-side checks.
- All SQL uses prepared statements. Search escapes LIKE wildcards.
- Message, article and job text is stored and rendered as plain text. No user-supplied HTML is ever rendered or emailed.
- Rate limits per IP: contact, tickets and applications 5/hour; ticket replies 20 per 10 minutes; login 10 per 15 minutes; ticket reads 120/minute.
- Spam protection: a hidden honeypot field and a minimum fill time. Idempotency keys prevent duplicate submissions.
- Uploads: resumes (PDF/DOCX, 5 MB) and covers (JPG/PNG/WebP, 3 MB) are identified by their file bytes, saved under random names, and resumes are served only to admins as downloads.
- Admin login uses scrypt password hashes, HMAC-signed expiring sessions, a timing-safe comparison and a bearer token. No cookies are used, so CSRF doesn't apply.
- Security headers, an allow-listed CORS policy, and JSON error responses that don't leak internals.
- Request logs record method, path, status and duration only. They never contain message bodies or tokens.

The rate limiter is in memory, which is correct for the single API instance
this setup runs. If the API is ever scaled to several instances, move it to a
shared store such as Redis.

## Database and migrations

SQLite file at `server/data/strike.db`, in WAL mode. Migrations live in
`server/src/migrations.js` and are append-only. They apply automatically on
start-up, or via `npm run migrate`, and are recorded in `schema_migrations`.

| Version | Name | Tables |
|---|---|---|
| 1 | `initial_schema` | `contact_enquiries`, `support_tickets`, `support_messages`, `jobs`, `job_applications`, `articles` |

**Back up `server/data/` regularly.** It holds the database and all uploaded files.
To back up while running: `npm run backup -- backups/strike-$(date +%F).db` in `server/`.
Every deploy also takes a backup before migrating (see below).

## SEO

Page titles, descriptions, share tags and the structured data (company, website,
app) all live in `src/config/seo.js`. To change what Google shows for a page, edit
it there.

`npm run build` runs `scripts/seo-build.mjs` after Vite. Because this is a
single-page app, every URL would otherwise get the same `index.html`, so the
script writes a copy per page (`dist/explore/index.html` and so on) with that
page's tags filled in, adds the JSON-LD structured data, and writes
`dist/sitemap.xml`. In the browser, `src/components/RouteMeta.jsx` keeps the same
tags in step during in-app navigation. A new public page needs an entry in
`PAGES` to get its own title and a place in the sitemap.

## Deployment

One VPS (Ubuntu or Debian), with nginx serving the static site and proxying the
API. Deploys are automatic: every push to `main` that passes CI is deployed by
`.github/workflows/deploy.yml`.

### Server layout

```
/srv/strike/
├── releases/<commit-sha>/   one folder per deploy: dist/ (website) and server/ (API)
├── current -> releases/…    the live release; nginx and systemd point here
└── shared/
    ├── .env                 API settings (linked into every release)
    ├── data/                SQLite database and uploads (DATA_DIR)
    └── backups/             automatic pre-migration backups (newest 20 kept)
```

Each deploy uploads a new release folder, installs the API's dependencies, backs
up the database, runs migrations, then switches `current` to the new release in
one step and restarts the API. If `/api/health` doesn't answer within 40 seconds,
it switches back to the previous release by itself. The newest 5 releases are kept
for rollbacks.

### One-time server setup

1. Install Node.js 24, nginx, rsync and curl.
2. Create a deploy user and the folders:
   ```bash
   sudo adduser --disabled-password --gecos "" deploy
   sudo mkdir -p /srv/strike/releases /srv/strike/shared/data /srv/strike/shared/backups
   sudo chown -R deploy: /srv/strike
   ```
3. Create `/srv/strike/shared/.env` from `server/.env.example` (owned by `deploy`,
   `chmod 600`). Set `NODE_ENV=production`, `DATA_DIR=/srv/strike/shared/data`,
   `TRUST_PROXY=1`, `CORS_ORIGINS=https://www.strikeapp.in`,
   `SITE_URL=https://www.strikeapp.in`, plus the admin, secret and SMTP values.
   If the API already ran from an older setup, copy its `server/data/` contents into
   `/srv/strike/shared/data/` first.
4. Create the API service, `/etc/systemd/system/strike-api.service`:
   ```ini
   [Unit]
   Description=STRIKE website API
   After=network.target

   [Service]
   User=deploy
   WorkingDirectory=/srv/strike/current/server
   ExecStart=/usr/bin/node --env-file=.env src/index.js
   Restart=on-failure

   [Install]
   WantedBy=multi-user.target
   ```
   Then `sudo systemctl daemon-reload && sudo systemctl enable strike-api`. It
   starts on the first deploy, once `current` exists.
5. Let the deploy user restart only that service. Run `sudo visudo -f /etc/sudoers.d/strike-deploy`
   and add:
   ```
   deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart strike-api
   ```
6. nginx, with HTTPS (e.g. certbot):
   ```nginx
   server {
     server_name www.strikeapp.in;
     root /srv/strike/current/dist;
     location /api/     { proxy_pass http://127.0.0.1:8787; proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for; client_max_body_size 6m; }
     location /uploads/ { proxy_pass http://127.0.0.1:8787; }
     location /         { try_files $uri /index.html; }   # SPA routes
   }
   ```
   With this setup, `VITE_API_BASE_URL` stays empty.

### GitHub setup

1. Make a key pair for deploys, on your own computer:
   `ssh-keygen -t ed25519 -N "" -C strike-deploy -f strike-deploy`.
   Add `strike-deploy.pub` to `/home/deploy/.ssh/authorized_keys` on the server.
2. In the repository, open **Settings → Environments**, create **`production`**,
   and limit **Deployment branches** to `main`. Optionally add **Required
   reviewers** so each deploy waits for approval.
3. Add these to the `production` environment:

   | Kind | Name | Value |
   |---|---|---|
   | Secret | `DEPLOY_SSH_KEY` | Contents of the private key file `strike-deploy` |
   | Secret | `DEPLOY_KNOWN_HOSTS` | Output of `ssh-keyscan -t ed25519 <server>`. Check the fingerprint against the server's own (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`) |
   | Variable | `DEPLOY_HOST` | Server hostname or IP |
   | Variable | `DEPLOY_USER` | `deploy` |
   | Variable | `SITE_URL` | `https://www.strikeapp.in` |
   | Variable (optional) | `DEPLOY_PORT`, `APP_DIR`, `API_SERVICE`, `API_PORT` | Defaults: `22`, `/srv/strike`, `strike-api`, `8787` |
   | Variable (optional) | `NODE_DIR` | A separate Node 24 install (e.g. `/opt/node-24`) when the server's system Node is older. Use the same Node in the systemd `ExecStart` |
   | Variable (optional) | `DEPLOY_API` | `true` to also deploy and restart the API. Unset, only the website (`dist/`) is deployed, and the API steps above (`.env`, systemd, sudoers, nginx `/api`) aren't needed |
   | Variable (optional) | `VITE_API_BASE_URL` | Only if the API is on a different origin |

4. Delete the local key files once they're stored in GitHub and on the server.

### Deploying and rolling back

- **Deploy:** merge or push to `main`. CI runs, and if it passes, Deploy runs.
  Progress and the live URL show under **Actions → Deploy**.
- **Redeploy:** **Actions → Deploy → Run workflow** on `main`, with the field empty.
- **Roll back:** **Actions → Deploy → Run workflow**, and paste the full commit SHA
  of an earlier deploy (one of the last 5). It switches back without rebuilding.
  Migrations are not undone. They're append-only, so older code keeps working,
  and the backup taken before each migration is in `/srv/strike/shared/backups/`.

Static-only hosts such as Netlify or Vercel can serve `dist/`, but the API
needs a Node host with a persistent disk for SQLite and uploads. Point
`VITE_API_BASE_URL` at that host.

## CI/CD

`.github/workflows/ci.yml` runs on pushes and pull requests:
- lint, the legal check, the production build and `npm audit` for the website;
- tests and `npm audit` for the API.

`.github/workflows/deploy.yml` deploys `main` to production after CI passes on it
(see "Deployment"). Pull requests are never deployed.
