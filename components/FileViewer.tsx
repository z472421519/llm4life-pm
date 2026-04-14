
import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { FileNode, FileType, AIAnalysisResult } from '../types';
import { analyzeMarkdownContent, chatWithContext } from '../services/geminiService';
import { Sparkles, Loader2, Send, AlertTriangle, ArrowLeft } from 'lucide-react';

interface FileViewerProps {
  node: FileNode;
  onBack: () => void;
}

export const FileViewer: React.FC<FileViewerProps> = ({ node, onBack }) => {
  const [analysis, setAnalysis]         = useState<AIAnalysisResult | null>(null);
  const [loading, setLoading]           = useState(false);
  const [activeTab, setActiveTab]       = useState<'view' | 'chat'>('view');
  const [chatHistory, setChatHistory]   = useState<{ role: string; parts: string }[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatLoading, setChatLoading]   = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState<string | null>(null);

  useEffect(() => {
    setAnalysis(null);
    setChatHistory([]);
    setActiveTab('view');
    setLocalImageUrl(null);

    if (node.type === FileType.IMAGE && node.handle) {
      (async () => {
        try {
          const file = await node.handle.getFile();
          setLocalImageUrl(URL.createObjectURL(file));
        } catch (e) {
          console.error('Error loading local image', e);
        }
      })();
    }

    return () => { if (localImageUrl) URL.revokeObjectURL(localImageUrl); };
  }, [node.id, node.handle]);

  const handleAnalyze = async () => {
    if (!node.content) return;
    setLoading(true);
    try {
      setAnalysis(await analyzeMarkdownContent(node.name, node.content));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const addChatMessage = (role: string, parts: string) =>
    setChatHistory(prev => [...prev, { role, parts }]);

  const handleChat = async () => {
    if (!inputMessage.trim()) return;
    const newMessage = inputMessage;
    setInputMessage('');
    addChatMessage('user', newMessage);
    setChatLoading(true);
    try {
      let ctx = [...chatHistory];
      if (ctx.length === 0 && node.content) {
        ctx = [
          { role: 'user',  parts: `File context (${node.name}):\n${node.content}\n\nI have a question.` },
          { role: 'model', parts: 'Understood. I have read the file. What is your question?' },
        ];
      }
      addChatMessage('model', await chatWithContext(ctx, newMessage));
    } catch {
      addChatMessage('model', 'Error connecting to AI.');
    } finally {
      setChatLoading(false);
    }
  };

  /* ── Image view ─────────────────────────────── */
  if (node.type === FileType.IMAGE) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', background: 'var(--bg)', padding: 40 }}>
        <img
          src={localImageUrl || `https://picsum.photos/800/600?random=${node.id}`}
          alt={node.name}
          style={{ maxWidth: '100%', maxHeight: '80vh', border: '1px solid var(--border)', objectFit: 'contain' }}
        />
        <div style={{ marginTop: 12, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
          {node.name}
        </div>
      </div>
    );
  }

  /* ── Markdown view ──────────────────────────── */
  return (
    <div className="viewer">
      {/* Header */}
      <div className="viewer-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
          <button onClick={onBack} className="back-btn" title="返回首页">
            <ArrowLeft size={15} />
            <span>首页</span>
          </button>
          <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>/</span>
          <span className="viewer-filename display">
            {node.name.replace(/\.md$/, '')}
          </span>
        </div>
        <div className="tab-group">
          <button className={`tab-btn${activeTab === 'view' ? ' active' : ''}`} onClick={() => setActiveTab('view')}>
            Document
          </button>
          <button className={`tab-btn${activeTab === 'chat' ? ' active' : ''}`} onClick={() => setActiveTab('chat')}>
            Assistant
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="viewer-body">
        {activeTab === 'view' ? (
          <div className="prose-container fade-in">
            {/* AI action bar */}
            <div className="ai-bar">
              <div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 3 }}>
                  AI Analysis
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Extract action items, risk level, and summary via Gemini
                </div>
              </div>
              <button
                className="btn-analyze"
                onClick={handleAnalyze}
                disabled={loading || !!analysis || !node.content}
              >
                {loading
                  ? <Loader2 size={13} style={{ animation: 'spin 0.7s linear infinite' }} />
                  : <Sparkles size={13} />
                }
                {analysis ? 'Analyzed' : 'Run Analysis'}
              </button>
            </div>

            {/* Analysis result */}
            {analysis && (
              <div className="analysis-grid fade-in" style={{ marginBottom: 24 }}>
                <div className="analysis-cell" style={{ gridColumn: '1 / -1' }}>
                  <div className="analysis-cell-label">Summary</div>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.7, margin: 0 }}>{analysis.summary}</p>
                </div>

                <div className="analysis-cell">
                  <div className="analysis-cell-label">Action Items</div>
                  <div>
                    {analysis.actionItems.map((item, i) => (
                      <div key={i} className="action-item">{item}</div>
                    ))}
                  </div>
                </div>

                <div className="analysis-cell">
                  <div className="analysis-cell-label">Risk Level</div>
                  <span className={`risk-badge risk-${analysis.riskLevel.toLowerCase()}`}>
                    {analysis.riskLevel}
                  </span>

                  {analysis.tags.length > 0 && (
                    <div style={{ marginTop: 16 }}>
                      <div className="analysis-cell-label" style={{ marginBottom: 8 }}>Tags</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {analysis.tags.map((tag, i) => (
                          <span key={i} style={{
                            fontFamily: 'var(--font-mono)', fontSize: 9,
                            letterSpacing: '0.1em', textTransform: 'uppercase',
                            padding: '3px 8px', border: '1px solid var(--border)',
                            color: 'var(--text-muted)'
                          }}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Markdown content */}
            {node.content ? (
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{node.content}</ReactMarkdown>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px 0', gap: 12 }}>
                <AlertTriangle size={32} style={{ color: 'var(--text-faint)' }} />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--text-faint)' }}>
                  No content available
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="chat-pane">
            <div className="chat-messages">
              {chatHistory.length === 0 && (
                <div style={{ textAlign: 'center', paddingTop: 48 }}>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: 'var(--text-faint)' }}>
                    Ask about this document
                  </div>
                </div>
              )}
              {chatHistory.map((msg, i) => (
                <div key={i} className={`chat-bubble ${msg.role}`}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.parts}</ReactMarkdown>
                </div>
              ))}
              {chatLoading && (
                <div className="chat-bubble model">
                  <Loader2 size={14} style={{ animation: 'spin 0.7s linear infinite', color: 'var(--text-muted)' }} />
                </div>
              )}
            </div>

            <div className="chat-input-bar">
              <input
                className="chat-input"
                type="text"
                value={inputMessage}
                onChange={e => setInputMessage(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleChat()}
                placeholder="Ask Gemini about this document…"
              />
              <button
                className="btn-send"
                onClick={handleChat}
                disabled={chatLoading || !inputMessage.trim()}
              >
                <Send size={13} />
                Send
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
