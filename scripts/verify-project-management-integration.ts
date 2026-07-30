import { execFile } from 'node:child_process';
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { scanWorkspace } from '../server/workspaceScanner.ts';


type JsonRecord = Record<string, any>;

const execFileAsync = promisify(execFile);

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath: string): Promise<JsonRecord> {
  return JSON.parse(await readFile(filePath, 'utf8')) as JsonRecord;
}

async function runPmctl(
  pmctl: string,
  temporaryRoot: string,
  args: string[],
): Promise<JsonRecord> {
  try {
    const { stdout } = await execFileAsync('python3', [pmctl, ...args], {
      env: {
        ...process.env,
        PYTHONPYCACHEPREFIX: path.join(temporaryRoot, 'pycache'),
      },
      maxBuffer: 16 * 1024 * 1024,
    });
    return JSON.parse(stdout) as JsonRecord;
  } catch (error) {
    const details = error as Error & { stdout?: string; stderr?: string };
    throw new Error(
      `pmctl ${args.join(' ')} failed: ${details.stderr || details.stdout || details.message}`,
    );
  }
}

function coreRootFromArgs(): string {
  const flag = process.argv.indexOf('--project-management-root');
  const explicit = flag >= 0 ? process.argv[flag + 1] : undefined;
  if (flag >= 0 && !explicit) throw new Error('--project-management-root requires a path');
  return path.resolve(explicit || process.env.PROJECT_MANAGEMENT_ROOT || path.join(process.cwd(), '..', 'ProjectManagement'));
}

async function writeFixture(temporaryRoot: string): Promise<{
  projectsRoot: string;
  projectDirectory: string;
  workspace: string;
  planPath: string;
  updatePath: string;
  renderer: string;
}> {
  const projectsRoot = path.join(temporaryRoot, 'ProjectList');
  const projectDirectory = path.join(projectsRoot, 'Integration', 'Demo');
  const workspace = path.join(temporaryRoot, 'workspace');
  const research = path.join(workspace, 'research');
  const planPath = path.join(temporaryRoot, 'project-init-plan.json');
  const updatePath = path.join(temporaryRoot, 'daily-update.json');
  const renderer = path.join(temporaryRoot, 'renderer.py');
  await mkdir(projectDirectory, { recursive: true });
  await mkdir(path.join(research, 'literature', 'master'), { recursive: true });
  await mkdir(path.join(research, 'literature', 'papers'), { recursive: true });
  await mkdir(path.join(workspace, 'dashboard'), { recursive: true });

  await writeFile(path.join(projectDirectory, 'Overview.md'), `# Integration Demo

### 项目核心信息

| 字段 | 详情 |
| --- | --- |
| 项目名称 | Integration Demo |
| 项目 ID | integration-project |
| 项目目录 | \`${workspace}\` |
| 版本基线 | main@abc1234 |
| 版本核对日期 | 2026-07-29 |
| 项目状态 | Active |
| 项目类型 | Research |
| 项目 PI / 负责人 | Owner |
| 主要协作人 | Reviewer |
| 项目周期 | 2026 |
| 最终目标 | Verify the complete suite |

### 研究目标与背景

Cross-repository integration fixture.

### 里程碑

| 里程碑 | 预估日期 | 状态 | 备注 |
| --- | --- | --- | --- |
| Integration gate | TBD | In Progress | Awaiting the confirmed update |

### 任务详情

| 任务 / 模块 | 负责人 | 状态 | 预估完成日期 | 最近更新日期 | 备注 |
| --- | --- | --- | --- | --- | --- |
| Verify suite | Owner | Pending | TBD | 2026-07-29 | End-to-end fixture |

### 下一步行动

- Apply the verified update.
`, 'utf8');
  await writeFile(path.join(workspace, 'AGENTS.md'), '# Fixture Guide\n\nKeep this external.\n', 'utf8');
  await writeFile(path.join(research, 'context.md'), `# Research Context

## Research Question

Does the complete suite preserve state across its boundaries?

## Scope

Temporary integration fixture.

## Current Phase

[1] Survey

## Target Output

Verified integration result

## Notes

This note must survive migration.
`, 'utf8');
  await writeFile(path.join(research, 'open_questions.md'), `# Open Questions

## Integration

- Is the read-only snapshot consistent?
`, 'utf8');
  await writeFile(path.join(research, 'findings.md'), `# Findings

[2026-07-29] finding: Legacy evidence is available.
`, 'utf8');
  await writeFile(path.join(research, 'decisions.md'), `# Design Decisions

[2026-07-29] Decision: Keep the transaction deterministic.
`, 'utf8');
  await writeFile(path.join(research, 'literature', 'papers', 'fixture.pdf'), 'fixture', 'utf8');
  await writeFile(path.join(research, 'literature', 'master', 'registry.md'), `# Paper Registry

| Slug | Title | Venue | Year | Citations | Primary Theme | Secondary Themes | Tier | Discovery | Canonical | Source URL | PDF Path | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| integration-paper | Integration Paper | Test | 2026 | 0 | integration | state, frontend | core | local | yes | https://example.test/paper | papers/fixture.pdf | fixture |
`, 'utf8');
  await writeFile(path.join(workspace, 'dashboard', 'spec.json'), JSON.stringify({
    status: { gate: 'blocked' },
  }, null, 2) + '\n', 'utf8');
  await writeFile(renderer, `import argparse
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--input', required=True)
parser.add_argument('--output', required=True)
parser.add_argument('--mermaid-output', required=True)
args = parser.parse_args()
data = json.loads(Path(args.input).read_text(encoding='utf-8'))
gate = data['status']['gate']
Path(args.output).write_text(f'<html><body><h1>{gate}</h1></body></html>\\n', encoding='utf-8')
Path(args.mermaid_output).write_text(f'flowchart LR\\n  gate[{gate}]\\n', encoding='utf-8')
`, 'utf8');

  return { projectsRoot, projectDirectory, workspace, planPath, updatePath, renderer };
}

