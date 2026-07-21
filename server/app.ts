import express from 'express';
import { scanWorkspace } from './workspaceScanner.ts';

export function createApiApp(workspaceRoot: string) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/workspace', async (_request, response) => {
    try {
      response.setHeader('Cache-Control', 'no-store');
      response.json(await scanWorkspace(workspaceRoot));
    } catch (error) {
      console.error('Workspace scan failed:', error);
      response.status(500).json({
        error: {
          code: 'WORKSPACE_SCAN_FAILED',
          message: 'The project directory could not be scanned.',
        },
      });
    }
  });

  return app;
}
