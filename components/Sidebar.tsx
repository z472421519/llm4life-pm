
import React, { useState } from 'react';
import { FileNode, FileType } from '../types';
import { ChevronRight, ChevronDown, FolderOpen } from 'lucide-react';

interface TreeNodeProps {
  node: FileNode;
  onSelect: (node: FileNode) => void;
  selectedId: string | null;
  depth?: number;
}

export const FileTreeNode: React.FC<TreeNodeProps> = ({ node, onSelect, selectedId, depth = 0 }) => {
  const [isOpen, setIsOpen] = useState(depth < 1);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.type === FileType.FOLDER) {
      setIsOpen(!isOpen);
    } else {
      onSelect(node);
    }
  };

  const displayName = node.name.replace(/ [a-f0-9]{32}\.md$/, '').replace(/\.md$/, '');

  const isSelected = selectedId === node.id;
  const isFolder = node.type === FileType.FOLDER;

  return (
    <div style={{ userSelect: 'none' }}>
      <div
        className={`tree-node${isSelected ? ' selected' : ''}${isFolder ? ' folder-node' : ''}`}
        style={{ paddingLeft: `${depth * 14 + 10}px` }}
        onClick={handleClick}
      >
        {isFolder ? (
          <span style={{ width: 14, flexShrink: 0, color: 'var(--text-faint)', display: 'inline-flex', alignItems: 'center' }}>
            {isOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
          </span>
        ) : (
          <span style={{ width: 14, flexShrink: 0, color: 'var(--text-faint)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>—</span>
        )}
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {displayName}
        </span>
      </div>

      {isOpen && node.children && (
        <div style={{ borderLeft: '1px solid var(--border-light)', marginLeft: depth === 0 ? 16 : 16 }}>
          {node.children.map(child => (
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

interface SidebarProps {
  root: FileNode;
  onSelect: (n: FileNode) => void;
  selectedId: string | null;
  onOpenDirectory: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ root, onSelect, selectedId, onOpenDirectory }) => {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <span className="sidebar-logo-mark" />
          <div>
            <div className="sidebar-title">Archival</div>
            <div className="sidebar-subtitle">Intelligence System</div>
          </div>
        </div>
        <button className="btn-open" onClick={onOpenDirectory}>
          <FolderOpen size={13} />
          Open Directory
        </button>
      </div>

      <div className="sidebar-tree">
        <FileTreeNode node={root} onSelect={onSelect} selectedId={selectedId} />
      </div>

      <div className="sidebar-footer">
        <span className="status-dot" />
        <span className="mono" style={{ fontSize: 12, letterSpacing: '0.15em', textTransform: 'uppercase' }}>
          {process.env.API_KEY ? 'Gemini Active' : 'API Key Required'}
        </span>
      </div>
    </div>
  );
};
