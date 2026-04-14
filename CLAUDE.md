# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev      # Start dev server at localhost:3000
npm run build    # Production build
npm run preview  # Preview production build
```

No lint or test scripts are configured.

## Environment

Requires `GEMINI_API_KEY` in `.env.local` for AI features.

## Architecture

**RepoManager AI** — a React + TypeScript + Vite SPA that lets users open a local project directory and view/analyze its markdown files with Google Gemini AI.

**Tech stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS (CDN), Recharts, react-markdown, `@google/genai`

**Data flow:**
1. `fileSystemService.ts` — uses the browser File System Access API to read a local directory into a `FileNode` tree
2. `templateParser.ts` — parses `Overview.md` files (bilingual Chinese/English) into `ProjectData` structs (tasks, milestones, owners, progress)
3. `App.tsx` — holds root state: selected file, open directory, view mode
4. `Dashboard.tsx` — aggregates `ProjectData` across all projects; renders status pie chart, progress bars, milestone timeline
5. `FileViewer.tsx` — renders the selected markdown file; triggers Gemini analysis (summary, action items, risk level, tags) or multi-turn chat via `geminiService.ts`
6. `DependencyGraph.tsx` — visualizes project-to-project dependencies parsed from markdown
7. `Sidebar.tsx` — collapsible file tree navigation

**Key types** are in `types.ts`: `FileNode`, `ProjectData`, `AnalysisResult`, `ChatMessage`.

**Tailwind** is loaded via CDN (not PostCSS), with custom slate shades (850/900/950) defined in `index.html`. Dark theme throughout.

**Path alias:** `@/` resolves to the project root (configured in `vite.config.ts` and `tsconfig.json`).