async function verifyIntegration(coreRoot: string, temporaryRoot: string): Promise<JsonRecord> {
  const pmctl = path.join(coreRoot, 'tools', 'pmctl', 'pmctl.py');
  const snapshotSchema = path.join(coreRoot, 'schemas', 'project-snapshot.schema.json');
  assert(await exists(pmctl), `pmctl not found under ${coreRoot}`);
  assert(await exists(snapshotSchema), `snapshot schema not found under ${coreRoot}`);
  const fixture = await writeFixture(temporaryRoot);
  const overview = path.join(fixture.projectDirectory, 'Overview.md');

  await runPmctl(pmctl, temporaryRoot, [
    'project', 'inspect',
    '--projects-root', fixture.projectsRoot,
    '--workspace', fixture.workspace,
    '--overview', overview,
    '--overview-decision', 'adopt',
    '--enable-research',
    '--dashboard-id', 'integration-progress',
    '--dashboard-title', 'Integration Progress',
    '--dashboard-spec', 'dashboard/spec.json',
    '--dashboard-html', 'dashboard/index.html',
    '--dashboard-mermaid', 'dashboard/index.mmd',
    '--dashboard-renderer', fixture.renderer,
    '--date', '2026-07-29',
    '--output', fixture.planPath,
  ]);
  await runPmctl(pmctl, temporaryRoot, [
    'validate', '--kind', 'project-init-plan', '--input', fixture.planPath,
  ]);
  const migrationPreview = await runPmctl(pmctl, temporaryRoot, [
    'project', 'migrate', '--plan', fixture.planPath,
    '--research-fallback-date', '2026-07-29', '--dry-run',
  ]);
  assert(migrationPreview.applied === false && migrationPreview.changes.length >= 7, 'migration preview is incomplete');
  assert(!await exists(path.join(fixture.projectDirectory, 'project.json')), 'migration preview wrote the manifest');

  const migration = await runPmctl(pmctl, temporaryRoot, [
    'project', 'migrate', '--plan', fixture.planPath,
    '--research-fallback-date', '2026-07-29', '--apply',
  ]);
  assert(migration.applied === true, 'migration was not applied');
  assert((migration.adapters.research as JsonRecord).literatureImported === 1, 'literature registry was not migrated');
  assert(await readFile(path.join(fixture.workspace, 'AGENTS.md'), 'utf8') === '# Fixture Guide\n\nKeep this external.\n', 'external AGENTS.md changed');

  const initialDoctor = await runPmctl(pmctl, temporaryRoot, [
    'project', 'doctor', '--project-dir', fixture.projectDirectory,
  ]);
  assert(initialDoctor.ok === true, `doctor failed after migration: ${JSON.stringify(initialDoctor)}`);
  const initialReconcile = await runPmctl(pmctl, temporaryRoot, [
    'project', 'reconcile', '--project-dir', fixture.projectDirectory, '--dry-run',
  ]);
  assert(initialReconcile.changes.length === 0, 'migration is not idempotent under reconcile');

  const initialWorkspace = await scanWorkspace(fixture.projectsRoot);
  assert(initialWorkspace.projects.length === 1, 'frontend did not discover the structured project');
  const initialProject = initialWorkspace.projects[0];
  const initialSnapshotPath = path.join(temporaryRoot, 'initial-project-snapshot.json');
  await writeFile(initialSnapshotPath, JSON.stringify(initialProject, null, 2) + '\n', 'utf8');
  await runPmctl(pmctl, temporaryRoot, [
    'validate', '--kind', 'project-snapshot', '--input', initialSnapshotPath,
  ]);
  assert(initialProject.schemaVersion === '1', 'frontend did not emit a versioned snapshot');
  assert(initialProject.htmlFiles?.[0]?.primary === true, 'frontend did not select the primary dashboard');
  assert(!initialProject.overviewMarkdown.includes(fixture.workspace), 'frontend exposed the absolute workspace path');

  const update = {
    schemaVersion: '1',
    projectId: 'integration-project',
    date: '2026-07-30',
    source: { kind: 'manual-structured', summary: 'Verified the complete integration fixture.' },
    operations: [
      {
        operation: 'transition',
        targetKind: 'task',
        targetId: 't-0001',
        values: { status: 'done' },
        evidence: [{ kind: 'test', status: 'reported', reference: 'integration script task transition' }],
      },
      {
        operation: 'transition',
        targetKind: 'milestone',
        targetId: 'm-0001',
        values: { status: 'done' },
        evidence: [{ kind: 'test', status: 'observed', reference: 'integration gate observed complete' }],
      },
      {
        operation: 'transition',
        targetKind: 'next-step',
        targetId: 'n-0001',
        values: { status: 'done' },
        evidence: [{ kind: 'test', status: 'reported', reference: 'integration action completed' }],
      },
    ],
    research: {
      resolveQuestionIds: [],
      openQuestions: [],
      findings: [{
        category: 'finding',
        text: 'Integration finding is visible across the runtime boundary.',
        evidence: [{ kind: 'artifact', status: 'observed', reference: 'temporary integration fixture' }],
      }],
      decisions: [],
    },
    domainUpdates: [{
      capabilityId: 'integration-progress',
      adapter: 'dashboard-spec-merge-v1',
      action: 'merge',
      values: { status: { gate: 'done' } },
      evidence: [{ kind: 'test', status: 'verified', reference: 'dashboard renderer integration check' }],
    }],
    unknowns: [],
    confirmationRequired: true,
  };
  await writeFile(fixture.updatePath, JSON.stringify(update, null, 2) + '\n', 'utf8');
  await runPmctl(pmctl, temporaryRoot, [
    'validate', '--kind', 'daily-update', '--input', fixture.updatePath,
  ]);
  const reportPreview = await runPmctl(pmctl, temporaryRoot, [
    'report', '--project-dir', fixture.projectDirectory,
    '--input', fixture.updatePath, '--dry-run',
  ]);
  assert(reportPreview.ready === true && reportPreview.applied === false, 'daily report preview is not ready');
  assert((await readJson(path.join(fixture.projectDirectory, 'project-state.json'))).revision === 0, 'daily report preview changed central state');
  assert((await readJson(path.join(fixture.workspace, 'dashboard', 'spec.json'))).status.gate === 'blocked', 'daily report preview changed domain state');

  const report = await runPmctl(pmctl, temporaryRoot, [
    'report', '--project-dir', fixture.projectDirectory,
    '--input', fixture.updatePath, '--apply',
  ]);
  assert(report.applied === true, 'daily report was not applied');
  const repeatedReport = await runPmctl(pmctl, temporaryRoot, [
    'report', '--project-dir', fixture.projectDirectory,
    '--input', fixture.updatePath, '--apply',
  ]);
  assert(repeatedReport.idempotent === true && repeatedReport.changes.length === 0, 'daily report reapplication is not idempotent');

  const logs = await readdir(path.join(fixture.projectDirectory, 'updates'));
  assert(logs.length === 1, 'daily report did not create exactly one immutable log');
  await runPmctl(pmctl, temporaryRoot, [
    'validate', '--kind', 'update-log',
    '--input', path.join(fixture.projectDirectory, 'updates', logs[0]),
  ]);
  const finalDoctor = await runPmctl(pmctl, temporaryRoot, [
    'project', 'doctor', '--project-dir', fixture.projectDirectory,
  ]);
  assert(finalDoctor.ok === true, `doctor failed after daily report: ${JSON.stringify(finalDoctor)}`);
  const finalReconcile = await runPmctl(pmctl, temporaryRoot, [
    'project', 'reconcile', '--project-dir', fixture.projectDirectory, '--dry-run',
  ]);
  assert(finalReconcile.changes.length === 0, 'final managed views are stale');

  const finalWorkspace = await scanWorkspace(fixture.projectsRoot);
  const project = finalWorkspace.projects[0];
  const finalSnapshotPath = path.join(temporaryRoot, 'final-project-snapshot.json');
  await writeFile(finalSnapshotPath, JSON.stringify(project, null, 2) + '\n', 'utf8');
  await runPmctl(pmctl, temporaryRoot, [
    'validate', '--kind', 'project-snapshot', '--input', finalSnapshotPath,
  ]);
  assert(project.progress === 100, 'frontend did not consume the completed managed work');
  assert(project.progressCompleted === 3 && project.progressTotal === 3, 'frontend progress counts are inconsistent');
  assert(project.keyFindings?.some(item => item.includes('Integration finding')), 'frontend did not consume research state');
  assert(project.htmlFiles?.[0]?.primary === true, 'frontend lost the primary dashboard marker');
  assert((await readJson(path.join(fixture.workspace, 'dashboard', 'spec.json'))).status.gate === 'done', 'domain state was not updated');
  assert((await readFile(path.join(fixture.workspace, 'dashboard', 'index.html'), 'utf8')).includes('<h1>done</h1>'), 'dashboard output was not rebuilt');
  assert((await readFile(overview, 'utf8')).includes('Integration finding'), 'managed Overview was not rebuilt from research state');
  const researchState = await readJson(path.join(fixture.workspace, 'research', 'state.json'));
  assert(researchState.literature.corpusCount === 1, 'research literature registry count is inconsistent');
  assert(researchState.findings.length === 2, 'research finding update was not retained');

  return {
    ok: true,
    projectId: project.id,
    revision: (await readJson(path.join(fixture.projectDirectory, 'project-state.json'))).revision,
    progress: project.progress,
    researchFindings: researchState.findings.length,
    literatureCorpus: researchState.literature.corpusCount,
    dashboards: project.htmlFiles?.length || 0,
    updateLogs: logs.length,
    verifiedContracts: ['project-init-plan', 'daily-update', 'update-log', 'project-snapshot'],
  };
}

const coreRoot = coreRootFromArgs();
const temporaryRoot = await mkdtemp(path.join(tmpdir(), 'pm-suite-e2e-'));
let result: JsonRecord;
try {
  result = await verifyIntegration(coreRoot, temporaryRoot);
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
console.log(JSON.stringify(result, null, 2));
