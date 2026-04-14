
import React, { useState, useEffect } from 'react';
import { FileViewer } from './components/FileViewer';
import { Dashboard } from './components/Dashboard';
import { fileSystemData as mockData } from './services/mockData';
import { openDirectory, restoreLastDirectory } from './services/fileSystemService';
import { FileNode, FileType } from './types';
import { LayoutDashboard, FolderOpen, Sun, Moon, X } from 'lucide-react';

const findNode = (node: FileNode, id: string): FileNode | null => {
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
};

const App: React.FC = () => {
  const [rootNode, setRootNode] = useState<FileNode>(mockData);
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null);
  const [viewMode, setViewMode] = useState<'dashboard' | 'file'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dark, setDark] = useState(() => localStorage.getItem('theme') === 'dark');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  // Auto-restore last opened directory on startup
  useEffect(() => {
    setLoading(true);
    restoreLastDirectory()
      .then(node => { if (node) setRootNode(node); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const goToDashboard = () => { setSelectedFile(null); setViewMode('dashboard'); };

  const handleFileSelect = (node: FileNode) => {
    if (node.type === FileType.MARKDOWN || node.type === FileType.IMAGE) {
      setSelectedFile(node);
      setViewMode('file');
    } else if (node.type === FileType.FOLDER && node.id === rootNode.id) {
      goToDashboard();
    }
  };

  const handleSelectProject = (fileId: string) => {
    const node = findNode(rootNode, fileId);
    if (node) { setSelectedFile(node); setViewMode('file'); }
  };

  const handleOpenDirectory = async () => {
    setLoading(true);
    setError(null);
    try {
      const newRoot = await openDirectory();
      setRootNode(newRoot);
      setSelectedFile(null);
      setViewMode('dashboard');
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        setError('Could not open directory. Check permissions and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="main-area">
        <div className="top-nav">
          <button
            onClick={goToDashboard}
            className={`nav-btn${viewMode === 'dashboard' ? ' active' : ''}`}
            title="Dashboard"
          >
            <LayoutDashboard size={15} />
          </button>
          <button
            onClick={handleOpenDirectory}
            className="nav-btn"
            title="Open Directory"
          >
            <FolderOpen size={15} />
          </button>
          <button
            onClick={() => setDark(d => !d)}
            className="nav-btn"
            title={dark ? 'Light mode' : 'Dark mode'}
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>

        {loading && (
          <div className="loading-overlay">
            <div className="spinner" />
            <span className="loading-text">Scanning project files</span>
          </div>
        )}

        {error && (
          <div className="error-toast">
            <span>{error}</span>
            <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
              <X size={14} />
            </button>
          </div>
        )}

        {viewMode === 'dashboard' ? (
          <Dashboard root={rootNode} onSelectProject={handleSelectProject} />
        ) : (
          selectedFile
            ? <FileViewer node={selectedFile} onBack={goToDashboard} />
            : (
              <div className="empty-state">
                <span className="empty-state-label">No file selected</span>
              </div>
            )
        )}
      </div>
    </div>
  );
};


export default App;
