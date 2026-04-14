
import React, { useMemo, useState } from 'react';
import { FileNode } from '../types';
import { parseAllProjects, isTaskDone } from '../services/templateParser';

const RingProgress: React.FC<{ pct: number; hue: number }> = ({ pct, hue }) => {
  const r = 24, cx = 30, cy = 30;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const color = `hsl(${hue}, 65%, 52%)`;
  return (
    <svg width={60} height={60} style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={`hsl(${hue}, 35%, 92%)`} strokeWidth={5} />
      <circle
        cx={cx} cy={cy} r={r} fill="none"
        stroke={color} strokeWidth={5}
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: 'stroke-dasharray 1.1s cubic-bezier(0.22,1,0.36,1)' }}
      />
    </svg>
  );
};

interface DashboardProps {
  root: FileNode;
  onSelectProject: (fileId: string) => void;
}

const STATUS_COLOR: Record<string, string> = {
  done:       'var(--ok)',
  inprogress: 'var(--accent)',
  pending:    'var(--text-faint)',
};

const statusKey = (s: string) => {
  if (isTaskDone(s)) return 'done';
  if (s.toLowerCase().includes('progress') || s.toLowerCase().includes('进行')) return 'inprogress';
  return 'pending';
};

type SortKey = 'progress-desc' | 'progress-asc' | 'name';

