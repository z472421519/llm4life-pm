
import React, { useMemo, useState, useRef } from 'react';
import { FileNode } from '../types';
import { parseAllProjects, isTaskDone } from '../services/templateParser';

// ── Activity heatmap (GitHub style) ──────────────────────────────────
const WEEKS = 20;
const CELL = 13, GAP = 3, DAY_LABEL_W = 28, MONTH_LABEL_H = 18;

const ActivityHeatmap: React.FC<{ counts: Map<string, number>; maxCount: number; total: number }> = ({ counts, maxCount, total }) => {
  const today = new Date();
  const dayOfWeek = today.getDay();
  const start = new Date(today);
  start.setDate(today.getDate() - (dayOfWeek + 7 * (WEEKS - 1)));

  const cells: { date: string; count: number; col: number; row: number }[] = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    cells.push({ date: key, count: counts.get(key) ?? 0, col: Math.floor(i / 7), row: i % 7 });
  }

  // Month labels: show month name when first day of month appears
  const monthLabels: { col: number; label: string }[] = [];
  const seen = new Set<string>();
  cells.forEach(c => {
    const d = new Date(c.date);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (d.getDate() <= 7 && !seen.has(key)) {
      seen.add(key);
      monthLabels.push({ col: c.col, label: d.toLocaleDateString('en', { month: 'short' }) });
    }
  });

  const gridW = WEEKS * (CELL + GAP) - GAP;
  const svgW = DAY_LABEL_W + gridW;
  const svgH = MONTH_LABEL_H + 7 * (CELL + GAP) - GAP;

  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.12em' }}>
        {total} tasks completed in the last {WEEKS} weeks
      </div>
      <svg width={svgW} height={svgH} style={{ display: 'block', overflow: 'visible' }}>
        {/* Month labels */}
        {monthLabels.map((m, i) => (
          <text key={i} x={DAY_LABEL_W + m.col * (CELL + GAP)} y={12}
            fontSize={11} fontFamily="var(--font-mono)" fill="var(--text-muted)">
            {m.label}
          </text>
        ))}
        {/* Day labels: Mon, Wed, Fri */}
        {[1, 3, 5].map(row => (
          <text key={row} x={0} y={MONTH_LABEL_H + row * (CELL + GAP) + CELL - 2}
            fontSize={10} fontFamily="var(--font-mono)" fill="var(--text-muted)">
            {dayNames[row]}
          </text>
        ))}
        {/* Cells */}
        {cells.map((c, i) => {
          const x = DAY_LABEL_W + c.col * (CELL + GAP);
          const y = MONTH_LABEL_H + c.row * (CELL + GAP);
          const intensity = c.count === 0 ? 0 : Math.max(0.3, c.count / Math.max(maxCount, 1));
          const fill = c.count === 0
            ? 'rgba(91,79,255,0.08)'
            : `rgba(91,79,255,${(0.35 + intensity * 0.6).toFixed(2)})`;
          return (
            <rect key={i} x={x} y={y} width={CELL} height={CELL} rx={2} fill={fill}>
              <title>{c.date}: {c.count} task{c.count !== 1 ? 's' : ''} completed</title>
            </rect>
          );
        })}
      </svg>
      {/* Legend */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>Less</span>
        {[0.08, 0.35, 0.55, 0.72, 0.95].map((op, i) => (
          <svg key={i} width={CELL} height={CELL}>
            <rect width={CELL} height={CELL} rx={2} fill={`rgba(91,79,255,${op})`} />
          </svg>
        ))}
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>More</span>
      </div>
    </div>
  );
};

