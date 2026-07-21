import { WorkspaceSnapshot } from '../types';

interface ApiErrorBody {
  error?: {
    message?: string;
  };
}

export async function fetchWorkspace(signal?: AbortSignal): Promise<WorkspaceSnapshot> {
  const response = await fetch('/api/workspace', {
    cache: 'no-store',
    signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as ApiErrorBody;
    throw new Error(body.error?.message || `Workspace request failed (${response.status}).`);
  }

  return response.json() as Promise<WorkspaceSnapshot>;
}