export const Dashboard: React.FC<DashboardProps> = ({ root, onSelectProject }) => {
  const projects = useMemo(() => parseAllProjects(root), [root]);
  const [sortKey, setSortKey] = useState<SortKey>('progress-desc');
  const [filterType, setFilterType] = useState<string>('all');

  const types = useMemo(() => {
    const set = new Set(projects.map(p => p.type).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [projects]);

  const visibleProjects = useMemo(() => {
    let list = filterType === 'all' ? projects : projects.filter(p => p.type === filterType);
    if (sortKey === 'progress-desc') list = [...list].sort((a, b) => b.progress - a.progress);
    else if (sortKey === 'progress-asc') list = [...list].sort((a, b) => a.progress - b.progress);
    else if (sortKey === 'name') list = [...list].sort((a, b) => a.projectName.localeCompare(b.projectName));
    return list;
  }, [projects, sortKey, filterType]);

  const upcomingMilestones = useMemo(() => {
    const all: { project: string; name: string; date: string }[] = [];
    projects.forEach(p =>
      p.milestones.forEach(m => {
        if (!isTaskDone(m.status)) all.push({ ...m, project: p.projectName });
      })
    );
    return all.sort((a, b) => a.date.localeCompare(b.date));
  }, [projects]);

const recentActivity = useMemo(() => {
    const items: { project: string; fileId: string; name: string; owner: string; status: string; updatedDate: string }[] = [];
    projects.forEach(p =>
      p.tasks.forEach(t => {
        if (t.updatedDate && t.updatedDate !== '-' && isTaskDone(t.status)) {
          items.push({ project: p.projectName, fileId: p.fileId, name: t.name, owner: t.owner, status: t.status, updatedDate: t.updatedDate });
        }
      })
    );
    return items.sort((a, b) => b.updatedDate.localeCompare(a.updatedDate));
  }, [projects]);

  return (
    <div className="dashboard">

      {/* Header */}
      <div className="dashboard-header fade-up">
        <div>
          <div className="dashboard-eyebrow">Research Portfolio</div>
          <div className="dashboard-title display">Project Archive</div>
        </div>
        <div className="dashboard-meta mono">
          <div>{projects.length} active projects</div>
          <div style={{ color: 'var(--text-faint)', marginTop: 4 }}>
            {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>
      </div>

      {/* Overview bar */}
      <div className="overview-bar fade-up stagger-1">
        {projects.map((p, i) => (
          <div
            key={p.fileId}
            className="overview-segment"
            style={{ '--hue': `${(i * 67) % 360}deg` } as React.CSSProperties}
            onClick={() => onSelectProject(p.fileId)}
          >
            <div className="overview-segment-body">
              <RingProgress pct={p.progress} hue={(i * 67) % 360} />
              <div className="overview-segment-info">
                <div className="overview-segment-name">{p.projectName}</div>
                <div className="overview-segment-type">{p.type || 'Project'}</div>
                <div className="overview-segment-pct" style={{ color: `hsl(${(i * 67) % 360}, 60%, 48%)` }}>{p.progress}%</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Sort / Filter bar — full width above grid */}
      <div className="filter-bar fade-up stagger-1">
        <span className="filter-label">排序</span>
        <div className="filter-group">
          {(['progress-desc', 'progress-asc', 'name'] as SortKey[]).map(k => (
            <button
              key={k}
              className={`filter-btn${sortKey === k ? ' active' : ''}`}
              onClick={() => setSortKey(k)}
            >
              {k === 'progress-desc' ? '进度 ↓' : k === 'progress-asc' ? '进度 ↑' : '名称'}
            </button>
          ))}
        </div>
        {types.length > 2 && (
          <>
            <div className="filter-divider" />
            <span className="filter-label">类型</span>
            <div className="filter-group">
              {types.map(t => (
                <button
                  key={t}
                  className={`filter-btn${filterType === t ? ' active' : ''}`}
                  onClick={() => setFilterType(t)}
                >
                  {t === 'all' ? '全部' : t}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Main grid */}
      <div className="main-grid">

        {/* Left: Project cards */}
        <div>
          {visibleProjects.map((project, i) => (
            <div
              key={project.fileId}
              className={`project-card fade-up stagger-${Math.min(i + 1, 6)}`}
              onClick={() => onSelectProject(project.fileId)}
            >
              <div className="project-card-top">
                <div className="project-code mono">PROJ-{String(i + 1).padStart(3, '0')}</div>
                <span className="tag">{project.type}</span>
              </div>
              <div className="project-name display">{project.projectName}</div>
              <div className="project-owner mono">
                <span style={{ color: 'var(--text-faint)' }}>PI</span>
                {'  '}{project.owner}
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ '--fill': `${project.progress}%` } as React.CSSProperties} />
              </div>
              <div className="progress-label mono">
                <span>Progress</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ color: project.progress > 60 ? 'var(--ok)' : 'var(--text-muted)' }}>
                    {project.progress}%
                  </span>
                  <span style={{ color: 'var(--accent)', fontSize: 13, fontWeight: 700 }}>打开 →</span>
                </span>
              </div>
              {project.nextSteps.length > 0 && (
                <div className="next-steps">
                  {project.nextSteps.map((step, j) => (
                    <div key={j} className="step-item">{step}</div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Right panel */}
        <div className="right-panel">

          {/* Milestones */}
          <div className="panel-box fade-up stagger-2">
            <div className="panel-title mono">Upcoming Milestones</div>
            {upcomingMilestones.length === 0 ? (
              <div className="panel-empty mono">No pending milestones</div>
            ) : (
              <div className="milestone-list">
                {upcomingMilestones.map((m, i) => (
                  <div key={i} className="milestone-item">
                    <div className="milestone-date mono">{m.date}</div>
                    <div>
                      <div className="milestone-name">{m.name}</div>
                      <div className="milestone-project mono">{m.project}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent completed */}
          <div className="panel-box fade-up stagger-3">
            <div className="panel-title mono">最近完成</div>
            {recentActivity.length === 0 ? (
              <div className="panel-empty mono">暂无已完成任务</div>
            ) : (
              <div className="activity-scroll">
                {recentActivity.map((item, i) => (
                  <div
                    key={i}
                    className="activity-item"
                    onClick={() => onSelectProject(item.fileId)}
                    title={`打开 ${item.project}`}
                  >
                    <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: STATUS_COLOR[statusKey(item.status)] }} />
                    <div style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.name}
                    </div>
                    <div style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-faint)' }}>
                      {item.updatedDate}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};
