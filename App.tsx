import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Moon, RefreshCw, Sun, X } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { ProjectDetail } from './components/ProjectDetail';
import { fetchWorkspace } from './services/workspaceApi';
import { WorkspaceSnapshot } from './types';

const App: React.FC = () => {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  const applySnapshot = useCallback((next: WorkspaceSnapshot) => {
    setSnapshot(next);
    setSelectedProjectId(current => (
      current && next.projects.some(project => project.id === current) ? current : null
    ));
    setError(next.warnings.length > 0 ? next.warnings.join(' · ') : null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchWorkspace(controller.signal)
      .then(applySnapshot)
      .catch(fetchError => {
        if (fetchError instanceof Error && fetchError.name !== 'AbortError') {
          setError(fetchError.message);
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [applySnapshot]);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setError(null);
    try {
      applySnapshot(await fetchWorkspace());
    } catch (refreshError) {
      setError(refreshError instanceof Error ? refreshError.message : '刷新项目数据失败。');
    } finally {
      setRefreshing(false);
    }
  };

  const selectedProject = useMemo(
    () => snapshot?.projects.find(project => project.id === selectedProjectId) ?? null,
    [selectedProjectId, snapshot],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [selectedProjectId]);

  const applyTheme = useCallback((theme: 'light' | 'dark') => {
    setDark(theme === 'dark');
  }, []);

  return (
    <div className="app-shell">
      <main className="main-area">
        <nav className="top-nav" aria-label="页面工具">
          <button
            onClick={() => setSelectedProjectId(null)}
            className={`nav-btn${!selectedProject ? ' active' : ''}`}
            title="项目看板"
            aria-label="项目看板"
          >
            <LayoutDashboard size={18} />
          </button>
          <button
            onClick={refresh}
            className="nav-btn"
            title="刷新项目数据"
            aria-label="刷新项目数据"
            disabled={refreshing || loading}
          >
            <RefreshCw size={18} className={refreshing ? 'spin-icon' : undefined} />
          </button>
          <button
            onClick={() => setDark(value => !value)}
            className="nav-btn"
            title={dark ? '切换到浅色模式' : '切换到深色模式'}
            aria-label={dark ? '切换到浅色模式' : '切换到深色模式'}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </nav>

        {loading && (
          <div className="loading-overlay">
            <div className="spinner" />
            <span className="loading-text">正在读取项目</span>
          </div>
        )}

        {error && (
          <div className="error-toast" role="status">
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="关闭提示">
              <X size={16} />
            </button>
          </div>
        )}

        {!loading && !snapshot && (
          <div className="fatal-state">
            <h1>无法读取项目数据</h1>
            <p>{error || '请检查 Mac 上的服务配置，然后重试。'}</p>
            <button className="command-btn" onClick={refresh} disabled={refreshing}>
              <RefreshCw size={18} />
              重试
            </button>
          </div>
        )}

        {snapshot && (selectedProject ? (
          <ProjectDetail
            project={selectedProject}
            onBack={() => setSelectedProjectId(null)}
            theme={dark ? 'dark' : 'light'}
            onThemeChange={applyTheme}
          />
        ) : (
          <Dashboard
            workspaceName={snapshot.workspaceName}
            scannedAt={snapshot.scannedAt}
            projects={snapshot.projects}
            onSelectProject={setSelectedProjectId}
          />
        ))}
      </main>
    </div>
  );
};

export default App;
