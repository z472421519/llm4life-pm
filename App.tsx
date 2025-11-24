
import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { FileViewer } from './components/FileViewer';
import { Dashboard } from './components/Dashboard';
import { fileSystemData as mockData } from './services/mockData';
import { openDirectory } from './services/fileSystemService';
import { FileNode, FileType } from './types';
import { LayoutDashboard } from 'lucide-react';

const App: React.FC = () => {
  const [rootNode, setRootNode] = useState<FileNode>(mockData);
  const [selectedFile, setSelectedFile] = useState<FileNode | null>(null);
  const [viewMode, setViewMode] = useState<'dashboard' | 'file'>('dashboard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (node: FileNode) => {
    // If it's a file (markdown or image), select it and switch view
    if (node.type === FileType.MARKDOWN || node.type === FileType.IMAGE) {
        setSelectedFile(node);
        setViewMode('file');
    } else if (node.type === FileType.FOLDER && node.id === rootNode.id) {
        // Selecting root takes you to dashboard
        setSelectedFile(null);
        setViewMode('dashboard');
    }
  };

  const handleDashboardClick = () => {
      setSelectedFile(null);
      setViewMode('dashboard');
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
          console.error("Failed to open directory", e);
          if (e.name !== 'AbortError') {
            setError("Could not open directory. Please try again or check permissions.");
          }
      } finally {
          setLoading(false);
      }
  }

  return (
    <div className="flex h-screen bg-slate-950 text-slate-200 font-sans selection:bg-blue-500/30">
      
      {/* Navigation Sidebar */}
      <Sidebar 
        root={rootNode} 
        onSelect={handleFileSelect} 
        selectedId={selectedFile?.id || null} 
        onOpenDirectory={handleOpenDirectory}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        
        {/* Top Bar Overlay for Dashboard Shortcut if deep in files */}
        <div className="absolute top-4 right-6 z-50">
            <button 
                onClick={handleDashboardClick}
                className={`p-2 rounded-full shadow-lg transition-all duration-200 ${viewMode === 'dashboard' ? 'bg-blue-600 text-white shadow-blue-900/20' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
                title="Dashboard"
            >
                <LayoutDashboard size={20} />
            </button>
        </div>

        {loading && (
            <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur flex flex-col items-center justify-center">
                <div className="animate-spin w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full mb-4"></div>
                <p className="text-blue-400 font-medium">Scanning project files...</p>
            </div>
        )}
        
        {error && (
             <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 bg-red-900/90 text-white px-6 py-3 rounded-lg shadow-xl border border-red-700 flex items-center gap-3">
                <span>{error}</span>
                <button onClick={() => setError(null)} className="text-white/70 hover:text-white">✕</button>
             </div>
        )}

        {/* View Switcher */}
        {viewMode === 'dashboard' ? (
             <Dashboard root={rootNode} />
        ) : (
             selectedFile && <FileViewer node={selectedFile} />
        )}

        {/* Empty State Fallback */}
        {!selectedFile && viewMode === 'file' && (
             <div className="flex items-center justify-center h-full text-slate-600">
                 <div className="text-center">
                    <p>Select a file from the sidebar</p>
                 </div>
             </div>
        )}
      </div>
    </div>
  );
};

export default App;
