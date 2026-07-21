import { describe, expect, it } from 'vitest';
import { FileType } from '../types';
import { isTaskDone, parseProjectTemplate } from './templateParser';

const markdown = `
# Project

### 项目核心信息

| 字段 | 详情 |
| --- | --- |
| 项目名称 | iPad Dashboard |
| 项目 ID | research-ipad-dashboard |
| 项目编号 | Purdue-ztt-99 |
| 版本基线 | main@abc1234 |
| 版本核对日期 | 2026-07-21 |
| 项目状态 | Archived |
| 归档日期 | 2026-07-21 |
| 归档原因 | Work stopped |
| 项目类型 | Research |
| 项目 PI / 负责人 | Ted |
| 项目周期 | 2026 |
| 最终目标 | Read projects remotely |

### 里程碑

| 里程碑 | 预估日期 | 状态 |
| --- | --- | --- |
| Remote view | 2026-08-01 | In Progress |

### 任务详情

| 任务 | 负责人 | 状态 | 预估完成日期 | 最近更新日期 |
| --- | --- | --- | --- | --- |
| API | Ted | Done | 2026-07-20 | 2026-07-20 |
| iPad UI | Ted | In Progress | 2026-07-25 | 2026-07-21 |

### 下一步

- Test on iPad
`;

describe('parseProjectTemplate', () => {
  it('parses structured project data and calculates progress', () => {
    const project = parseProjectTemplate({
      id: 'project/Overview.md',
      name: 'Overview.md',
      path: 'project/Overview.md',
      type: FileType.MARKDOWN,
      content: markdown,
    });

    expect(project).toMatchObject({
      projectName: 'iPad Dashboard',
      projectCode: 'research-ipad-dashboard',
      projectNumber: 'Purdue-ztt-99',
      versionBaseline: 'main@abc1234',
      versionCheckedAt: '2026-07-21',
      projectStatus: 'Archived',
      archiveDate: '2026-07-21',
      archiveReason: 'Work stopped',
      owner: 'Ted',
      progress: 50,
      nextSteps: ['Test on iPad'],
    });
    expect(project?.tasks).toHaveLength(2);
    expect(project?.milestones).toHaveLength(1);
  });

  it('recognizes supported completed status values', () => {
    expect(isTaskDone('Done')).toBe(true);
    expect(isTaskDone('已完成')).toBe(true);
    expect(isTaskDone('In Progress')).toBe(false);
  });
});
