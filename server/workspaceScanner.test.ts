import { once } from 'node:events';
import { mkdtemp, mkdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createApiApp } from './app';
import { scanWorkspace, validateWorkspaceRoot } from './workspaceScanner';

const temporaryRoots: string[] = [];

async function makeRoot() {
  const root = await mkdtemp(path.join(tmpdir(), 'project-dashboard-'));
  temporaryRoots.push(root);
  return root;
}

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

describe('workspace scanner', () => {
  it('finds Overview.md files and excludes private directories and symlinks', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Project A');
    await mkdir(projectDir);
    await writeFile(path.join(projectDir, 'Overview.md'), '| 项目 ID | stable-project-a |');
    await mkdir(path.join(root, '.git'));
    await writeFile(path.join(root, '.git', 'Overview.md'), '# Hidden');
    await mkdir(path.join(root, 'node_modules'));
    await writeFile(path.join(root, 'node_modules', 'Overview.md'), '# Dependency');
    await symlink(projectDir, path.join(root, 'linked-project'));

    const snapshot = await scanWorkspace(root);

    expect(snapshot.workspaceName).toBe(path.basename(root));
    expect(snapshot.projects).toHaveLength(1);
    expect(snapshot.projects[0].id).toBe('stable-project-a');
    expect(snapshot.projects[0].relativePath).toBe('Project A/Overview.md');
    expect(JSON.stringify(snapshot)).not.toContain(root);
  });

  it('returns an empty project list for an empty directory', async () => {
    const snapshot = await scanWorkspace(await makeRoot());
    expect(snapshot.projects).toEqual([]);
  });

  it('warns and falls back to the path when project IDs are duplicated', async () => {
    const root = await makeRoot();
    await mkdir(path.join(root, 'One'));
    await mkdir(path.join(root, 'Two'));
    await writeFile(path.join(root, 'One', 'Overview.md'), '| 项目 ID | duplicate-id |');
    await writeFile(path.join(root, 'Two', 'Overview.md'), '| 项目 ID | duplicate-id |');

    const snapshot = await scanWorkspace(root);

    expect(snapshot.projects.map(project => project.id)).toContain('duplicate-id');
    expect(snapshot.projects.some(project => project.id.endsWith('/Overview.md'))).toBe(true);
    expect(snapshot.warnings[0]).toContain('Duplicate project ID');
  });

  it('indexes HTML files from explicitly configured project directories', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Project A');
    const sourceDir = path.join(root, 'source-a');
    await mkdir(projectDir);
    await mkdir(path.join(sourceDir, 'site'), { recursive: true });
    await mkdir(path.join(sourceDir, 'node_modules'), { recursive: true });
    await writeFile(path.join(projectDir, 'Overview.md'), [
      '| 项目 ID | stable-project-a |',
      `| 项目目录 | \`${sourceDir}\` |`,
    ].join('\n'));
    await writeFile(path.join(sourceDir, 'site', 'index.html'), '<h1>Report</h1>');
    await writeFile(path.join(sourceDir, 'node_modules', 'ignored.html'), '<h1>Ignored</h1>');

    const snapshot = await scanWorkspace(root);
    const project = snapshot.projects[0];

    expect(project.htmlScanConfigured).toBe(true);
    expect(project.htmlFiles?.map(file => file.relativePath)).toEqual(['site/index.html']);
    expect(project.htmlFiles?.[0].sourceLabel).toBe('source-a');
    expect(JSON.stringify(snapshot)).not.toContain(sourceDir);
  });

  it('prefers structured project state and registers the primary dashboard', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Structured');
    const sourceDir = path.join(root, 'structured-source');
    await mkdir(projectDir);
    await mkdir(path.join(sourceDir, 'ops'), { recursive: true });
    await writeFile(path.join(sourceDir, 'ops', 'dashboard.html'), '<h1>Structured dashboard</h1>');
    await writeFile(path.join(projectDir, 'Overview.md'), [
      '# Structured',
      `| 项目目录 | \`${sourceDir}\` |`,
      `Dashboard artifact: \`${sourceDir}/ops/dashboard.html\``,
    ].join('\n'));
    await writeFile(path.join(projectDir, 'project.json'), JSON.stringify({
      schemaVersion: '1',
      projectId: 'structured-project',
      projectNumber: 'Human-7',
      name: 'Structured Project',
      category: 'Tests',
      lifecycle: 'active',
      workspace: { path: sourceDir, repoRoot: sourceDir, scopePath: '.' },
      statePath: 'project-state.json',
      overview: { path: 'Overview.md', ownership: 'external' },
      capabilities: {
        dailyReport: { enabled: true },
        dashboards: {
          enabled: true,
          entries: [{
            id: 'progress',
            title: 'Progress',
            primary: true,
            specPath: 'ops/dashboard.json',
            htmlPath: 'ops/dashboard.html',
            mermaidPath: 'ops/dashboard.mmd',
            renderer: { kind: 'project-progress-dashboard-v1', path: '/renderer.py' },
          }],
        },
      },
    }));
    await writeFile(path.join(projectDir, 'project-state.json'), JSON.stringify({
      schemaVersion: '1',
      projectId: 'structured-project',
      revision: 2,
      updatedAt: '2026-07-29',
      summary: {
        type: 'Research',
        owner: 'Owner',
        collaborators: ['A'],
        timeline: '2026',
        goal: 'Finish',
        description: '',
      },
      version: { baseline: 'main@abc1234', checkedAt: '2026-07-29' },
      milestones: [{ id: 'm-0001', name: 'Gate', dueDate: 'TBD', status: 'in-progress', notes: '', evidence: [] }],
      tasks: [{ id: 't-0001', title: 'Task', owner: 'Owner', status: 'done', dueDate: '', updatedAt: '2026-07-29', notes: '', evidence: [] }],
      nextSteps: [{ id: 'n-0001', text: 'Next', status: 'pending' }],
      blockers: [{ id: 'b-0001', text: 'Open dependency', status: 'open' }],
    }));

    const snapshot = await scanWorkspace(root);
    const project = snapshot.projects[0];

    expect(snapshot.projects).toHaveLength(1);
    expect(project.schemaVersion).toBe('1');
    expect(project.id).toBe('structured-project');
    expect(project.projectNumber).toBe('Human-7');
    expect(project.tasks[0].id).toBe('t-0001');
    expect(project.progress).toBe(25);
    expect(project.progressCompleted).toBe(1);
    expect(project.progressTotal).toBe(4);
    expect(project.htmlFiles?.[0].primary).toBe(true);
    expect(project.htmlFiles?.[0].title).toBe('Progress');
    expect(JSON.stringify(snapshot)).not.toContain(sourceDir);
  });

  it('binds capabilities to related workspaces without exposing absolute paths', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Multi Workspace');
    const sourceDir = path.join(root, 'multi-source');
    const paperDir = path.join(root, 'multi-paper');
    const offlineDir = path.join(root, 'offline-artifact');
    await mkdir(projectDir);
    await mkdir(path.join(sourceDir, 'ops'), { recursive: true });
    await mkdir(path.join(paperDir, 'paper'), { recursive: true });
    await mkdir(path.join(paperDir, 'research'), { recursive: true });
    await writeFile(path.join(sourceDir, 'ops', 'primary.html'), '<h1>Primary</h1>');
    await writeFile(path.join(paperDir, 'paper', 'appendix.html'), '<h1>Appendix</h1>');
    await writeFile(path.join(paperDir, 'research', 'state.json'), JSON.stringify({
      phase: { id: 'writing', index: 5, label: 'Writing' },
      questions: [{ id: 'q-0001', text: 'Retained question', status: 'open' }],
      findings: [{ id: 'f-0001', date: '2026-07-30', category: 'evaluation', text: 'Retained result' }],
    }));
    await writeFile(path.join(projectDir, 'Overview.md'), '# Multi Workspace');
    await writeFile(path.join(projectDir, 'project.json'), JSON.stringify({
      schemaVersion: '1',
      projectId: 'multi-workspace',
      name: 'Multi Workspace',
      category: 'Tests',
      lifecycle: 'active',
      workspace: { kind: 'source', path: sourceDir, repoRoot: sourceDir, scopePath: '.' },
      relatedWorkspaces: [
        { id: 'paper', kind: 'paper', path: paperDir, repoRoot: paperDir, scopePath: '.' },
        { id: 'artifact', kind: 'artifact', path: offlineDir, repoRoot: offlineDir, scopePath: '.' },
      ],
      statePath: 'project-state.json',
      overview: { path: 'Overview.md', ownership: 'pmctl' },
      capabilities: {
        dailyReport: { enabled: true },
        research: { enabled: true, engine: 'research-workflow-v1', statePath: 'research/state.json', workspaceId: 'paper' },
        dashboards: {
          enabled: true,
          entries: [
            { id: 'primary', title: 'Primary', primary: true, specPath: 'ops/primary.json', htmlPath: 'ops/primary.html', mermaidPath: 'ops/primary.mmd', renderer: { kind: 'project-progress-dashboard-v1', path: '/renderer.py' } },
            { id: 'appendix', title: 'Appendix', workspaceId: 'paper', specPath: 'paper/appendix.json', htmlPath: 'paper/appendix.html', mermaidPath: 'paper/appendix.mmd', renderer: { kind: 'project-progress-dashboard-v1', path: '/renderer.py' } },
          ],
        },
      },
    }));
    await writeFile(path.join(projectDir, 'project-state.json'), JSON.stringify({
      schemaVersion: '1', projectId: 'multi-workspace', revision: 0, updatedAt: '2026-07-30',
      summary: { type: 'Research', owner: 'Owner', collaborators: [], timeline: '2026', goal: 'Test', description: '' },
      version: { baseline: 'main@abc1234', checkedAt: '2026-07-30' },
      milestones: [], tasks: [], nextSteps: [], blockers: [],
    }));

    const snapshot = await scanWorkspace(root);
    const project = snapshot.projects.find(item => item.id === 'multi-workspace');

    expect(project?.workspaces).toEqual([
      { id: 'primary', kind: 'source', primary: true },
      { id: 'paper', kind: 'paper', primary: false },
      { id: 'artifact', kind: 'artifact', primary: false },
    ]);
    expect(project?.researchPhase).toBe('[5] Writing');
    expect(project?.htmlFiles?.map(file => file.url)).toEqual([
      '/api/projects/multi-workspace/files/0/ops/primary.html',
      '/api/projects/multi-workspace/files/1/paper/appendix.html',
    ]);
    expect(project?.warnings).toContain('Related workspace "artifact" is unavailable.');
    const serialized = JSON.stringify(snapshot);
    expect(serialized).not.toContain(sourceDir);
    expect(serialized).not.toContain(paperDir);
    expect(serialized).not.toContain(offlineDir);
  });

  it('falls back to the legacy Overview when a manifest is invalid', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Legacy Fallback');
    await mkdir(projectDir);
    await writeFile(path.join(projectDir, 'project.json'), '{}');
    await writeFile(path.join(projectDir, 'Overview.md'), [
      '| 项目 ID | fallback-project |',
      '| 项目名称 | Fallback |',
    ].join('\n'));

    const snapshot = await scanWorkspace(root);

    expect(snapshot.projects).toHaveLength(1);
    expect(snapshot.projects[0].id).toBe('fallback-project');
    expect(snapshot.warnings.some(warning => warning.includes('Could not read structured project'))).toBe(true);
  });

  it('rejects a file as the workspace root', async () => {
    const root = await makeRoot();
    const file = path.join(root, 'not-a-directory');
    await writeFile(file, 'content');
    await expect(validateWorkspaceRoot(file)).rejects.toThrow('must point to a directory');
  });
});

