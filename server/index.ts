import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer, loadEnv } from 'vite';
import { createApiApp } from './app.ts';
import { validateWorkspaceRoot } from './workspaceScanner.ts';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.env.NODE_ENV === 'production' ? 'production' : 'development';
const env = loadEnv(mode, projectRoot, '');
const workspaceRoot = env.PROJECTS_ROOT?.trim();
const host = env.HOST?.trim() || '127.0.0.1';
const port = Number.parseInt(env.PORT || '3000', 10);

if (!workspaceRoot) {
  console.error('Missing PROJECTS_ROOT. Copy .env.example to .env.local and configure an absolute project directory.');
  process.exit(1);
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be a valid TCP port.');
  process.exit(1);
}

try {
  await validateWorkspaceRoot(workspaceRoot);
} catch (error) {
  console.error(`Cannot read PROJECTS_ROOT: ${error instanceof Error ? error.message : 'Unknown error'}`);
  process.exit(1);
}

const app = createApiApp(workspaceRoot);

if (mode === 'development') {
  const vite = await createViteServer({
    root: projectRoot,
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(projectRoot, 'dist');
  app.use(express.static(distPath));
  app.use((_request, response) => response.sendFile(path.join(distPath, 'index.html')));
}

app.listen(port, host, () => {
  console.log(`Project dashboard listening on http://${host}:${port}`);
  console.log(`Reading projects from ${workspaceRoot}`);
});
