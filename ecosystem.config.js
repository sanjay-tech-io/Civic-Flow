// pm2 process definitions for a no-Docker deploy - see docs/DEPLOYMENT.md.
// Usage: pm2 start ecosystem.config.js
// Phase 7 (Vite migration): the frontend is now a static SPA build (apps/frontend/dist), served
// directly by nginx - no Node process for it anymore, hence only 2 apps here now.
module.exports = {
  apps: [
    {
      name: 'civicflow-backend',
      cwd: './apps/backend',
      script: 'dist/src/app.js',
      env: { NODE_ENV: 'production' },
      autorestart: true,
      max_restarts: 10,
      restart_delay: 2000
    },
    {
      name: 'civicflow-ai',
      cwd: './services/ai',
      script: './venv/bin/uvicorn',
      args: 'main:app --host 0.0.0.0 --port 8001',
      interpreter: 'none',
      autorestart: true,
      max_restarts: 10,
      restart_delay: 2000
    }
  ]
}
