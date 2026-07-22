import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Dashboard } from './Dashboard';
import { ProjectSnapshot } from '../types';

const speedProject: ProjectSnapshot = {
  id: 'speed',
  fileId: 'speed',
  fileName: 'Overview.md',
  relativePath: 'BinaryDefense/SPEED/Overview.md',
  overviewMarkdown: '',
  projectName: 'SPEED',
  owner: 'Ted',
  type: 'Research',
  progress: 0,
  milestones: [],
  tasks: [
    { name: 'First priority', owner: 'Ted', status: 'In Progress', date: '', updatedDate: '' },
    { name: 'Second priority', owner: 'Ted', status: 'Pending', date: '', updatedDate: '' },
    { name: 'Third priority', owner: 'Ted', status: 'Pending', date: '', updatedDate: '' },
  ],
  nextSteps: [],
};

describe('Dashboard todo preview', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows one task per project before expansion', () => {
    const html = renderToStaticMarkup(
      <Dashboard
        workspaceName="Projects"
        scannedAt="2026-07-22T00:00:00Z"
        projects={[speedProject]}
        onSelectProject={() => undefined}
      />,
    );

    expect(html.match(/class="todo-row"/g)).toHaveLength(1);
    expect(html).toContain('<span>1 / 3</span>');
    expect(html).toContain('First priority');
    expect(html).not.toContain('Second priority');
  });
});
