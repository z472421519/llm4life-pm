import { describe, expect, it } from 'vitest';
import { getPreferredHtmlFile } from './ProjectDetail';
import { ProjectHtmlFile } from '../types';

const htmlFiles: ProjectHtmlFile[] = [
    {
      id: 'notes',
      name: 'notes.html',
      relativePath: 'notes.html',
      sourceLabel: 'workspace',
      url: '/api/html/notes',
    },
    {
      id: 'dashboard',
      name: 'dashboard.html',
      title: 'Progress Dashboard',
      primary: true,
      relativePath: 'dashboard.html',
      sourceLabel: 'workspace',
      url: '/api/html/dashboard',
    },
  ];

describe('ProjectDetail HTML selection', () => {
  it('selects the manifest primary dashboard and uses its display title', () => {
    const selected = getPreferredHtmlFile(htmlFiles);

    expect(selected?.id).toBe('dashboard');
    expect(selected?.title).toBe('Progress Dashboard');
  });
});
