import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, CircleDot, FileCode2, FileText, PanelTopClose, PanelTopOpen, Search } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { isTaskDone } from '../services/templateParser';
import { ProjectHtmlFile, ProjectSnapshot } from '../types';

interface ProjectDetailProps {
  project: ProjectSnapshot;
  onBack: () => void;
  theme: 'light' | 'dark';
  onThemeChange: (theme: 'light' | 'dark') => void;
}

const statusClass = (status: string) => {
  if (isTaskDone(status)) return 'done';
  const value = status.toLowerCase();
  if (value.includes('archived') || value.includes('归档')) return 'archived';
  return value.includes('progress') || value.includes('进行') ? 'progress' : 'pending';
};

export const getPreferredHtmlFile = (files: ProjectHtmlFile[]) => (
  files.find(file => file.primary) || files[0]
);

export const ProjectDetail: React.FC<ProjectDetailProps> = ({ project, onBack, theme, onThemeChange }) => {
  const [tab, setTab] = useState<'summary' | 'document' | 'html'>('summary');
  const [htmlQuery, setHtmlQuery] = useState('');
  const htmlFiles = project.htmlFiles || [];
  const preferredHtmlId = getPreferredHtmlFile(htmlFiles)?.id || '';
  const [selectedHtmlId, setSelectedHtmlId] = useState(preferredHtmlId);
  const [htmlFocusMode, setHtmlFocusMode] = useState(false);
  const htmlFrameRef = useRef<HTMLIFrameElement>(null);
  const normalizedHtmlQuery = htmlQuery.trim().toLowerCase();
  const filteredHtmlFiles = useMemo(() => htmlFiles.filter(file => (
    !normalizedHtmlQuery
    || file.name.toLowerCase().includes(normalizedHtmlQuery)
    || file.title?.toLowerCase().includes(normalizedHtmlQuery)
    || file.relativePath.toLowerCase().includes(normalizedHtmlQuery)
    || file.sourceLabel.toLowerCase().includes(normalizedHtmlQuery)
  )), [htmlFiles, normalizedHtmlQuery]);
  const selectedHtml = htmlFiles.find(file => file.id === selectedHtmlId) || htmlFiles[0];

  useEffect(() => {
    setSelectedHtmlId(current => (
      htmlFiles.some(file => file.id === current) ? current : preferredHtmlId
    ));
  }, [htmlFiles, preferredHtmlId, project.id]);

  const sendThemeToDashboard = useCallback(() => {
    htmlFrameRef.current?.contentWindow?.postMessage({
      type: 'project-dashboard:set-theme',
      theme,
    }, '*');
  }, [theme]);

  useEffect(() => {
    sendThemeToDashboard();
  }, [sendThemeToDashboard, selectedHtml?.id]);

  useEffect(() => {
    const receiveDashboardTheme = (event: MessageEvent) => {
      const dashboardWindow = htmlFrameRef.current?.contentWindow;
      if (!dashboardWindow || event.source !== dashboardWindow) return;

      const message = event.data;
      if (!message || message.type !== 'project-dashboard:theme-change') return;
      if (message.theme !== 'light' && message.theme !== 'dark') return;
      onThemeChange(message.theme);
    };

    window.addEventListener('message', receiveDashboardTheme);
    return () => window.removeEventListener('message', receiveDashboardTheme);
  }, [onThemeChange]);

  useEffect(() => {
    if (!htmlFocusMode) return undefined;

    document.body.classList.add('html-focus-active');
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setHtmlFocusMode(false);
    };
    window.addEventListener('keydown', exitOnEscape);
    return () => {
      document.body.classList.remove('html-focus-active');
      window.removeEventListener('keydown', exitOnEscape);
    };
  }, [htmlFocusMode]);

  const changeTab = (nextTab: 'summary' | 'document' | 'html') => {
    setTab(nextTab);
    if (nextTab !== 'html') setHtmlFocusMode(false);
  };

  return (
    <div className={`project-detail${htmlFocusMode ? ' html-focus-mode' : ''}`}>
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
          <button className={tab === 'summary' ? 'active' : ''} onClick={() => changeTab('summary')}>
            <CircleDot size={16} />项目详情
          </button>
          <button className={tab === 'document' ? 'active' : ''} onClick={() => changeTab('document')}>
            <FileText size={16} />原始文档
          </button>
          <button className={tab === 'html' ? 'active' : ''} onClick={() => changeTab('html')}>
            <FileCode2 size={16} />HTML{htmlFiles.length > 0 ? ` ${htmlFiles.length}` : ''}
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
        ) : tab === 'document' ? (
          <article className="prose-container">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{project.overviewMarkdown}</ReactMarkdown>
          </article>
        ) : (
          <div className="html-browser">
            <header className="html-browser-toolbar">
              <div>
                <h2>HTML 文件</h2>
                <p>{htmlFiles.length} 个文件{project.htmlFilesTruncated ? '，仅显示前 500 个' : ''}</p>
              </div>
              <div className="html-browser-actions">
                {htmlFiles.length > 0 && (
                  <label className="html-search-field">
                    <Search size={17} />
                    <input
                      type="search"
                      value={htmlQuery}
                      onChange={event => setHtmlQuery(event.target.value)}
                      placeholder="搜索文件名或路径"
                    />
                  </label>
                )}
                <button
                  className="html-focus-toggle"
                  onClick={() => setHtmlFocusMode(true)}
                  title="隐藏顶部栏"
                  aria-label="隐藏顶部栏"
                >
                  <PanelTopClose size={18} />
                  <span className="html-focus-label">收起顶部</span>
                </button>
              </div>
            </header>

            {htmlFocusMode && (
              <button
                className="html-focus-restore"
                onClick={() => setHtmlFocusMode(false)}
                title="恢复 HTML 控件"
                aria-label="恢复顶部栏"
              >
                <PanelTopOpen size={18} />
              </button>
            )}

            {htmlFiles.length > 0 ? (
              <div
                className="html-browser-layout"
                style={{
                  '--html-file-list-height': `${Math.min(Math.max(filteredHtmlFiles.length, 1), 3) * 58}px`,
                } as React.CSSProperties}
              >
                <aside className="html-file-list" aria-label="HTML 文件列表">
                  {filteredHtmlFiles.map(file => (
                    <button
                      key={file.id}
                      className={selectedHtml?.id === file.id ? 'active' : ''}
                      onClick={() => setSelectedHtmlId(file.id)}
                    >
                      <FileCode2 size={17} />
                      <span>
                        <strong>{file.title || file.name}</strong>
                        <small>{file.sourceLabel} / {file.relativePath}</small>
                      </span>
                    </button>
                  ))}
                  {filteredHtmlFiles.length === 0 && <div className="section-empty">没有匹配的 HTML 文件</div>}
                </aside>
                <div className="html-preview">
                  {selectedHtml && (
                    <>
                      <div className="html-preview-path mono">{selectedHtml.sourceLabel} / {selectedHtml.relativePath}</div>
                      <iframe
                        key={`${selectedHtml.id}:${htmlFocusMode ? 'focus' : 'normal'}`}
                        ref={htmlFrameRef}
                        src={selectedHtml.url}
                        title={`${project.projectName}: ${selectedHtml.title || selectedHtml.name}`}
                        sandbox="allow-scripts"
                        referrerPolicy="no-referrer"
                        onLoad={sendThemeToDashboard}
                      />
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="html-empty-state">
                <FileCode2 size={24} />
                <span>{project.htmlScanConfigured ? '项目目录中没有 HTML 文件' : '项目尚未配置目录'}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
