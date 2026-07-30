import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  OpenQuestion,
  ProjectMilestone,
  ProjectSnapshot,
  ProjectTask,
  ProjectWorkspaceSummary,
} from '../types.ts';
import {
  ProjectHtmlSource,
  redactProjectDirectories,
  scanManifestDashboards,
} from './projectHtml.ts';


type JsonRecord = Record<string, unknown>;

interface StructuredProjectResult {
  snapshot: ProjectSnapshot;
  htmlSources: ProjectHtmlSource[];
  warnings: string[];
}

const isRecord = (value: unknown): value is JsonRecord => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const requiredRecord = (value: unknown, label: string): JsonRecord => {
  if (!isRecord(value)) throw new Error(`${label} must be an object.`);
  return value;
};

const requiredString = (value: unknown, label: string): string => {
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${label} must be a non-empty string.`);
  return value;
};

const optionalString = (value: unknown): string => typeof value === 'string' ? value : '';

const requiredArray = (value: unknown, label: string): unknown[] => {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value;
};

interface WorkspaceConfig extends ProjectWorkspaceSummary {
  configuredPath: string;
}

const parseWorkspaces = (manifest: JsonRecord): WorkspaceConfig[] => {
  const primary = requiredRecord(manifest.workspace, 'project.workspace');
  const configs: WorkspaceConfig[] = [{
    id: 'primary',
    kind: (optionalString(primary.kind) || 'source') as ProjectWorkspaceSummary['kind'],
    primary: true,
    configuredPath: requiredString(primary.path, 'project.workspace.path'),
  }];
  const related = manifest.relatedWorkspaces === undefined
    ? []
    : requiredArray(manifest.relatedWorkspaces, 'project.relatedWorkspaces');
  related.forEach((raw, index) => {
    const workspace = requiredRecord(raw, `project.relatedWorkspaces[${index}]`);
    configs.push({
      id: requiredString(workspace.id, `project.relatedWorkspaces[${index}].id`),
      kind: requiredString(workspace.kind, `project.relatedWorkspaces[${index}].kind`) as ProjectWorkspaceSummary['kind'],
      primary: false,
      configuredPath: requiredString(workspace.path, `project.relatedWorkspaces[${index}].path`),
    });
  });
  const ids = new Set<string>();
  for (const config of configs) {
    if (ids.has(config.id)) throw new Error(`Duplicate project workspace ID "${config.id}".`);
    ids.add(config.id);
    if (!path.isAbsolute(config.configuredPath)) throw new Error(`Workspace "${config.id}" path must be absolute.`);
    if (!['source', 'paper', 'artifact', 'collection', 'management'].includes(config.kind)) {
      throw new Error(`Workspace "${config.id}" has an unsupported kind.`);
    }
  }
  return configs;
};

const capabilityWorkspaceIds = (capabilities: JsonRecord): Set<string> => {
  const ids = new Set<string>(['primary']);
  for (const capabilityName of ['research', 'contributorGuide']) {
    const capability = capabilities[capabilityName];
    if (isRecord(capability) && capability.enabled === true) {
      ids.add(optionalString(capability.workspaceId) || 'primary');
    }
  }
  const dashboards = capabilities.dashboards;
  if (isRecord(dashboards) && dashboards.enabled === true) {
    requiredArray(dashboards.entries, 'project.capabilities.dashboards.entries').forEach((raw, index) => {
      const entry = requiredRecord(raw, `project.capabilities.dashboards.entries[${index}]`);
      ids.add(optionalString(entry.workspaceId) || 'primary');
    });
  }
  return ids;
};

const resolveContained = (root: string, relativePath: string, label: string): string => {
  if (path.isAbsolute(relativePath)) throw new Error(`${label} must be relative.`);
  const target = path.resolve(root, relativePath);
  const rootPrefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  if (target !== root && !target.startsWith(rootPrefix)) throw new Error(`${label} escapes its root.`);
  return target;
};

const readJsonObject = async (filePath: string, label: string): Promise<JsonRecord> => {
  const value = JSON.parse(await readFile(filePath, 'utf8')) as unknown;
  return requiredRecord(value, label);
};

const displayStatus = (value: unknown): string => {
  const status = optionalString(value);
  return {
    pending: 'Pending',
    'in-progress': 'In Progress',
    blocked: 'Blocked',
    done: 'Done',
    cancelled: 'Cancelled',
    superseded: 'Superseded',
    archived: 'Archived',
  }[status] || status || 'Pending';
};

const displayLifecycle = (value: string): string => ({
  active: 'Active',
  paused: 'Paused',
  archived: 'Archived',
}[value] || value);

const parseMilestones = (value: unknown): ProjectMilestone[] => requiredArray(value, 'project-state.milestones')
  .map((raw, index) => {
    const item = requiredRecord(raw, `project-state.milestones[${index}]`);
    return {
      id: requiredString(item.id, `project-state.milestones[${index}].id`),
      name: requiredString(item.name, `project-state.milestones[${index}].name`),
      date: optionalString(item.dueDate) || 'TBD',
      status: displayStatus(item.status),
    };
  });

const parseTasks = (value: unknown): ProjectTask[] => requiredArray(value, 'project-state.tasks')
  .map((raw, index) => {
    const item = requiredRecord(raw, `project-state.tasks[${index}]`);
    return {
      id: requiredString(item.id, `project-state.tasks[${index}].id`),
      name: requiredString(item.title, `project-state.tasks[${index}].title`),
      owner: optionalString(item.owner),
      status: displayStatus(item.status),
      date: optionalString(item.dueDate),
      updatedDate: optionalString(item.updatedAt),
    };
  });

const countProgressItems = (
  value: unknown,
  label: string,
  completedStatus: string,
  excludedStatuses: Set<string>,
): { completed: number; total: number } => {
  const statuses = requiredArray(value, label).map((raw, index) => {
    const item = requiredRecord(raw, `${label}[${index}]`);
    return requiredString(item.status, `${label}[${index}].status`);
  }).filter(status => !excludedStatuses.has(status));
  return {
    completed: statuses.filter(status => status === completedStatus).length,
    total: statuses.length,
  };
};

const parseResearch = async (
  workspaceRoot: string | undefined,
  capabilities: JsonRecord,
  warnings: string[],
): Promise<Pick<ProjectSnapshot, 'researchPhase' | 'openQuestions' | 'keyFindings'>> => {
  const rawCapability = capabilities.research;
  if (!isRecord(rawCapability) || rawCapability.enabled !== true) return {};
  if (!workspaceRoot) return {};

  try {
    const statePath = requiredString(rawCapability.statePath, 'research.statePath');
    const researchPath = resolveContained(workspaceRoot, statePath, 'research.statePath');
    const research = await readJsonObject(researchPath, 'research state');
    const phase = requiredRecord(research.phase, 'research.phase');
    const questions = requiredArray(research.questions, 'research.questions');
    const findings = requiredArray(research.findings, 'research.findings');
    const openQuestions: OpenQuestion[] = questions.map((raw, index) => {
      const question = requiredRecord(raw, `research.questions[${index}]`);
      return {
        text: requiredString(question.text, `research.questions[${index}].text`),
        resolved: question.status === 'resolved',
      };
    });
    return {
      researchPhase: `[${optionalString(String(phase.index ?? ''))}] ${optionalString(phase.label) || optionalString(phase.id)}`,
      openQuestions,
      keyFindings: findings.map((raw, index) => {
        const finding = requiredRecord(raw, `research.findings[${index}]`);
        return `[${optionalString(finding.date)}] ${optionalString(finding.category)}: ${requiredString(finding.text, `research.findings[${index}].text`)}`;
      }),
    };
  } catch {
    warnings.push('Research state is enabled but could not be read.');
    return {};
  }
};

export async function readStructuredProject(
  projectDirectory: string,
  workspaceRoot: string,
): Promise<StructuredProjectResult> {
  const manifestPath = path.join(projectDirectory, 'project.json');
  const manifest = await readJsonObject(manifestPath, 'project manifest');
  if (manifest.schemaVersion !== '1') throw new Error('Unsupported project manifest schema version.');

  const projectId = requiredString(manifest.projectId, 'project.projectId');
  const projectName = requiredString(manifest.name, 'project.name');
  const lifecycle = requiredString(manifest.lifecycle, 'project.lifecycle');
  const capabilities = requiredRecord(manifest.capabilities, 'project.capabilities');
  const warnings: string[] = [];
  const workspaceConfigs = parseWorkspaces(manifest);
  const referencedWorkspaceIds = capabilityWorkspaceIds(capabilities);
  const configuredIds = new Set(workspaceConfigs.map(workspace => workspace.id));
  referencedWorkspaceIds.forEach(id => {
    if (!configuredIds.has(id)) throw new Error(`Capability references unknown workspace "${id}".`);
  });
  const workspacePaths = new Map<string, string>();
  for (const workspace of workspaceConfigs) {
    try {
      const resolved = await realpath(workspace.configuredPath);
      if (!(await stat(resolved)).isDirectory()) throw new Error('not a directory');
      workspacePaths.set(workspace.id, resolved);
    } catch {
      warnings.push(
        workspace.id === 'primary'
          ? 'Primary workspace is unavailable.'
          : referencedWorkspaceIds.has(workspace.id)
            ? `Workspace "${workspace.id}" required by an enabled capability is unavailable.`
            : `Related workspace "${workspace.id}" is unavailable.`,
      );
    }
  }

  const statePath = resolveContained(
    projectDirectory,
    requiredString(manifest.statePath, 'project.statePath'),
    'project.statePath',
  );
  const state = await readJsonObject(statePath, 'project state');
  if (state.schemaVersion !== '1' || state.projectId !== projectId) {
    throw new Error('Project manifest and state do not agree.');
  }

  const summary = requiredRecord(state.summary, 'project-state.summary');
  const version = requiredRecord(state.version, 'project-state.version');
  const rawMilestones = requiredArray(state.milestones, 'project-state.milestones');
  const rawTasks = requiredArray(state.tasks, 'project-state.tasks');
  const rawNextSteps = requiredArray(state.nextSteps, 'project-state.nextSteps');
  const rawBlockers = requiredArray(state.blockers, 'project-state.blockers');
  const milestones = parseMilestones(rawMilestones);
  const tasks = parseTasks(rawTasks);
  const nextSteps = rawNextSteps
    .map((raw, index) => requiredRecord(raw, `project-state.nextSteps[${index}]`))
    .filter(item => item.status === 'pending')
    .map((item, index) => requiredString(item.text, `project-state.nextSteps[${index}].text`));
  const inactiveStatuses = new Set(['cancelled', 'superseded', 'archived']);
  const progressGroups = [
    countProgressItems(rawTasks, 'project-state.tasks', 'done', inactiveStatuses),
    countProgressItems(rawMilestones, 'project-state.milestones', 'done', inactiveStatuses),
    countProgressItems(rawNextSteps, 'project-state.nextSteps', 'done', inactiveStatuses),
    countProgressItems(rawBlockers, 'project-state.blockers', 'resolved', new Set()),
  ];
  const progressCompleted = progressGroups.reduce((total, group) => total + group.completed, 0);
  const progressTotal = progressGroups.reduce((total, group) => total + group.total, 0);
  const progress = progressTotal === 0 ? 0 : Math.round((progressCompleted / progressTotal) * 100);

  const rawResearchCapability = capabilities.research;
  const researchWorkspaceId = isRecord(rawResearchCapability)
    ? optionalString(rawResearchCapability.workspaceId) || 'primary'
    : 'primary';
  const research = await parseResearch(workspacePaths.get(researchWorkspaceId), capabilities, warnings);

  const overview = requiredRecord(manifest.overview, 'project.overview');
  const overviewPath = resolveContained(
    projectDirectory,
    requiredString(overview.path, 'project.overview.path'),
    'project.overview.path',
  );
  let overviewMarkdown = '';
  try {
    overviewMarkdown = redactProjectDirectories(await readFile(overviewPath, 'utf8'));
  } catch {
    warnings.push('Overview view is unavailable.');
  }

  const dashboardCapability = capabilities.dashboards;
  let htmlFiles = [];
  let htmlSources: ProjectHtmlSource[] = [];
  let htmlScanConfigured = false;
  let htmlFilesTruncated = false;
  if (isRecord(dashboardCapability) && dashboardCapability.enabled === true) {
    const entries = requiredArray(dashboardCapability.entries, 'project.capabilities.dashboards.entries')
      .map((raw, index) => {
        const entry = requiredRecord(raw, `project.capabilities.dashboards.entries[${index}]`);
        return {
          id: requiredString(entry.id, `dashboard[${index}].id`),
          title: requiredString(entry.title, `dashboard[${index}].title`),
          primary: entry.primary === true,
          workspaceId: optionalString(entry.workspaceId) || 'primary',
          htmlPath: requiredString(entry.htmlPath, `dashboard[${index}].htmlPath`),
        };
      });
    const grouped = new Map<string, typeof entries>();
    entries.forEach(entry => grouped.set(entry.workspaceId, [...(grouped.get(entry.workspaceId) || []), entry]));
    htmlScanConfigured = true;
    for (const [workspaceId, workspaceEntries] of grouped) {
      const workspacePath = workspacePaths.get(workspaceId);
      if (!workspacePath) continue;
      const dashboardScan = await scanManifestDashboards(
        projectId,
        workspacePath,
        workspaceEntries,
        htmlSources.length,
      );
      htmlFiles.push(...dashboardScan.files);
      htmlSources.push(...dashboardScan.sources);
      htmlFilesTruncated ||= dashboardScan.truncated;
      warnings.push(...dashboardScan.warnings.map(warning => `Workspace "${workspaceId}": ${warning}`));
    }
    htmlFiles.sort((left, right) => Number(Boolean(right.primary)) - Number(Boolean(left.primary)));
  }

  const archive = isRecord(manifest.archive) ? manifest.archive : {};
  const collaborators = Array.isArray(summary.collaborators)
    ? summary.collaborators.filter(value => typeof value === 'string').join(', ')
    : '';
  const relativeOverview = path.relative(
    workspaceRoot,
    overviewMarkdown ? overviewPath : manifestPath,
  ).split(path.sep).join('/');

  return {
    snapshot: {
      schemaVersion: '1',
      id: projectId,
      fileId: projectId,
      fileName: path.basename(overviewPath),
      relativePath: relativeOverview,
      overviewMarkdown,
      projectCode: projectId,
      ...(typeof manifest.projectNumber === 'string' && { projectNumber: manifest.projectNumber }),
      projectName,
      projectStatus: displayLifecycle(lifecycle),
      ...(typeof archive.date === 'string' && archive.date && { archiveDate: archive.date }),
      ...(typeof archive.reason === 'string' && archive.reason && { archiveReason: archive.reason }),
      owner: optionalString(summary.owner),
      type: optionalString(summary.type),
      progress,
      progressCompleted,
      progressTotal,
      milestones,
      tasks,
      nextSteps,
      timeline: optionalString(summary.timeline),
      goal: optionalString(summary.goal),
      collaborators,
      versionBaseline: optionalString(version.baseline),
      versionCheckedAt: optionalString(version.checkedAt),
      ...research,
      workspaces: workspaceConfigs.map(({ id, kind, primary }) => ({ id, kind, primary })),
      htmlFiles,
      htmlScanConfigured,
      htmlFilesTruncated,
      warnings,
    },
    htmlSources,
    warnings,
  };
}
