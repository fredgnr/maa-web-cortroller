import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import https from 'node:https';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { initDatabase } from './db/connection.js';
import { initDb } from './db/schema.js';
import { plansRouter } from './routes/plans.js';
import { executionsRouter } from './routes/executions.js';
import { devicesRouter } from './routes/devices.js';
import { maaRouter } from './routes/maa.js';
import { startScheduler } from './services/schedulerService.js';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createApp(): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  app.use('/api', plansRouter);
  app.use('/api', executionsRouter);
  app.use('/api', devicesRouter);
  app.use('/api/maa', maaRouter);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  if (config.nodeEnv === 'production') {
    const publicDir = path.resolve(__dirname, '../public');
    app.use(express.static(publicDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(publicDir, 'index.html'));
    });
  }

  return app;
}

function loadSsl(): { key: string; cert: string } | null {
  if (!config.sslKeyPath || !config.sslCertPath) return null;
  try {
    return {
      key: fs.readFileSync(config.sslKeyPath, 'utf-8'),
      cert: fs.readFileSync(config.sslCertPath, 'utf-8'),
    };
  } catch (err) {
    console.warn('[MAA Scheduler] SSL 证书加载失败，仅启动 HTTP');
    console.warn(err);
    return null;
  }
}

async function main() {
  const db = await initDatabase();
  initDb(db);

  const app = createApp();
  startScheduler();

  const ssl = loadSsl();

  // HTTP 总是 3001，HTTPS 总是 3000
  const httpPort = 3001;
  const httpsPort = 3000;

  if (ssl) {
    https.createServer(ssl, app).listen(httpsPort, () => {
      console.log(`[MAA Scheduler] HTTPS  on https://localhost:${httpsPort}`);
    });
  }

  http.createServer(app).listen(httpPort, () => {
    console.log(`[MAA Scheduler] HTTP   on http://localhost:${httpPort}`);
  });
  console.log(`[MAA Scheduler] Environment: ${config.nodeEnv}`);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
