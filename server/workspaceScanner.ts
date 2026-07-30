import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { FileType, ProjectSnapshot, WorkspaceSnapshot } from '../types.ts';
import { parseProjectTemplate } from '../services/templateParser.ts';
import { ProjectHtmlSource, redactProjectDirectories, scanProjectHtml } from './projectHtml.ts';
import { readStructuredProject } from './structuredProject.ts';

const EXCLUDED_DIRECTORIES = new Set(['.git', 'node_modules', 'dist']);

export interface WorkspaceScanState {
  snapshot: WorkspaceSnapshot;
  htmlSourcesByProject: Map<string, ProjectHtmlSource[]>;
}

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
  return (await scanWorkspaceState(rootPath)).snapshot;
}

export async function scanWorkspaceState(rootPath: string): Promise<WorkspaceScanState> {
  const root = await validateWorkspaceRoot(rootPath);
  const projects: ProjectSnapshot[] = [];
  const warnings: string[] = [];
  const usedProjectIds = new Map<string, string>();
  const htmlSourcesByProject = new Map<string, ProjectHtmlSource[]>();

  const reserveProjectId = (requestedId: string, relativePath: string): string => {
    const existingPath = usedProjectIds.get(requestedId);
    if (existingPath) {
      warnings.push(`Duplicate project ID "${requestedId}" in ${existingPath} and ${relativePath}; using the path for ${relativePath}`);
      return relativePath;
    }
    usedProjectIds.set(requestedId, relativePath);
    return requestedId;
  };

  const visit = async (directory: string): Promise<void> => {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    const manifestEntry = entries.find(entry => entry.isFile() && entry.name === 'project.json');
    let structuredLoaded = false;

    if (manifestEntry) {
      const manifestPath = path.join(directory, manifestEntry.name);
      const relativeManifest = path.relative(root, manifestPath).split(path.sep).join('/');
      try {
        const structured = await readStructuredProject(directory, root);
        const requestedId = structured.snapshot.id;
        const id = reserveProjectId(requestedId, relativeManifest);
        const htmlFiles = structured.snapshot.htmlFiles?.map(file => ({
          ...file,
          url: id === requestedId
            ? file.url
            : file.url.replace(
              `/api/projects/${encodeURIComponent(requestedId)}/`,
              `/api/projects/${encodeURIComponent(id)}/`,
            ),
        }));
        projects.push({
          ...structured.snapshot,
          id,
          fileId: id,
          ...(htmlFiles && { htmlFiles }),
        });
        htmlSourcesByProject.set(id, structured.htmlSources);
        structured.warnings.forEach(warning => warnings.push(`${structured.snapshot.projectName}: ${warning}`));
        structuredLoaded = true;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'unknown structured project error';
        warnings.push(`Could not read structured project ${relativeManifest}: ${message}`);
      }
    }

    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;

      const absolutePath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) continue;

      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRECTORIES.has(entry.name)) await visit(absolutePath);
        continue;
      }

      if (
        structuredLoaded
        || !entry.isFile()
        || entry.name.toLowerCase() !== 'overview.md'
      ) continue;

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
          const id = reserveProjectId(requestedId, relativePath);
          const htmlScan = await scanProjectHtml(id, overviewMarkdown);
          htmlSourcesByProject.set(id, htmlScan.sources);
          htmlScan.warnings.forEach(warning => warnings.push(`${parsed.projectName}: ${warning}`));
          projects.push({
            ...parsed,
            id,
            fileId: id,
            relativePath,
            overviewMarkdown: redactProjectDirectories(overviewMarkdown),
            htmlFiles: htmlScan.files,
            htmlScanConfigured: htmlScan.configured,
            htmlFilesTruncated: htmlScan.truncated,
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
    snapshot: {
      workspaceName: path.basename(root),
      scannedAt: new Date().toISOString(),
      projects,
      warnings,
    },
    htmlSourcesByProject,
  };
}
