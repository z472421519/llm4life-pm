import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { FileType, ProjectSnapshot, WorkspaceSnapshot } from '../types.ts';
import { parseProjectTemplate } from '../services/templateParser.ts';

const EXCLUDED_DIRECTORIES = new Set(['.git', 'node_modules', 'dist']);

export async function validateWorkspaceRoot(rootPath: string): Promise<string> {
  const resolved = path.resolve(rootPath);
  const details = await stat(resolved);
  if (!details.isDirectory()) {
    throw new Error('PROJECTS_ROOT must point to a directory.');
  }
  await readdir(resolved);
  return resolved;
}

export async function scanWorkspace(rootPath: string): Promise<WorkspaceSnapshot> {
  const root = await validateWorkspaceRoot(rootPath);
  const projects: ProjectSnapshot[] = [];
  const warnings: string[] = [];
  const usedProjectIds = new Map<string, string>();

  const visit = async (directory: string): Promise<void> => {
    const entries = await readdir(directory, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;

      const absolutePath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) continue;

      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name)) await visit(absolutePath);
        continue;
      }

      if (!entry.isFile() || entry.name.toLowerCase() !== 'overview.md') continue;

      const relativePath = path.relative(root, absolutePath).split(path.sep).join('/');
      try {
        const overviewMarkdown = await readFile(absolutePath, 'utf8');
        const parsed = parseProjectTemplate({
          id: relativePath,
          name: entry.name,
          type: FileType.MARKDOWN,
          path: relativePath,
          content: overviewMarkdown,
        });

        if (parsed) {
          const requestedId = parsed.projectCode || relativePath;
          const existingPath = usedProjectIds.get(requestedId);
          const id = existingPath ? relativePath : requestedId;
          if (existingPath) {
            warnings.push(`Duplicate project ID "${requestedId}" in ${existingPath} and ${relativePath}; using the path for ${relativePath}`);
          } else {
            usedProjectIds.set(requestedId, relativePath);
          }
          projects.push({
            ...parsed,
            id,
            fileId: id,
            relativePath,
            overviewMarkdown,
          });
        }
      } catch {
        warnings.push(`Could not read ${relativePath}`);
      }
    }
  };

  await visit(root);
  projects.sort((a, b) => a.projectName.localeCompare(b.projectName));

  return {
    workspaceName: path.basename(root),
    scannedAt: new Date().toISOString(),
    projects,
    warnings,
  };
}
