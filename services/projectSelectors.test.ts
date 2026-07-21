import { describe, expect, it } from 'vitest';
import { buildTodos, isProjectInactive, statusKind } from './projectSelectors';
import { ProjectSnapshot } from '../types';

const project = (id: string, name: string, tasks: ProjectSnapshot['tasks']): ProjectSnapshot => ({
  id,
  fileId: id,
  fileName: 'Overview.md',
  relativePath: `${id}/Overview.md`,
  overviewMarkdown: '',
  projectName: name,
  owner: '',
  type: '',
  progress: 0,
  milestones: [],
  tasks,
  nextSteps: [],
});

describe('project selectors', () => {
  it('returns only open tasks with dated tasks first', () => {
    const todos = buildTodos([
      project('b', 'Beta', [
        { name: 'No date', owner: '', status: 'Pending', date: '', updatedDate: '' },
        { name: 'Done task', owner: '', status: 'Done', date: '2026-07-01', updatedDate: '' },
      ]),
      project('a', 'Alpha', [
        { name: 'Soon', owner: '', status: 'In Progress', date: '2026-07-22', updatedDate: '' },
      ]),
    ]);

    expect(todos.map(todo => todo.name)).toEqual(['Soon', 'No date']);
  });

  it('normalizes English and Chinese in-progress values', () => {
    expect(statusKind('In Progress')).toBe('progress');
    expect(statusKind('进行中')).toBe('progress');
    expect(statusKind('Pending')).toBe('pending');
    expect(statusKind('Archived')).toBe('archived');
  });

  it('excludes archived projects from todos without marking their work done', () => {
    const archived = {
      ...project('archived', 'Archived', [
        { name: 'Stopped work', owner: '', status: 'Pending', date: '', updatedDate: '' },
      ]),
      projectStatus: 'Archived',
    };

    expect(isProjectInactive(archived)).toBe(true);
    expect(buildTodos([archived])).toEqual([]);
  });
});
