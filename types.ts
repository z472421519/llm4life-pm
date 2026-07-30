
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

export interface ProjectMilestone {
  id?: string;
  name: string;
  date: string;
  status: string;
}

export interface ProjectTask {
  id?: string;
  name: string;
  owner: string;
  status: string;
  date: string;        // 预估完成日期
  updatedDate: string; // 最近更新日期
}

export interface OpenQuestion {
  text: string;
  resolved: boolean;
}

export interface ProjectWorkspaceSummary {
  id: string;
  kind: 'source' | 'paper' | 'artifact' | 'collection' | 'management';
  primary: boolean;
}

export interface ProjectHtmlFile {
  id: string;
  name: string;
  title?: string;
  primary?: boolean;
  relativePath: string;
  sourceLabel: string;
  url: string;
}

export interface ProjectData {
  fileId: string;
  fileName: string;
  projectCode?: string; // Stable machine-readable ID from 项目 ID
  projectNumber?: string; // Existing human-facing project number
  versionBaseline?: string; // Source repository branch/commit used for the record
  versionCheckedAt?: string; // Date the record was checked against its source
  projectStatus?: string; // Active, Paused, Archived, or another lifecycle state
  archiveDate?: string;
  archiveReason?: string;
  projectName: string;
  owner: string;
  type: string;
  progress: number; // 0-100 across managed tasks, milestones, next steps, and blockers
  progressCompleted?: number;
  progressTotal?: number;
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  nextSteps: string[];
  // Optional enriched fields
  timeline?: string;         // 项目周期
  goal?: string;             // 最终目标
  collaborators?: string;    // 主要协作人
  researchPhase?: string;    // 研究阶段 (research-workflow)
  openQuestions?: OpenQuestion[]; // 问题追踪 (research-workflow)
  keyFindings?: string[];    // 关键发现 (research-workflow)
  workspaces?: ProjectWorkspaceSummary[]; // Redacted logical workspace inventory
  htmlFiles?: ProjectHtmlFile[];
  htmlScanConfigured?: boolean;
  htmlFilesTruncated?: boolean;
}

export interface ProjectSnapshot extends ProjectData {
  schemaVersion?: '1';
  id: string;
  relativePath: string;
  overviewMarkdown: string;
  warnings?: string[];
}

export interface WorkspaceSnapshot {
  workspaceName: string;
  scannedAt: string;
  projects: ProjectSnapshot[];
  warnings: string[];
}
