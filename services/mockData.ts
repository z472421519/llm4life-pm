
import { FileNode, FileType } from "../types";

const generateTemplateContent = (name: string, owner: string, type: string, progress: number) => `
# template

Owner: ${owner}

### 🌟 项目核心信息

| 字段 | 详情 |
| --- | --- |
| **项目名称** | ${name} |
| **项目编号** | PROJ-${Math.floor(Math.random() * 1000)} |
| **项目类型** | ${type} |
| **项目 PI / 负责人** | ${owner} |
| **主要协作人** | Team A, Team B |
| **项目周期** | 2023-2024 |
| **最终目标** | Vulnerability Analysis |

---

### 💡 研究目标与背景

### 1. 项目描述 (Project Abstract)
Abstract placeholder for ${name}.

### 🛠️ 当前状态与任务追踪

### **主要里程碑 (Milestones)**

| 里程碑 | 预估日期 | 状态 | 备注 |
| --- | --- | --- | --- |
| Tech Non-text结束 | 11.20 | Done |  |
| Binary Database恢复 | 11.30 | ${progress > 30 ? 'Done' : 'Pending'} |  |
| Evaluation数据收集 | 12.15 | ${progress > 60 ? 'In Progress' : 'Pending'} |  |
| Final Report | 01.20 | Pending |  |

### **任务详情与分工**

| 任务 / 模块 | 负责人 | 状态 | 预估完成日期 | 最近更新日期 | 备注 / 依赖 |
| --- | --- | --- | --- | --- | --- |
| Initial Setup | ${owner} | Done | 11.01 | 11.02 |  |
| Core Logic Audit | Bob | ${progress > 30 ? 'Done' : 'In Progress'} | 11.15 | 11.14 |  |
| Fuzzing Test | Alice | ${progress > 60 ? 'In Progress' : 'Pending'} | 12.01 | 11.20 |  |
| Documentation | Eve | Pending | 01.10 | - |  |

- **最近重要进展 (Last Update)**：总结过去一段时间取得的最关键进展。
- **当前瓶颈 (Blockers)**：列出项目当前无法推进的问题。

---

### ⏭️ 下一步行动 (Next Steps)

- **本周焦点**：Complete the fuzzing benchmark.
- **待办事项**：Meeting with team regarding architecture.
`;

const makeProjectFolder = (
    id: string, folderName: string,
    projectName: string, owner: string, type: string, progress: number
): FileNode => ({
    id,
    name: folderName,
    type: FileType.FOLDER,
    path: `/${folderName}`,
    children: [{
        id: `${id}-overview`,
        name: "Overview.md",
        type: FileType.MARKDOWN,
        path: `/${folderName}/Overview.md`,
        content: generateTemplateContent(projectName, owner, type, progress)
    }]
});

export const fileSystemData: FileNode = {
  id: "root",
  name: "Research Workspace",
  type: FileType.FOLDER,
  path: "/",
  children: [
    makeProjectFolder("folder-1", "Agent GUI Security",  "Agent GUI Security",    "Zhang San", "Security Audit",     75),
    makeProjectFolder("folder-2", "Binary Analysis",     "Firmware Logic Audit",  "Li Si",     "Reverse Engineering", 20),
    makeProjectFolder("folder-3", "Rust Memory Safety",  "Rust Smart Pointer",    "Wang Wu",   "Language Research",   45),
    makeProjectFolder("folder-4", "Templates",           "New Project Template",  "User",      "Template",             0),
  ]
};
