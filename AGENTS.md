# Repository Guidelines

## Project Structure & Module Organization

This repository is a read-only React 19, TypeScript, Vite, and Express project dashboard. `index.tsx` mounts the client and `App.tsx` owns loading, refresh, selection, and theme state. Reusable views live in `components/`; parsing, API calls, and derived selectors live in `services/`. The `server/` directory contains the Express API, filesystem scanner, and server entry point. Shared client/server models belong in `types.ts`. Global responsive styles are in `index.css`, and `Overview-Template.md` documents the Markdown format.

## Build, Test, and Development Commands

- `npm install`: install dependencies from `package-lock.json`.
- `npm run dev`: start Express with Vite middleware and file watching.
- `npm run typecheck`: validate all TypeScript without emitting files.
- `npm test`: run the Vitest suite once.
- `npm run build`: create the production frontend in `dist/`.
- `npm run start`: serve the read-only API and built frontend.

Copy `.env.example` to `.env.local`; configure an absolute `PROJECTS_ROOT`, the Mac's Tailscale IP as `HOST`, and optionally `PORT`.

## Coding Style & Naming Conventions

Use two-space indentation, semicolons, single-quoted imports and strings, and functional React components. Components and exported types use PascalCase; functions, hooks, and variables use camelCase. Keep server filesystem logic independent from Express handlers so it remains testable. Never expose absolute filesystem paths in API responses or add write routes without an explicit product decision.

## Testing Guidelines

Use Vitest and name tests `*.test.ts` beside the tested module. Cover parser changes with representative Markdown, scanner changes with temporary directories, and selectors with deterministic project fixtures. Run `npm run typecheck`, `npm test`, and `npm run build` before submitting. For UI changes, verify 768x1024 and 1024x768 iPad viewports, light/dark themes, empty/error states, and long task names.

## Commit & Pull Request Guidelines

Use short imperative subjects such as `Add read-only workspace API` or `Fix iPad task layout`. Keep commits focused. Pull requests should summarize behavior, list verification commands, link relevant issues, and include screenshots for visual changes. Never commit `.env.local`, API keys, project data, or generated `dist/` files.
