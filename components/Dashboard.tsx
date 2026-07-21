import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ChevronDown, ChevronUp, CircleDot, Search } from 'lucide-react';
import { buildTodos, dueTime, isProjectInactive, statusKind, TodoItem } from '../services/projectSelectors';
import { isTaskDone } from '../services/templateParser';
import { ProjectSnapshot } from '../types';

interface DashboardProps {
  workspaceName: string;
  scannedAt: string;
  projects: ProjectSnapshot[];
  onSelectProject: (projectId: string) => void;
}

type TodoFilter = 'all' | 'in-progress' | 'pending';
type ProjectSort = 'progress-asc' | 'progress-desc' | 'name';

const StatusBadge: React.FC<{ status: string }> = ({ status }) => (
  <span className={`status-badge status-${statusKind(status)}`}>{status || 'Pending'}</span>
);

export const Dashboard: React.FC<DashboardProps> = ({
  workspaceName,
  scannedAt,
  projects,
  onSelectProject,
}) => {
  const [query, setQuery] = useState('');
  const [todoFilter, setTodoFilter] = useState<TodoFilter>('all');
  const [projectSort, setProjectSort] = useState<ProjectSort>('progress-asc');
  const [showCompleted, setShowCompleted] = useState(false);
  const [todoCollapsed, setTodoCollapsed] = useState(() => localStorage.getItem('todo-collapsed') === 'true');

  const toggleTodo = () => {
    setTodoCollapsed(current => {
      const next = !current;
      localStorage.setItem('todo-collapsed', String(next));
      return next;
    });
  };

  const allTodos = useMemo<TodoItem[]>(() => buildTodos(projects), [projects]);
  const activeProjects = useMemo(() => projects.filter(project => !isProjectInactive(project)), [projects]);

  const normalizedQuery = query.trim().toLowerCase();
  const visibleTodos = useMemo(() => allTodos.filter(todo => {
    const kind = statusKind(todo.status);
    if (todoFilter === 'in-progress' && kind !== 'progress') return false;
    if (todoFilter === 'pending' && kind !== 'pending') return false;
    if (!normalizedQuery) return true;
    return [todo.name, todo.projectName, todo.owner, todo.status]
      .some(value => value.toLowerCase().includes(normalizedQuery));
  }), [allTodos, normalizedQuery, todoFilter]);

  const visibleProjects = useMemo(() => {
    let result = projects.filter(project => {
      if (!showCompleted && (project.progress === 100 || isProjectInactive(project))) return false;
      if (!normalizedQuery) return true;
      return [project.projectName, project.owner, project.type, project.goal || '', project.projectStatus || '']
        .some(value => value.toLowerCase().includes(normalizedQuery));
    });

    if (projectSort === 'name') result = [...result].sort((a, b) => a.projectName.localeCompare(b.projectName));
    if (projectSort === 'progress-asc') result = [...result].sort((a, b) => a.progress - b.progress);
    if (projectSort === 'progress-desc') result = [...result].sort((a, b) => b.progress - a.progress);
    return result;
  }, [normalizedQuery, projectSort, projects, showCompleted]);

  const summary = useMemo(() => {
    const tasks = activeProjects.flatMap(project => project.tasks);
    return {
      totalTasks: tasks.length,
      doneTasks: tasks.filter(task => isTaskDone(task.status)).length,
      inProgress: tasks.filter(task => statusKind(task.status) === 'progress').length,
      milestones: activeProjects.flatMap(project => project.milestones).filter(item => !isTaskDone(item.status)).length,
    };
  }, [activeProjects]);

  const upcomingMilestones = useMemo(() => activeProjects.flatMap(project => (
    project.milestones
      .filter(milestone => !isTaskDone(milestone.status))
      .map(milestone => ({ ...milestone, projectId: project.id, projectName: project.projectName }))
  )).sort((a, b) => dueTime(a.date) - dueTime(b.date)).slice(0, 8), [activeProjects]);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div>
          <div className="dashboard-eyebrow">只读工作区</div>
          <h1 className="dashboard-title">{workspaceName}</h1>
          <div className="dashboard-meta">
            {projects.length} 个项目 · 更新于 {new Date(scannedAt).toLocaleString('zh-CN')}
          </div>
        </div>
        <label className="search-field">
          <Search size={17} />
          <input
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="搜索项目或任务"
          />
        </label>
      </header>

      <section className="summary-strip" aria-label="工作区统计">
        <div className="summary-item"><span>活跃项目</span><strong>{activeProjects.length}</strong></div>
        <div className="summary-item"><span>未完成任务</span><strong>{allTodos.length}</strong></div>
        <div className="summary-item"><span>进行中</span><strong>{summary.inProgress}</strong></div>
        <div className="summary-item"><span>已完成</span><strong>{summary.doneTasks}/{summary.totalTasks}</strong></div>
        <div className="summary-item"><span>待完成里程碑</span><strong>{summary.milestones}</strong></div>
      </section>

      <section className="content-section todo-section">
        <div className="section-heading-row">
          <div>
            <h2>Todo</h2>
            <p>所有项目中的未完成任务</p>
          </div>
          <div className="todo-heading-actions">
          {!todoCollapsed && <div className="segmented-control" aria-label="Todo 状态筛选">
            {([
              ['all', '全部'],
              ['in-progress', '进行中'],
              ['pending', '待办'],
            ] as [TodoFilter, string][]).map(([value, label]) => (
              <button
                key={value}
                className={todoFilter === value ? 'active' : ''}
                onClick={() => setTodoFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>}
          <button
            className="collapse-btn"
            onClick={toggleTodo}
            aria-expanded={!todoCollapsed}
            aria-controls="workspace-todo-list"
            title={todoCollapsed ? '展开 Todo' : '折叠 Todo'}
          >
            {todoCollapsed ? <ChevronDown size={19} /> : <ChevronUp size={19} />}
          </button>
          </div>
        </div>

        {!todoCollapsed && <div className="todo-list" id="workspace-todo-list">
          <div className="todo-list-header" aria-hidden="true">
            <span>任务</span><span>项目</span><span>负责人</span><span>截止日期</span><span>状态</span>
          </div>
          {visibleTodos.map((todo, index) => (
            <button key={`${todo.projectId}:${todo.name}:${index}`} className="todo-row" onClick={() => onSelectProject(todo.projectId)}>
              <span className="todo-name"><CircleDot size={16} />{todo.name}</span>
              <span data-label="项目">{todo.projectName}</span>
              <span data-label="负责人">{todo.owner || '—'}</span>
              <span data-label="截止日期" className="mono">{todo.date || '—'}</span>
              <span data-label="状态"><StatusBadge status={todo.status} /></span>
            </button>
          ))}
          {visibleTodos.length === 0 && <div className="section-empty">没有符合条件的未完成任务</div>}
        </div>}
        {todoCollapsed && <div className="todo-collapsed-summary">{allTodos.length} 项未完成任务</div>}
      </section>

      <div className="dashboard-columns">
        <section className="content-section projects-section">
          <div className="section-heading-row">
            <div>
              <h2>项目</h2>
              <p>查看进度与项目详情</p>
            </div>
            <div className="project-controls">
              <button className={`quiet-toggle${showCompleted ? ' active' : ''}`} onClick={() => setShowCompleted(value => !value)}>
                <CheckCircle2 size={16} />已结束
              </button>
              <select value={projectSort} onChange={event => setProjectSort(event.target.value as ProjectSort)} aria-label="项目排序">
                <option value="progress-asc">进度从低到高</option>
                <option value="progress-desc">进度从高到低</option>
                <option value="name">按名称排序</option>
              </select>
            </div>
          </div>

          <div className="project-list">
            {visibleProjects.map(project => (
              <button key={project.id} className="project-card" onClick={() => onSelectProject(project.id)}>
                <div className="project-card-main">
                  <div className="project-card-title-row">
                    <h3>{project.projectName}</h3>
                    <span className={`tag${isProjectInactive(project) ? ' archived-tag' : ''}`}>
                      {isProjectInactive(project) ? project.projectStatus : project.type || 'Project'}
                    </span>
                  </div>
                  {project.goal && <p>{project.goal}</p>}
                  <div className="project-card-meta">
                    <span>{project.owner || '未指定负责人'}</span>
                    {project.researchPhase && <span>{project.researchPhase}</span>}
                    {project.timeline && <span>{project.timeline}</span>}
                    {project.versionCheckedAt && <span>版本核对 {project.versionCheckedAt}</span>}
                  </div>
                </div>
                <div className="progress-block">
                  <strong>{project.progress}%</strong>
                  <div className="progress-track"><span style={{ width: `${project.progress}%` }} /></div>
                  <small>{project.tasks.filter(task => isTaskDone(task.status)).length}/{project.tasks.length} tasks</small>
                </div>
              </button>
            ))}
            {visibleProjects.length === 0 && <div className="section-empty">没有符合条件的项目</div>}
          </div>
        </section>

        <aside className="content-section milestone-section">
          <div className="section-heading-row">
            <div>
              <h2>近期里程碑</h2>
              <p>尚未完成的关键节点</p>
            </div>
            <CalendarClock size={20} />
          </div>
          <div className="milestone-list">
            {upcomingMilestones.map((milestone, index) => (
              <button key={`${milestone.projectId}:${index}`} onClick={() => onSelectProject(milestone.projectId)}>
                <span className="milestone-date">{milestone.date || 'TBD'}</span>
                <strong>{milestone.name}</strong>
                <small>{milestone.projectName}</small>
              </button>
            ))}
            {upcomingMilestones.length === 0 && <div className="section-empty">暂无待完成里程碑</div>}
          </div>
        </aside>
      </div>
    </div>
  );
};
