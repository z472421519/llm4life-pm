import React, { useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, CircleDot, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isTaskDone } from '../services/templateParser';
import { ProjectSnapshot } from '../types';

interface ProjectDetailProps {
  project: ProjectSnapshot;
  onBack: () => void;
}

const statusClass = (status: string) => {
  if (isTaskDone(status)) return 'done';
  const value = status.toLowerCase();
  if (value.includes('archived') || value.includes('归档')) return 'archived';
  return value.includes('progress') || value.includes('进行') ? 'progress' : 'pending';
};

export const ProjectDetail: React.FC<ProjectDetailProps> = ({ project, onBack }) => {
  const [tab, setTab] = useState<'summary' | 'document'>('summary');

  return (
    <div className="project-detail">
      <header className="detail-header">
        <button className="back-btn" onClick={onBack} aria-label="返回项目看板">
          <ArrowLeft size={18} />
          <span>返回</span>
        </button>
        <div className="detail-title-block">
          <div className="detail-path mono">{project.relativePath}</div>
          <h1>{project.projectName}</h1>
        </div>
        <div className="segmented-control detail-tabs" aria-label="项目详情视图">
          <button className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}>
            <CircleDot size={16} />项目详情
          </button>
          <button className={tab === 'document' ? 'active' : ''} onClick={() => setTab('document')}>
            <FileText size={16} />原始文档
          </button>
        </div>
      </header>

      <div className="detail-scroll">
        {tab === 'summary' ? (
          <div className="detail-content">
            <section className="project-facts" aria-label="项目基本信息">
              <div><span>项目 ID</span><strong>{project.projectCode || project.id}</strong></div>
              <div><span>版本基线</span><strong>{project.versionBaseline || '未记录'}</strong></div>
              <div><span>版本核对日期</span><strong>{project.versionCheckedAt || '未核对'}</strong></div>
              <div><span>项目状态</span><strong>{project.projectStatus || 'Active'}</strong></div>
              <div><span>归档日期</span><strong>{project.archiveDate || '—'}</strong></div>
              <div><span>负责人</span><strong>{project.owner || '—'}</strong></div>
              <div><span>类型</span><strong>{project.type || '—'}</strong></div>
              <div><span>研究阶段</span><strong>{project.researchPhase || '—'}</strong></div>
              <div><span>周期</span><strong>{project.timeline || '—'}</strong></div>
              <div className="fact-progress">
                <span>项目进度</span><strong>{project.progress}%</strong>
                <div className="progress-track"><i style={{ width: `${project.progress}%` }} /></div>
              </div>
            </section>

            {project.archiveReason && (
              <section className="detail-section archive-section">
                <h2>归档说明</h2>
                <p>{project.archiveReason}</p>
              </section>
            )}

            {project.goal && (
              <section className="detail-section goal-section">
                <h2>最终目标</h2>
                <p>{project.goal}</p>
              </section>
            )}

            <section className="detail-section">
              <div className="detail-section-heading">
                <div><h2>任务</h2><p>{project.tasks.length} 项任务</p></div>
                <CheckCircle2 size={20} />
              </div>
              <div className="detail-task-list">
                <div className="detail-task-header" aria-hidden="true">
                  <span>任务</span><span>负责人</span><span>截止日期</span><span>最近更新</span><span>状态</span>
                </div>
                {project.tasks.map((task, index) => (
                  <div className="detail-task-row" key={`${task.name}:${index}`}>
                    <span className="detail-task-name">{task.name}</span>
                    <span data-label="负责人">{task.owner || '—'}</span>
                    <span data-label="截止日期" className="mono">{task.date || '—'}</span>
                    <span data-label="最近更新" className="mono">{task.updatedDate || '—'}</span>
                    <span data-label="状态"><span className={`status-badge status-${statusClass(task.status)}`}>{task.status || 'Pending'}</span></span>
                  </div>
                ))}
                {project.tasks.length === 0 && <div className="section-empty">该项目尚未记录任务</div>}
              </div>
            </section>

            <div className="detail-two-column">
              <section className="detail-section">
                <div className="detail-section-heading"><h2>里程碑</h2><CalendarDays size={20} /></div>
                <div className="detail-milestones">
                  {project.milestones.map((milestone, index) => (
                    <div key={`${milestone.name}:${index}`}>
                      <span className="mono">{milestone.date || 'TBD'}</span>
                      <strong>{milestone.name}</strong>
                      <span className={`status-badge status-${statusClass(milestone.status)}`}>{milestone.status}</span>
                    </div>
                  ))}
                  {project.milestones.length === 0 && <div className="section-empty">暂无里程碑</div>}
                </div>
              </section>

              <section className="detail-section">
                <h2>下一步</h2>
                <ul className="plain-list">
                  {project.nextSteps.map((step, index) => <li key={index}>{step}</li>)}
                </ul>
                {project.nextSteps.length === 0 && <div className="section-empty">暂无下一步行动</div>}
              </section>
            </div>

            {(project.openQuestions?.length || project.keyFindings?.length) ? (
              <div className="detail-two-column">
                <section className="detail-section">
                  <h2>问题追踪</h2>
                  <ul className="question-list">
                    {project.openQuestions?.map((question, index) => (
                      <li key={index} className={question.resolved ? 'resolved' : ''}>
                        {question.resolved ? <CheckCircle2 size={17} /> : <CircleDot size={17} />}
                        <span>{question.text}</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="detail-section">
                  <h2>关键发现</h2>
                  <ul className="plain-list">
                    {project.keyFindings?.map((finding, index) => <li key={index}>{finding}</li>)}
                  </ul>
                </section>
              </div>
            ) : null}
          </div>
        ) : (
          <article className="prose-container">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{project.overviewMarkdown}</ReactMarkdown>
          </article>
        )}
      </div>
    </div>
  );
};
