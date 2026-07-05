// pm2 process definitions for a no-Docker deploy - see docs/DEPLOYMENT.md.
// Usage: pm2 start ecosystem.config.js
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
      name: 'civicflow-frontend',
      cwd: './apps/frontend',
      script: 'node_modules/.bin/next',
      args: 'start -p 3000',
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
