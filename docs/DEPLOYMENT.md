# Deploying CivicFlow (no Docker, single Linux VM)

This covers taking the app from `pnpm dev`/`uvicorn --reload` on localhost to three
long-running processes on a plain Ubuntu/Debian VM, behind nginx with TLS. No containers
anywhere - matches how the app already runs locally (see `RUNNING.md`).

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
cd ../frontend && pnpm build    # next build
```

**Does the frontend need a running Node server, or can it be a static export?** A running
server - confirmed by checking the actual pages: the `next-intl` middleware (`middleware.ts`)
runs on every request to resolve the locale, and the landing page (`app/[locale]/page.tsx`)
does a server-side `fetch` to `/analytics/public` at request time. Both require the Node
runtime. Use `next start`, not `next export`.

## 5. Run everything under pm2

The repo root has `ecosystem.config.js` defining all three processes (backend, frontend, AI
service):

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
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/civicflow /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.example   # sets up TLS, auto-renewal via a systemd timer
```

Update `apps/frontend/.env.local`'s `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_SOCKET_URL` and
`apps/backend/.env`'s `FRONTEND_URL` to the real `https://your-domain.example` once this is
live, then rebuild and `pm2 restart` both.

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
