import { isTaskDone } from './templateParser';
import { ProjectSnapshot, ProjectTask } from '../types';

export type TaskStatusKind = 'done' | 'progress' | 'pending' | 'archived';

export function isProjectInactive(project: Pick<ProjectSnapshot, 'projectStatus'>): boolean {
  const status = (project.projectStatus || '').toLowerCase();
  return ['archived', 'paused', 'cancelled', 'stopped', '归档', '暂停', '停止']
    .some(value => status.includes(value));
}

export interface TodoItem extends ProjectTask {
  projectId: string;
  projectName: string;
}

export function statusKind(status: string): TaskStatusKind {
  if (isTaskDone(status)) return 'done';
  const normalized = status.toLowerCase();
  if (normalized.includes('archived') || normalized.includes('归档')) return 'archived';
  return normalized.includes('progress') || normalized.includes('进行') ? 'progress' : 'pending';
}

export function dueTime(date: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return Number.POSITIVE_INFINITY;
  const timestamp = Date.parse(`${date.trim()}T00:00:00`);
  return Number.isNaN(timestamp) ? Number.POSITIVE_INFINITY : timestamp;
}

export function buildTodos(projects: ProjectSnapshot[]): TodoItem[] {
  return projects.filter(project => !isProjectInactive(project)).flatMap(project => (
    project.tasks
      .filter(task => !isTaskDone(task.status))
      .map(task => ({ ...task, projectId: project.id, projectName: project.projectName }))
  )).sort((a, b) => dueTime(a.date) - dueTime(b.date) || a.projectName.localeCompare(b.projectName));
}
