
export enum FileType {
  FOLDER = 'FOLDER',
  MARKDOWN = 'MARKDOWN',
  IMAGE = 'IMAGE',
  UNKNOWN = 'UNKNOWN'
}

export interface FileNode {
  id: string;
  name: string;
  type: FileType;
  children?: FileNode[];
  content?: string; // Mock content for MD files
  path: string;
  handle?: any; // FileSystemFileHandle | FileSystemDirectoryHandle
}

export interface AIAnalysisResult {
  summary: string;
  actionItems: string[];
  riskLevel: 'Low' | 'Medium' | 'High';
  tags: string[];
}

export interface ProjectMilestone {
  name: string;
  date: string;
  status: string;
}

export interface ProjectTask {
  name: string;
  owner: string;
  status: string;
  date: string;        // 预估完成日期
  updatedDate: string; // 最近更新日期
}

export interface ProjectData {
  fileId: string;
  fileName: string;
  projectName: string;
  owner: string;
  type: string;
  progress: number; // 0-100 based on tasks
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  nextSteps: string[];
}

export interface DependencyNode {
  id: string;
  name: string;
  level: number;
  description: string;
}

export interface DependencyEdge {
  from: string;
  to: string;
  reason: string;
}

export interface DependencyGraphData {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  summary: string;
}
