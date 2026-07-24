import express from 'express';
import { ProjectHtmlSource, ProjectWebFileError, resolveProjectWebFile } from './projectHtml.ts';
import { scanWorkspaceState } from './workspaceScanner.ts';

export function createApiApp(workspaceRoot: string) {
  const app = express();
  app.disable('x-powered-by');
  let htmlSourcesByProject = new Map<string, ProjectHtmlSource[]>();

  const refreshWorkspace = async () => {
    const state = await scanWorkspaceState(workspaceRoot);
    htmlSourcesByProject = state.htmlSourcesByProject;
    return state.snapshot;
  };

  app.get('/api/workspace', async (_request, response) => {
    try {
      response.setHeader('Cache-Control', 'no-store');
      response.json(await refreshWorkspace());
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

  app.use('/api/projects/:projectId/files/:sourceIndex', async (request, response, next) => {
    if (!['GET', 'HEAD'].includes(request.method)) return next();

    try {
      if (htmlSourcesByProject.size === 0) await refreshWorkspace();
      const sources = htmlSourcesByProject.get(request.params.projectId);
      const sourceIndex = Number.parseInt(request.params.sourceIndex, 10);
      if (!sources || !Number.isInteger(sourceIndex) || !sources[sourceIndex]) {
        response.status(404).json({ error: { message: 'Project HTML source not found.' } });
        return;
      }

      let requestedPath: string;
      try {
        requestedPath = decodeURIComponent(request.path);
      } catch {
        throw new ProjectWebFileError('Invalid project file path.', 400);
      }
      const absolutePath = await resolveProjectWebFile(sources[sourceIndex], requestedPath);
      response.setHeader('Cache-Control', 'no-store');
      response.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
      // Sandboxed previews have an opaque origin, so their own CSS and scripts
      // must be loadable cross-origin while the iframe sandbox provides isolation.
      response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      response.setHeader('X-Content-Type-Options', 'nosniff');
      response.sendFile(absolutePath, error => {
        if (error && !response.headersSent) next(error);
      });
    } catch (error) {
      if (error instanceof ProjectWebFileError) {
        response.status(error.status).json({ error: { message: error.message } });
        return;
      }
      next(error);
    }
  });

  return app;
}
