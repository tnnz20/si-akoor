import { createRequestHandler } from '@react-router/express';
import compression from 'compression';
import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import path from 'node:path';
import url from 'node:url';

const buildPath = path.resolve(process.argv[2] || './build/server/index.js');
const buildModule = await import(url.pathToFileURL(buildPath).href);

function normalizeOriginHost(entry) {
  const trimmed = entry.trim();
  if (!trimmed) return '';
  if (trimmed.includes('://')) {
    try {
      return new URL(trimmed).host;
    } catch {
      return '';
    }
  }
  return trimmed.replace(/\/+$/, '');
}

const defaultAllowedOrigins = ['siakoor.tapinkab.go.id'];
const envAllowedOrigins = (process.env.ALLOWED_ACTION_ORIGINS || '')
  .split(',')
  .map(normalizeOriginHost)
  .filter(Boolean);

const build = {
  ...buildModule,
  allowedActionOrigins: Array.from(
    new Set([
      ...(Array.isArray(buildModule.allowedActionOrigins) ? buildModule.allowedActionOrigins : []),
      ...defaultAllowedOrigins,
      ...envAllowedOrigins,
    ])
  ),
};

const rawAssetsDir = build.assetsBuildDirectory || 'build/client';
const assetsBuildDirectory = path.isAbsolute(rawAssetsDir)
  ? rawAssetsDir
  : path.resolve(process.cwd(), rawAssetsDir);
const rawPublicPath = build.publicPath || '/';
const publicPath = rawPublicPath.startsWith('/') ? rawPublicPath : `/${rawPublicPath}`;

const app = express();
app.disable('x-powered-by');
// Trust upstream reverse proxy headers (Nginx/Caddy/Cloudflare) so X-Forwarded-Proto
// and X-Forwarded-Host resolve https:// origins during React Router CSRF action checks.
app.set('trust proxy', true);
app.use(compression());
app.use(
  path.posix.join(publicPath, 'assets'),
  express.static(path.join(assetsBuildDirectory, 'assets'), {
    immutable: true,
    maxAge: '1y',
  })
);
app.use(publicPath, express.static(assetsBuildDirectory, { maxAge: '1h' }));
app.use('/.well-known', express.static(path.join(assetsBuildDirectory, '.well-known')));
app.use(morgan('tiny'));
app.all(
  '/{*splat}',
  createRequestHandler({
    build,
    mode: process.env.NODE_ENV || 'production',
  })
);

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST;
const onListen = (error) => {
  if (error) throw error;
  console.log(`[si-akoor] listening on http://${host || 'localhost'}:${port}`);
};
const server = host ? app.listen(port, host, onListen) : app.listen(port, onListen);

let isShuttingDown = false;

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;

    const forceExitTimer = setTimeout(() => process.exit(1), 10000);
    forceExitTimer.unref();
    server.close((error) => {
      clearTimeout(forceExitTimer);
      if (error) {
        console.error(error);
        process.exit(1);
      }
      process.exit(0);
    });
    server.closeIdleConnections?.();
  });
}