// Mini sparkline: completed tasks per week over last 8 weeks
const Sparkline: React.FC<{ tasks: { updatedDate: string; status: string }[]; hue: number }> = ({ tasks, hue }) => {
  const WEEKS = 8, W = 80, H = 38;
  const now = new Date();
  const buckets = Array.from({ length: WEEKS }, (_, i) => {
    const from = new Date(now); from.setDate(now.getDate() - (WEEKS - i) * 7);
    const to   = new Date(now); to.setDate(now.getDate() - (WEEKS - i - 1) * 7);
    return tasks.filter(t => {
      if (!t.updatedDate || t.updatedDate === '-') return false;
      const d = new Date(t.updatedDate);
      return !isNaN(d.getTime()) && d >= from && d < to && isTaskDone(t.status);
    }).length;
  });

  const max = Math.max(...buckets, 1);
  const pts = buckets.map((v, i) => {
    const x = (i / (WEEKS - 1)) * W;
    const y = H - (v / max) * H * 0.85 - 2;
    return `${x},${y}`;
  }).join(' ');

  const color = `hsl(${hue}, 65%, 52%)`;
  const fill  = `hsl(${hue}, 65%, 52%)`;

  return (
    <svg width={W} height={H} style={{ display: 'block', overflow: 'visible' }}>
      {/* Area fill */}
      <polyline
        points={`0,${H} ${pts} ${W},${H}`}
        fill={`hsla(${hue}, 65%, 70%, 0.18)`}
        stroke="none"
      />
      {/* Line */}
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      {/* Last dot */}
      {buckets.length > 0 && (() => {
        const last = pts.split(' ').pop()!.split(',');
        return <circle cx={last[0]} cy={last[1]} r={2.5} fill={fill} />;
      })()}
    </svg>
  );
};

const RingProgress: React.FC<{ pct: number; hue: number }> = ({ pct, hue }) => {
  const S = 120, r = 48, cx = 60, cy = 60; // 2× internal, scaled down with CSS
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const color = `hsl(${hue}, 65%, 52%)`;
  return (
    <svg
      width={S} height={S}
      viewBox={`0 0 ${S} ${S}`}
      style={{ flexShrink: 0, width: 60, height: 60 }}
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={`hsl(${hue}, 35%, 92%)`} strokeWidth={10} />
      <circle
        cx={cx} cy={cy} r={r} fill="none"
        stroke={color} strokeWidth={10}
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
  const [sortKey, setSortKey] = useState<SortKey>('progress-asc');
  const [filterType, setFilterType] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [showCompleted, setShowCompleted] = useState(false);
  const overviewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ down: false, startX: 0, scrollLeft: 0 });

  const onMouseDown = (e: React.MouseEvent) => {
    const el = overviewRef.current; if (!el) return;
    dragRef.current = { down: true, startX: e.pageX - el.offsetLeft, scrollLeft: el.scrollLeft };
  };
  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current.down || !overviewRef.current) return;
    e.preventDefault();
    overviewRef.current.scrollLeft = dragRef.current.scrollLeft - (e.pageX - overviewRef.current.offsetLeft - dragRef.current.startX);
  };
  const onMouseUp = () => { dragRef.current.down = false; };

  const types = useMemo(() => {
    const set = new Set(projects.map(p => p.type).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [projects]);

  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = projects.filter(p => {
      if (!showCompleted && p.progress === 100) return false;
      if (filterType !== 'all' && p.type !== filterType) return false;
      if (!q) return true;
      return (
        p.projectName.toLowerCase().includes(q) ||
        p.owner.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q) ||
        p.nextSteps.some(s => s.toLowerCase().includes(q))
      );
    });
    if (sortKey === 'progress-desc') list = [...list].sort((a, b) => b.progress - a.progress);
    else if (sortKey === 'progress-asc') list = [...list].sort((a, b) => a.progress - b.progress);
    else if (sortKey === 'name') list = [...list].sort((a, b) => a.projectName.localeCompare(b.projectName));
    return list;
  }, [projects, sortKey, filterType, query, showCompleted]);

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
    const items: { project: string; fileId: string; name: string; status: string; updatedDate: string }[] = [];
    projects.forEach(p =>
      p.tasks.forEach(t => {
        if (t.updatedDate && t.updatedDate !== '-' && isTaskDone(t.status))
          items.push({ project: p.projectName, fileId: p.fileId, name: t.name, status: t.status, updatedDate: t.updatedDate });
      })
    );
    return items.sort((a, b) => b.updatedDate.localeCompare(a.updatedDate));
  }, [projects]);

  const { stats, activityData, nextDDLMap } = useMemo(() => {
    const counts = new Map<string, number>();
    const nextDDLMap = new Map<string, string>();
    let activityMax = 0, totalTasks = 0, doneTasks = 0, inProgress = 0, pendingMilestones = 0;

    projects.forEach(p => {
      totalTasks += p.tasks.length;
      p.tasks.forEach(t => {
        const done = isTaskDone(t.status);
        if (done) {
          doneTasks++;
          if (t.updatedDate && t.updatedDate !== '-') {
            const d = new Date(t.updatedDate.trim());
            if (!isNaN(d.getTime())) {
              const key = d.toISOString().slice(0, 10);
              const n = (counts.get(key) ?? 0) + 1;
              counts.set(key, n);
              if (n > activityMax) activityMax = n;
            }
          }
        } else {
          const st = t.status.toLowerCase();
          if (st.includes('progress') || st.includes('进行')) inProgress++;
        }
      });
      pendingMilestones += p.milestones.filter(m => !isTaskDone(m.status)).length;
      const next = p.milestones
        .filter(m => !isTaskDone(m.status) && m.date && m.date !== 'TBD')
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      nextDDLMap.set(p.fileId, next?.date ?? 'zzz');
    });

    const avgProgress = projects.length === 0 ? 0 : Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length);
    return {
      stats: { totalTasks, doneTasks, inProgress, pendingMilestones, avgProgress },
      activityData: { counts, max: activityMax },
      nextDDLMap,
    };
  }, [projects]);

