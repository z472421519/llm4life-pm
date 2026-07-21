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

export interface TodoGroup {
  projectId: string;
  projectName: string;
  todos: TodoItem[];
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

const statusPriority = (status: string): number => statusKind(status) === 'progress' ? 0 : 1;

export function buildTodos(projects: ProjectSnapshot[]): TodoItem[] {
  return projects.filter(project => !isProjectInactive(project)).flatMap(project => (
    project.tasks
      .filter(task => !isTaskDone(task.status))
      .map(task => ({ ...task, projectId: project.id, projectName: project.projectName }))
  )).sort((a, b) => (
    dueTime(a.date) - dueTime(b.date)
    || statusPriority(a.status) - statusPriority(b.status)
    || a.projectName.localeCompare(b.projectName)
    || a.name.localeCompare(b.name)
  ));
}

export function groupTodos(todos: TodoItem[]): TodoGroup[] {
  const groups = new Map<string, TodoGroup>();

  for (const todo of todos) {
    const group = groups.get(todo.projectId);
    if (group) {
      group.todos.push(todo);
    } else {
      groups.set(todo.projectId, {
        projectId: todo.projectId,
        projectName: todo.projectName,
        todos: [todo],
      });
    }
  }

  return [...groups.values()];
}