describe('workspace API', () => {
  it('is read-only and disables caching', async () => {
    const root = await makeRoot();
    const app = createApiApp(root);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected an ephemeral TCP port.');

    try {
      const getResponse = await fetch(`http://127.0.0.1:${address.port}/api/workspace`);
      const postResponse = await fetch(`http://127.0.0.1:${address.port}/api/workspace`, { method: 'POST' });
      expect(getResponse.status).toBe(200);
      expect(getResponse.headers.get('cache-control')).toBe('no-store');
      expect(postResponse.status).toBe(404);
    } finally {
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  });

  it('serves only web files inside a configured project directory', async () => {
    const root = await makeRoot();
    const projectDir = path.join(root, 'Project A');
    const sourceDir = path.join(root, 'source-a');
    const outsideDir = path.join(root, 'outside');
    await mkdir(projectDir);
    await mkdir(path.join(sourceDir, 'site'), { recursive: true });
    await mkdir(outsideDir);
    await writeFile(path.join(projectDir, 'Overview.md'), [
      '| 项目 ID | stable-project-a |',
      `| 项目目录 | \`${sourceDir}\` |`,
    ].join('\n'));
    await writeFile(path.join(sourceDir, 'site', 'index.html'), '<link rel="stylesheet" href="styles.css"><h1>Report</h1>');
    await writeFile(path.join(sourceDir, 'site', 'styles.css'), 'body { color: green; }');
    await writeFile(path.join(sourceDir, 'site', '.secret.txt'), 'hidden');
    await writeFile(path.join(sourceDir, 'site', 'notes.md'), '# Private notes');
    await writeFile(path.join(outsideDir, 'outside.css'), 'body { color: red; }');
    await symlink(outsideDir, path.join(sourceDir, 'site', 'escape'));

    const app = createApiApp(root);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected an ephemeral TCP port.');

    try {
      const baseUrl = `http://127.0.0.1:${address.port}`;
      const workspaceResponse = await fetch(`${baseUrl}/api/workspace`);
      const workspace = await workspaceResponse.json();
      const htmlUrl = workspace.projects[0].htmlFiles[0].url as string;
      const htmlResponse = await fetch(`${baseUrl}${htmlUrl}`);
      const cssResponse = await fetch(`${baseUrl}${htmlUrl.replace('index.html', 'styles.css')}`);
      const hiddenResponse = await fetch(`${baseUrl}${htmlUrl.replace('index.html', '.secret.txt')}`);
      const nonWebResponse = await fetch(`${baseUrl}${htmlUrl.replace('index.html', 'notes.md')}`);
      const escapedResponse = await fetch(`${baseUrl}${htmlUrl.replace('index.html', 'escape/outside.css')}`);

      expect(htmlResponse.status).toBe(200);
      expect(htmlResponse.headers.get('content-security-policy')).toBe("frame-ancestors 'self'");
      expect(htmlResponse.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
      expect(await htmlResponse.text()).toContain('<h1>Report</h1>');
      expect(cssResponse.status).toBe(200);
      expect(await cssResponse.text()).toContain('color: green');
      expect(hiddenResponse.status).toBe(400);
      expect(nonWebResponse.status).toBe(403);
      expect(escapedResponse.status).toBe(403);
    } finally {
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
  });
});