return (
    <div className="dashboard">

      {/* Header */}
      <div className="dashboard-header fade-up">
        <div>
          <div className="dashboard-eyebrow">Research Portfolio</div>
          <div className="dashboard-title display">Project Archive</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
          <div className="dashboard-meta mono">
            <div>{projects.length} active projects</div>
            <div style={{ color: 'var(--text-faint)', marginTop: 4 }}>
              {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              className="search-input"
              type="text"
              placeholder="搜索项目…"
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            <button
              className={`filter-btn${showCompleted ? ' active' : ''}`}
              onClick={() => setShowCompleted(v => !v)}
              title={showCompleted ? '隐藏已完成项目' : '显示已完成项目'}
            >
              {showCompleted ? '已完成 ✓' : '已完成'}
            </button>
            <div className="filter-divider" />
            <div className="filter-group">
              {(['progress-desc', 'progress-asc', 'name'] as SortKey[]).map(k => (
                <button key={k} className={`filter-btn${sortKey === k ? ' active' : ''}`} onClick={() => setSortKey(k)}>
                  {k === 'progress-desc' ? '进度 ↓' : k === 'progress-asc' ? '进度 ↑' : '名称'}
                </button>
              ))}
            </div>
            {types.length > 2 && (
              <>
                <div className="filter-divider" />
                <div className="filter-group">
                  {types.map(t => (
                    <button key={t} className={`filter-btn${filterType === t ? ' active' : ''}`} onClick={() => setFilterType(t)}>
                      {t === 'all' ? '全部' : t}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stats + Overview combined row */}
      <div className="stats-overview-row fade-up stagger-1">
        <div className="stats-bar">
          <ActivityHeatmap counts={activityData.counts} maxCount={activityData.max} total={stats.doneTasks} />
        </div>
        <div className="overview-bar-wrap">
        <div
          className="overview-bar"
          ref={overviewRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        >
        {[...projects].sort((a, b) =>
          (nextDDLMap.get(a.fileId) ?? 'zzz').localeCompare(nextDDLMap.get(b.fileId) ?? 'zzz')
        ).map((p, i) => {
          const hue = (projects.indexOf(p) * 67) % 360;
          return (
            <div
              key={p.fileId}
              className="overview-segment"
              style={{ '--hue': `${hue}deg` } as React.CSSProperties}
              onClick={() => onSelectProject(p.fileId)}
            >
              <div className="overview-segment-body">
                <RingProgress pct={p.progress} hue={hue} />
                <div className="overview-segment-info">
                  <div className="overview-segment-name">{p.projectName}</div>
                  <div className="overview-segment-type">{p.type || 'Project'}</div>
                  <div className="overview-segment-pct" style={{ color: `hsl(${hue}, 60%, 48%)` }}>{p.progress}%</div>
                </div>
              </div>

              <div className="overview-segment-mid">
                {(() => {
                  const ddl = nextDDLMap.get(p.fileId);
                  return (
                    <>
                      {ddl && ddl !== 'zzz' ? (
                        <div className="overview-ddl">
                          <span className="overview-ddl-icon">⏱</span>
                          <span className="overview-ddl-date mono">{ddl}</span>
                        </div>
                      ) : (
                        <div className="overview-ddl overview-ddl--none mono">No DDL</div>
                      )}
                      {p.owner && (
                        <div className="overview-pi">
                          <span className="overview-pi-label mono">PI</span>
                          <span className="overview-pi-name">{p.owner}</span>
                        </div>
                      )}
                      {p.researchPhase && (
                        <div className="mono" style={{ fontSize: 10, color: 'rgba(91,79,255,0.8)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 110 }}>
                          {p.researchPhase}
                        </div>
                      )}
                      {p.openQuestions && p.openQuestions.length > 0 && (() => {
                        const resolved = p.openQuestions.filter(q => q.resolved).length;
                        const total = p.openQuestions.length;
                        return (
                          <div className="mono" style={{ fontSize: 10, color: 'var(--text-faint)', marginTop: 1 }}>
                            Q {resolved}/{total}
                          </div>
                        );
                      })()}
                    </>
                  );
                })()}
              </div>

              <Sparkline tasks={p.tasks} hue={hue} />
            </div>
          );
        })}
        </div>
        </div>
      </div>

      {/* Main grid */}
      <div className="main-grid fade-up stagger-3">

        {/* Left: project cards */}
        <div>
          {visibleProjects.map((project, i) => (
            <div
              key={project.fileId}
              className={`project-card fade-up stagger-${Math.min(i + 1, 6)}`}
              onClick={() => onSelectProject(project.fileId)}
            >
              <div className="project-card-top">
                <div className="project-code mono">PROJ-{String(i + 1).padStart(3, '0')}</div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                  {project.type && <span className="tag">{project.type}</span>}
                  {project.researchPhase && (
                    <span className="tag" style={{ background: 'rgba(91,79,255,0.12)', color: 'var(--accent)', borderColor: 'rgba(91,79,255,0.25)' }}>
                      {project.researchPhase}
                    </span>
                  )}
                </div>
              </div>
              <div className="project-name display">{project.projectName}</div>
              {project.goal && (
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 4, lineHeight: 1.4 }}>
                  {project.goal}
                </div>
              )}
              <div className="project-owner mono">
                <span style={{ color: 'var(--text-faint)' }}>PI</span>{'  '}{project.owner}
                {project.collaborators && (
                  <span style={{ marginLeft: 10, color: 'var(--text-faint)' }}>
                    · {project.collaborators}
                  </span>
                )}
              </div>
              {project.timeline && (
                <div className="mono" style={{ fontSize: 11, color: 'var(--text-faint)', marginBottom: 6 }}>
                  {project.timeline}
                </div>
              )}
              <div className="progress-track">
                <div className="progress-fill" style={{ '--fill': `${project.progress}%` } as React.CSSProperties} />
              </div>
              <div className="progress-label mono">
                <span>Progress</span>
                <span style={{ color: project.progress > 60 ? 'var(--ok)' : 'var(--text-muted)' }}>{project.progress}%</span>
              </div>
              {project.openQuestions && project.openQuestions.length > 0 && (() => {
                const resolved = project.openQuestions.filter(q => q.resolved).length;
                const total = project.openQuestions.length;
                const pct = Math.round((resolved / total) * 100);
                return (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'rgba(255,255,255,0.08)' }}>
                      <div style={{ width: `${pct}%`, height: '100%', borderRadius: 2, background: 'rgba(91,79,255,0.6)', transition: 'width 1s ease' }} />
                    </div>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--text-faint)', whiteSpace: 'nowrap' }}>
                      {resolved}/{total} Q solved
                    </span>
                  </div>
                );
              })()}
              {project.keyFindings && project.keyFindings.length > 0 && (
                <div style={{ marginTop: 8 }}>
                  {project.keyFindings.slice(0, 2).map((f, j) => (
                    <div key={j} style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', gap: 6, alignItems: 'flex-start', marginBottom: 3 }}>
                      <span style={{ color: 'var(--ok)', flexShrink: 0, marginTop: 1 }}>★</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              )}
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

          {/* Milestones timeline */}
          <div className="panel-box fade-up stagger-2">
            <div className="panel-title mono">Upcoming Milestones</div>
            {upcomingMilestones.length === 0 ? (
              <div className="panel-empty mono">No pending milestones</div>
            ) : (
              <div className="timeline">
                {upcomingMilestones.map((m, i) => (
                  <div key={i} className="timeline-item">
                    <div className="timeline-spine">
                      <div className="timeline-dot" />
                      {i < upcomingMilestones.length - 1 && <div className="timeline-line" />}
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-date mono">{m.date}</div>
                      <div className="timeline-name">{m.name}</div>
                      <div className="timeline-project mono">{m.project}</div>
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
                  <div key={i} className="activity-item" onClick={() => onSelectProject(item.fileId)} title={`打开 ${item.project}`}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, background: STATUS_COLOR[statusKey(item.status)] }} />
                    <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-faint)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.project}</div>
                      <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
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
