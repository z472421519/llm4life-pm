
import { FileNode, FileType, ProjectData, ProjectMilestone, ProjectTask } from "../types";

export const isTaskDone = (status: string) => {
    const s = status.toLowerCase();
    return s.includes('done') || s.includes('完成') || s.includes('finished');
};

// Matches | **Key** | Value | or | Key | Value | (bold optional, case-insensitive)
const extractTableValue = (content: string, key: string): string => {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\|\\s*\\**${escaped}\\**\\s*\\|\\s*([^|\\n]+?)\\s*\\|`, 'i');
    const match = content.match(regex);
    return match ? match[1].trim() : 'N/A';
};

// Splits content on a section heading, tolerating bold markers, emoji, and
// English subtitles in parentheses. Returns the text up to the next ### heading.
const extractSection = (content: string, keywordPattern: RegExp): string => {
    const headingRe = new RegExp(
        `###[^\\n]*?${keywordPattern.source}[^\\n]*`,
        'i'
    );
    const match = headingRe.exec(content);
    if (!match) return '';
    const after = content.slice(match.index + match[0].length);
    // Stop at the next ### heading
    const nextHeading = after.search(/^###/m);
    return nextHeading === -1 ? after : after.slice(0, nextHeading);
};

// Parses table rows from a section string, skipping separator lines and
// header rows that contain any of the provided header keywords.
const parseTableRows = (section: string, headerKeywords: string[]): string[][] => {
    const rows: string[][] = [];
    for (const line of section.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('|')) continue;
        if (trimmed.includes('---')) continue;
        if (headerKeywords.some(kw => trimmed.includes(kw))) continue;
        const parts = trimmed.split('|').map(p => p.trim());
        // parts[0] and parts[last] are empty due to leading/trailing |
        if (parts.length >= 4 && parts[1]) rows.push(parts);
    }
    return rows;
};

export const parseProjectTemplate = (file: FileNode): ProjectData | null => {
    if (!file.content || file.type !== FileType.MARKDOWN) return null;

    const c = file.content;

    // 1. Core info
    let projectName = extractTableValue(c, '项目名称');
    if (!projectName || projectName === 'N/A' || projectName === '') {
        const pathParts = file.path.split('/').filter(p => p.length > 0);
        projectName = pathParts.at(-2) || "Main Project";
    }

    const owner = extractTableValue(c, '项目 PI / 负责人')
               || extractTableValue(c, 'Owner')
               || extractTableValue(c, 'PI');
    const type = extractTableValue(c, '项目类型') || extractTableValue(c, 'Type');

    // 2. Milestones — matches any ### heading containing "里程碑" or "Milestone"
    const milestones: ProjectMilestone[] = [];
    const milestoneSection = extractSection(c, /里程碑|milestone/i);
    for (const parts of parseTableRows(milestoneSection, ['预估日期', 'Date', '状态', 'Status'])) {
        milestones.push({
            name:   parts[1],
            date:   parts[2] || 'TBD',
            status: parts[3] || 'Pending',
        });
    }

    // 3. Tasks — matches any ### heading containing "任务" or "Task"
    const tasks: ProjectTask[] = [];
    const taskSection = extractSection(c, /任务|task/i);
    for (const parts of parseTableRows(taskSection, ['预估完成日期', 'Date', '负责人', 'Owner'])) {
        tasks.push({
            name:        parts[1],
            owner:       parts[2] || '',
            status:      parts[3] || 'Pending',
            date:        parts[4] || '',
            updatedDate: parts[5] || '',
        });
    }

    // 4. Next steps — matches any ### heading containing "下一步" or "next step"
    const nextSteps: string[] = [];
    const nextSection = extractSection(c, /下一步|next\s*step/i);
    for (const line of nextSection.split('\n')) {
        const trimmed = line.trim();
        if (trimmed.startsWith('-') && trimmed.length > 1) {
            nextSteps.push(trimmed.slice(1).trim());
        }
    }

    const totalTasks     = tasks.length;
    const completedTasks = tasks.filter(t => isTaskDone(t.status)).length;
    const progress       = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    return { fileId: file.id, fileName: file.name, projectName, owner, type, progress, milestones, tasks, nextSteps };
};

export const parseAllProjects = (root: FileNode): ProjectData[] => {
    const projects: ProjectData[] = [];

    const collect = (node: FileNode) => {
        if (node.type === FileType.MARKDOWN && node.name.toLowerCase() === 'overview.md') {
            const p = parseProjectTemplate(node);
            if (p) projects.push(p);
        }
        node.children?.forEach(collect);
    };

    collect(root);
    return projects;
};
