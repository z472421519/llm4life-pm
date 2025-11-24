
import React, { useState } from 'react';
import { FileNode, FileType } from '../types';
import { ChevronRight, ChevronDown, FileText, Image as ImageIcon, Folder, FolderOpen } from 'lucide-react';

interface SidebarProps {
  node: FileNode;
  onSelect: (node: FileNode) => void;
  selectedId: string | null;
  depth?: number;
}

export const FileTreeNode: React.FC<SidebarProps> = ({ node, onSelect, selectedId, depth = 0 }) => {
  const [isOpen, setIsOpen] = useState(depth < 1); // Auto expand root

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.type === FileType.FOLDER) {
      setIsOpen(!isOpen);
    } else {
      onSelect(node);
    }
  };

  const getIcon = () => {
    switch (node.type) {
      case FileType.FOLDER: return isOpen ? <Folder size={16} className="text-blue-400" /> : <Folder size={16} className="text-slate-400" />;
      case FileType.MARKDOWN: return <FileText size={16} className="text-emerald-400" />;
      case FileType.IMAGE: return <ImageIcon size={16} className="text-purple-400" />;
      default: return <FileText size={16} className="text-slate-400" />;
    }
  };

  // Clean up the name for display (remove hash)
  const displayName = node.name.replace(/ [a-f0-9]{32}\.md$/, '').replace(/\.md$/, '');

  return (
    <div className="select-none">
      <div
        className={`flex items-center gap-2 py-1.5 px-2 hover:bg-slate-800 cursor-pointer rounded transition-colors ${
          selectedId === node.id ? 'bg-slate-800 text-blue-300 border-l-2 border-blue-400' : 'text-slate-400'
        }`}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        onClick={handleToggle}
      >
        <span className="flex-shrink-0">
            {node.type === FileType.FOLDER && (
                <span className="mr-1 inline-block w-4">
                     {isOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                </span>
            )}
            {node.type !== FileType.FOLDER && <span className="mr-1 inline-block w-4" />}
        </span>
        
        {getIcon()}
        <span className="text-sm truncate font-medium">{displayName}</span>
      </div>

      {isOpen && node.children && (
        <div className="border-l border-slate-800/50 ml-3">
          {node.children.map((child) => (
            <FileTreeNode
              key={child.id}
              node={child}
              onSelect={onSelect}
              selectedId={selectedId}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface SidebarContainerProps {
    root: FileNode; 
    onSelect: (n: FileNode) => void; 
    selectedId: string | null;
    onOpenDirectory: () => void;
}

export const Sidebar: React.FC<SidebarContainerProps> = ({ root, onSelect, selectedId, onOpenDirectory }) => {
    return (
        <div className="w-80 bg-slate-900 border-r border-slate-800 h-screen flex flex-col">
            <div className="p-4 border-b border-slate-800">
                <h2 className="text-lg font-bold text-slate-100 tracking-tight flex items-center gap-2 mb-4">
                    <span className="bg-blue-600 w-2 h-6 rounded-full"></span>
                    Project Index
                </h2>
                
                <button 
                    onClick={onOpenDirectory}
                    className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2 px-3 rounded-lg text-sm font-medium transition-colors border border-slate-700"
                >
                    <FolderOpen size={16} />
                    Open Local Project
                </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
                <FileTreeNode node={root} onSelect={onSelect} selectedId={selectedId} />
            </div>
             <div className="p-3 border-t border-slate-800 text-xs text-slate-500 text-center">
                {process.env.API_KEY ? 'Gemini AI Active' : 'API Key Required for AI'}
            </div>
        </div>
    )
}
