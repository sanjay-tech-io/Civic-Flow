# Deploying CivicFlow (no Docker, single Linux VM)

This covers taking the app from `pnpm dev`/`uvicorn --reload` on localhost to two long-running
processes (backend, AI service) plus a static frontend build, on a plain Ubuntu/Debian VM,
behind nginx with TLS. No containers anywhere - matches how the app already runs locally (see
`RUNNING.md`).

## 1. Server prerequisites

```bash
# Node.js 20+, pnpm
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
npm install -g pnpm pm2

# Python 3.11+
sudo apt-get install -y python3.11 python3.11-venv

# nginx + certbot
sudo apt-get install -y nginx certbot python3-certbot-nginx
```

## 2. Database (Neon)

Already hosted - nothing to install. Just:
- Use the **pooled** connection string for the running app (`DATABASE_URL` in `apps/backend/.env`), the **non-pooled** one only for one-off admin work (`prisma db execute`, `pg_dump`).
- Confirm `sslmode=require` is in the connection string - Neon requires TLS, and the app's `DATABASE_URL` example already includes it.
- Run `scripts/backup.sh` on a cron schedule from day one (see `RUNNING.md`'s Backups section) - this matters more here than in local dev, since uploaded photos live on this VM's disk (`STORAGE_DRIVER=local` default, see `apps/backend/src/storage/`).

## 3. Get the code and install

```bash
git clone <your-repo-url> /opt/civicflow
cd /opt/civicflow
pnpm install
cd apps/backend && cp .env.example .env   # fill in real values, see RUNNING.md's env table
cd ../frontend && cp .env.example .env.local
cd ../../services/ai && cp .env.example .env
python3.11 -m venv venv
./venv/bin/pip install -r requirements.txt
cd /opt/civicflow
```

Set `NODE_ENV=production` in `apps/backend/.env` and a real `FRONTEND_URL` (your actual
domain, not `localhost`) - `validateEnv()` (`apps/backend/src/config/env.ts`) will refuse to
boot if `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, or
`AI_SERVICE_URL` are missing, so you'll find out immediately if something's unset rather than
serving broken auth silently.

## 4. Build

```bash
cd apps/backend && pnpm build   # tsc -> dist/
cd ../frontend && pnpm build    # vite build -> dist/ (static files)
```

**Does the frontend need a running Node server, or can it be a static export?** As of the
Phase 7 migration off Next.js, it's a plain client-side-rendered SPA (Vite + React Router) -
`apps/frontend/dist/` is static HTML/JS/CSS with no server-side rendering or middleware left to
run, so nginx serves it directly (§6) with no Node process behind it at all. This is simpler
than the old Next.js setup, which needed `next start` running continuously because its
`next-intl` middleware and the landing page's server-side fetch both required the Node runtime.

## 5. Run the backend + AI service under pm2

The repo root has `ecosystem.config.js` defining the two processes that still need a running
Node/Python process (backend, AI service) - the frontend is static files, not a pm2 app:

```bash
cd /opt/civicflow
pm2 start ecosystem.config.js
pm2 save
pm2 startup   # prints a systemd command to run once, so pm2 survives a reboot
```

Log rotation (pm2 logs grow forever otherwise):
```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 14
```

Useful commands: `pm2 status`, `pm2 logs civicflow-backend`, `pm2 restart civicflow-backend`.

## 6. nginx reverse proxy + TLS

`/etc/nginx/sites-available/civicflow`:

```nginx
server {
    listen 80;
    server_name your-domain.example;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    location / {
        root /opt/civicflow/apps/frontend/dist;
        try_files $uri /index.html;
    }
}
```

The `try_files $uri /index.html` fallback is required for a client-side-routed SPA - without
it, a hard refresh (or a bookmarked/shared link) on a nested path like
`/en/dashboard/citizen/reports/<id>` would hit nginx directly and 404, since no such file
exists on disk; the fallback serves `index.html` instead and lets React Router resolve the
route client-side. The same rule applies to any static host this gets deployed to instead of
nginx (Netlify/Vercel/S3+CloudFront/etc. all call this "SPA fallback" or "rewrite all paths to
index.html" - the mechanism differs per host, but every one of them needs it).

```bash
sudo ln -s /etc/nginx/sites-available/civicflow /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.example   # sets up TLS, auto-renewal via a systemd timer
```

Update `apps/frontend/.env.local`'s `VITE_API_URL`/`VITE_SOCKET_URL` and `apps/backend/.env`'s
`FRONTEND_URL` to the real `https://your-domain.example` once this is live, then rebuild the
frontend (`pnpm build` - the static output just needs to exist at the `nginx` `root` path
above, no restart needed) and `pm2 restart civicflow-backend`.

The AI service (`services/ai`, port 8001) is deliberately **not** exposed through nginx -
only the backend calls it, over `localhost`, so it has no public route at all.

## 7. Health checks

`GET /health` on the backend already reports Postgres and AI-service reachability (from
Phase 1) - it's proxied at `https://your-domain.example/api/health`. Point an uptime monitor
(UptimeRobot, Better Uptime, a cron `curl` + alert, whatever you already use) at that URL and
alert on anything other than `{"status":"ok","postgres":true,"aiService":true}`.

## 8. Deploying an update

```bash
cd /opt/civicflow
git pull
pnpm install
cd apps/backend && pnpm build && cd ../frontend && pnpm build
pm2 restart ecosystem.config.js
```

If the update includes a schema change, generate and review the SQL with
`prisma migrate diff` before running it against the live `DATABASE_URL` - see the note in
`README.md` about not running `prisma migrate dev` blind against a database with real data.
