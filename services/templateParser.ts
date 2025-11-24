
import { FileNode, FileType, ProjectData, ProjectMilestone, ProjectTask } from "../types";

// Helper to extract value from a table row like | **Key** | Value |
const extractTableValue = (content: string, key: string): string => {
    const regex = new RegExp(`\\|\\s*\\*\\*${key}\\*\\*\\s*\\|\\s*([^|]+)\\s*\\|`, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : 'N/A';
};

export const parseProjectTemplate = (file: FileNode): ProjectData | null => {
    if (!file.content || file.type !== FileType.MARKDOWN) return null;
    
    const c = file.content;

    // 1. Extract Core Info
    let projectName = extractTableValue(c, '项目名称');
    
    // Fallback: if project name is missing in table, use parent folder name
    if (!projectName || projectName === 'N/A' || projectName === '') {
        const pathParts = file.path.split('/').filter(p => p.length > 0);
        // pathParts might look like ['Folder', 'Overview.md']
        if (pathParts.length > 1) {
            projectName = pathParts[pathParts.length - 2];
        } else {
            // Fallback for root file
            projectName = "Main Project";
        }
    }

    const owner = extractTableValue(c, '项目 PI / 负责人') || extractTableValue(c, 'Owner'); // Fallback
    const type = extractTableValue(c, '项目类型');

    // 2. Extract Milestones
    // Looking for the table after ### **主要里程碑 (Milestones)**
    const milestones: ProjectMilestone[] = [];
    const milestoneSection = c.split('### **主要里程碑 (Milestones)**')[1]?.split('###')[0];
    
    if (milestoneSection) {
        const lines = milestoneSection.split('\n');
        lines.forEach(line => {
            // Match row: | Name | Date | Status | Note |
            // Skip header rows (containing --- or labels)
            if (line.trim().startsWith('|') && !line.includes('---') && !line.includes('预估日期')) {
                const parts = line.split('|').map(p => p.trim());
                if (parts.length >= 4) {
                    const name = parts[1];
                    if (name) {
                        milestones.push({
                            name: name,
                            date: parts[2] || 'TBD',
                            status: parts[3] || 'Pending'
                        });
                    }
                }
            }
        });
    }

    // 3. Extract Tasks
    // Looking for table after ### **任务详情与分工**
    const tasks: ProjectTask[] = [];
    const taskSection = c.split('### **任务详情与分工**')[1]?.split('###')[0];

    if (taskSection) {
        const lines = taskSection.split('\n');
        lines.forEach(line => {
            // Match row: | Task | Owner | Status | Date | ...
            if (line.trim().startsWith('|') && !line.includes('---') && !line.includes('预估完成日期')) {
                const parts = line.split('|').map(p => p.trim());
                if (parts.length >= 4) {
                    const name = parts[1];
                    if (name) {
                        tasks.push({
                            name: name,
                            owner: parts[2],
                            status: parts[3] || 'Pending',
                            date: parts[4]
                        });
                    }
                }
            }
        });
    }

    // 4. Next Steps
    const nextSteps: string[] = [];
    const nextStepSection = c.split('### ⏭️ 下一步行动 (Next Steps)')[1];
    if (nextStepSection) {
        const lines = nextStepSection.split('\n');
        lines.forEach(line => {
            if (line.trim().startsWith('-')) {
                nextSteps.push(line.replace('-', '').trim());
            }
        });
    }

    // Calculate Progress
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status.toLowerCase().includes('done') || t.status.includes('完成') || t.status.toLowerCase().includes('finished')).length;
    const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    return {
        fileId: file.id,
        fileName: file.name,
        projectName,
        owner,
        type,
        progress,
        milestones,
        tasks,
        nextSteps
    };
};

export const parseAllProjects = (root: FileNode): ProjectData[] => {
    let projects: ProjectData[] = [];
    
    // Only parse files specifically named 'Overview.md' (case-insensitive)
    if (root.type === FileType.MARKDOWN && root.name.toLowerCase() === 'overview.md') {
        const p = parseProjectTemplate(root);
        if (p) projects.push(p);
    }

    if (root.children) {
        root.children.forEach(child => {
            projects = projects.concat(parseAllProjects(child));
        });
    }

    return projects;
};
