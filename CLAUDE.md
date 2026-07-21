# CLAUDE.md

## Commands

```bash
npm run dev        # Express + Vite development server
npm run build      # Production frontend build
npm run start      # Serve API and dist/ in production
npm run typecheck  # TypeScript validation
npm test           # Vitest suite
```

## Environment

Copy `.env.example` to `.env.local`. `PROJECTS_ROOT` is required and must point to the directory containing project folders. `HOST` should be the Mac's Tailscale IP for Tailnet-only access; `PORT` defaults to 3000.

## Architecture

This is a read-only React 19 + TypeScript project dashboard served by an Express process.

1. `server/workspaceScanner.ts` recursively finds `Overview.md`, parses it, and returns project snapshots without absolute paths. A unique `项目 ID` is the stable identity; relative paths are fallback IDs and current locations.
2. `server/app.ts` exposes only `GET /api/workspace`.
3. `server/index.ts` hosts the API plus Vite middleware in development or `dist/` in production.
4. `App.tsx` owns snapshot loading, manual refresh, project selection, errors, and theme state.
5. `Dashboard.tsx` renders cross-project Todos, summaries, projects, and milestones.
6. `ProjectDetail.tsx` renders structured project data and the original Markdown.

Shared interfaces are in `types.ts`; parsing and derived Todo selectors are in `services/`. The app has no client-side directory picker, write endpoint, offline synchronization, or AI integration.
