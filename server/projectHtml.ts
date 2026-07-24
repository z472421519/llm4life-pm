import { readdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { ProjectHtmlFile } from '../types.ts';

const MAX_HTML_FILES_PER_PROJECT = 500;
const EXCLUDED_DIRECTORIES = new Set([
  '.git',
  '.cache',
  '.venv',
  'asan--',
  'cache',
  'data',
  'firmware',
  'firmware_complete',
  'firmware_mirror',
  'node_modules',
  'references',
  'rust',
  'sanrazor',
  'target',
  'third_party',
  'vendor',
  'venv',
]);
const WEB_FILE_EXTENSIONS = new Set([
  '.css', '.gif', '.htm', '.html', '.ico', '.jpeg', '.jpg', '.js', '.json',
  '.map', '.mjs', '.png', '.svg', '.ttf', '.txt', '.webmanifest', '.webp',
  '.woff', '.woff2', '.xml',
]);

export interface ProjectHtmlSource {
  root: string;
  label: string;
}

export interface ProjectHtmlScanResult {
  configured: boolean;
  files: ProjectHtmlFile[];
  sources: ProjectHtmlSource[];
  truncated: boolean;
  warnings: string[];
}

const normalizeDirectoryValue = (value: string): string => value
  .replace(/`/g, '')
  .replace(/\*\*/g, '')
  .trim();

export function extractProjectDirectories(markdown: string): string[] {
  const row = markdown.match(/^\|\s*(?:项目目录|Project Directory)\s*\|\s*([^|\n]+?)\s*\|/mi);
  if (!row) return [];

  return [...new Set(row[1]
    .split(/<br\s*\/?\s*>|[;；]/i)
    .map(normalizeDirectoryValue)
    .filter(Boolean))];
}

export function redactProjectDirectories(markdown: string): string {
  const directoryCount = extractProjectDirectories(markdown).length;
  if (directoryCount === 0) return markdown;
  return markdown.replace(
    /^(\|\s*(?:项目目录|Project Directory)\s*\|)\s*[^|\n]+?(\s*\|)$/mi,
    `$1 已配置 ${directoryCount} 个目录 $2`,
  );
}

const encodeRelativePath = (relativePath: string): string => relativePath
  .split('/')
  .map(segment => encodeURIComponent(segment))
  .join('/');

export async function scanProjectHtml(
  projectId: string,
  markdown: string,
): Promise<ProjectHtmlScanResult> {
  const configuredDirectories = extractProjectDirectories(markdown);
  const files: ProjectHtmlFile[] = [];
  const sources: ProjectHtmlSource[] = [];
  const warnings: string[] = [];
  let truncated = false;

  for (const [configuredIndex, configuredRoot] of configuredDirectories.entries()) {
    if (!path.isAbsolute(configuredRoot)) {
      warnings.push(`Project directory ${configuredIndex + 1} must be absolute.`);
      continue;
    }

    try {
      const root = await realpath(configuredRoot);
      const details = await stat(root);
      if (!details.isDirectory()) {
        warnings.push(`Project directory ${configuredIndex + 1} is not a directory.`);
        continue;
      }
      if (sources.some(source => source.root === root)) continue;
      sources.push({ root, label: path.basename(root) });
    } catch {
      warnings.push(`Project directory ${configuredIndex + 1} is unavailable.`);
    }
  }

  const visit = async (source: ProjectHtmlSource, sourceIndex: number, directory: string): Promise<void> => {
    if (files.length >= MAX_HTML_FILES_PER_PROJECT) {
      truncated = true;
      return;
    }

    let entries;
    try {
      entries = await readdir(directory, { withFileTypes: true });
    } catch {
      warnings.push(`Could not scan ${source.label}`);
      return;
    }

    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= MAX_HTML_FILES_PER_PROJECT) {
        truncated = true;
        return;
      }
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;

      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name.toLowerCase())) {
          await visit(source, sourceIndex, absolutePath);
        }
        continue;
      }

      if (!entry.isFile() || !['.html', '.htm'].includes(path.extname(entry.name).toLowerCase())) continue;
      const relativePath = path.relative(source.root, absolutePath).split(path.sep).join('/');
      files.push({
        id: `${sourceIndex}:${relativePath}`,
        name: entry.name,
        relativePath,
        sourceLabel: source.label,
        url: `/api/projects/${encodeURIComponent(projectId)}/files/${sourceIndex}/${encodeRelativePath(relativePath)}`,
      });
    }
  };

  for (const [sourceIndex, source] of sources.entries()) {
    await visit(source, sourceIndex, source.root);
    if (truncated) break;
  }

  return {
    configured: configuredDirectories.length > 0,
    files,
    sources,
    truncated,
    warnings,
  };
}

export class ProjectWebFileError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

export async function resolveProjectWebFile(source: ProjectHtmlSource, requestedPath: string): Promise<string> {
  const relativePath = requestedPath.replace(/^\/+/, '');
  const segments = relativePath.split(/[\\/]/);
  if (!relativePath || segments.some(segment => !segment || segment === '..' || segment.startsWith('.'))) {
    throw new ProjectWebFileError('Invalid project file path.', 400);
  }
  if (!WEB_FILE_EXTENSIONS.has(path.extname(relativePath).toLowerCase())) {
    throw new ProjectWebFileError('This file type is not available through the dashboard.', 403);
  }

  let target: string;
  try {
    target = await realpath(path.resolve(source.root, ...segments));
  } catch {
    throw new ProjectWebFileError('Project file not found.', 404);
  }

  const rootPrefix = source.root.endsWith(path.sep) ? source.root : `${source.root}${path.sep}`;
  if (!target.startsWith(rootPrefix)) {
    throw new ProjectWebFileError('Project file path is outside the configured directory.', 403);
  }
  const details = await stat(target);
  if (!details.isFile()) throw new ProjectWebFileError('Project file not found.', 404);
  return target;
}
