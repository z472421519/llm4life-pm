
import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { FileNode, FileType, AIAnalysisResult } from '../types';
import { analyzeMarkdownContent, chatWithContext } from '../services/geminiService';
import { Sparkles, ShieldAlert, ListTodo, MessageSquare, Send, Loader2 } from 'lucide-react';

interface FileViewerProps {
  node: FileNode;
}

export const FileViewer: React.FC<FileViewerProps> = ({ node }) => {
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'view' | 'chat'>('view');
  const [chatHistory, setChatHistory] = useState<{role: string, parts: string}[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState<string | null>(null);

  // Reset state when node changes
  useEffect(() => {
    setAnalysis(null);
    setChatHistory([]);
    setActiveTab('view');
    setLocalImageUrl(null);

    // Load image if it's a local file
    if (node.type === FileType.IMAGE && node.handle) {
        const loadLocalImage = async () => {
            try {
                const file = await node.handle.getFile();
                const url = URL.createObjectURL(file);
                setLocalImageUrl(url);
            } catch (e) {
                console.error("Error loading local image", e);
            }
        }
        loadLocalImage();
    }

    return () => {
        if (localImageUrl) URL.revokeObjectURL(localImageUrl);
    }
  }, [node.id, node.handle]);

  const handleAnalyze = async () => {
    if (!node.content) return;
    setLoading(true);
    try {
      const result = await analyzeMarkdownContent(node.name, node.content);
      setAnalysis(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleChat = async () => {
      if(!inputMessage.trim()) return;
      const newMessage = inputMessage;
      setInputMessage('');
      setChatHistory(prev => [...prev, { role: 'user', parts: newMessage }]);
      setChatLoading(true);

      try {
          // Prepend context about the current file
          let contextHistory = [...chatHistory];
          if(contextHistory.length === 0 && node.content) {
              contextHistory.push({
                  role: 'user',
                  parts: `Current file context (${node.name}): \n${node.content}\n\nI have a question about this file.`
              });
              contextHistory.push({
                  role: 'model',
                  parts: "Understood. I have read the file context. What is your question?"
              });
          }

          const response = await chatWithContext(contextHistory, newMessage);
          setChatHistory(prev => [...prev, { role: 'model', parts: response }]);
      } catch(e) {
          setChatHistory(prev => [...prev, { role: 'model', parts: "Error connecting to AI." }]);
      } finally {
          setChatLoading(false);
      }
  }

  if (node.type === FileType.IMAGE) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-10 bg-slate-950">
        <img 
            src={localImageUrl || `https://picsum.photos/800/600?random=${node.id}`} 
            alt={node.name} 
            className="max-w-full max-h-full rounded-lg shadow-2xl border border-slate-800 object-contain"
        />
        <p className="mt-4 text-slate-500 text-sm">{node.name}</p>
      </div>
    );
  }

  if (node.type === FileType.FOLDER) {
      return (
          <div className="flex items-center justify-center h-full text-slate-500">
              Select a file to view content
          </div>
      )
  }

  return (
    <div className="flex flex-col h-full bg-slate-950">
      {/* Header */}
      <div className="h-16 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900/50 backdrop-blur">
        <h1 className="text-xl font-semibold text-slate-100 truncate">{node.name.replace(/\.md$/, '')}</h1>
        <div className="flex space-x-2">
             <button 
                onClick={() => setActiveTab('view')}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${activeTab === 'view' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
            >
                Document
            </button>
            <button 
                onClick={() => setActiveTab('chat')}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors flex items-center gap-2 ${activeTab === 'chat' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
            >
                <MessageSquare size={14}/> Assistant
            </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto custom-scrollbar flex">
        {activeTab === 'view' ? (
             <div className="w-full max-w-4xl mx-auto p-8">
                {/* AI Actions */}
                <div className="mb-8 flex items-center justify-between bg-slate-900/50 p-4 rounded-xl border border-slate-800">
                    <div>
                        <h3 className="text-sm font-medium text-slate-300">AI Project Assistant</h3>
                        <p className="text-xs text-slate-500">Analyze this document for tasks and risks.</p>
                    </div>
                    <button
                        onClick={handleAnalyze}
                        disabled={loading || !!analysis || !node.content}
                        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    >
                        {loading ? <Loader2 className="animate-spin" size={16} /> : <Sparkles size={16} />}
                        {analysis ? 'Analyzed' : 'Analyze Document'}
                    </button>
                </div>

                {/* Analysis Result Card */}
                {analysis && (
                    <div className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
                        <div className="md:col-span-3 p-4 bg-slate-900 rounded-lg border border-slate-800">
                            <h4 className="text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">Summary</h4>
                            <p className="text-slate-300 text-sm leading-relaxed">{analysis.summary}</p>
                        </div>
                        
                        <div className="p-4 bg-slate-900 rounded-lg border border-slate-800">
                             <h4 className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">
                                <ShieldAlert size={14} className={analysis.riskLevel === 'High' ? 'text-red-500' : 'text-yellow-500'} />
                                Risk Level
                            </h4>
                            <span className={`inline-block px-2 py-1 rounded text-xs font-bold
                                ${analysis.riskLevel === 'High' ? 'bg-red-900/30 text-red-400' : 
                                  analysis.riskLevel === 'Medium' ? 'bg-yellow-900/30 text-yellow-400' : 'bg-green-900/30 text-green-400'}`}>
                                {analysis.riskLevel}
                            </span>
                        </div>

                        <div className="md:col-span-2 p-4 bg-slate-900 rounded-lg border border-slate-800">
                             <h4 className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-500 font-bold mb-2">
                                <ListTodo size={14} className="text-blue-400" />
                                Action Items
                            </h4>
                            <ul className="space-y-1">
                                {analysis.actionItems.map((item, idx) => (
                                    <li key={idx} className="text-sm text-slate-300 flex items-start gap-2">
                                        <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0"></span>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                )}

                {/* Actual Markdown Content */}
                <div className="prose prose-invert prose-slate max-w-none prose-headings:text-slate-100 prose-a:text-blue-400">
                    {node.content ? (
                        <ReactMarkdown>{node.content}</ReactMarkdown>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
                            <AlertTriangle size={48} className="mb-4 opacity-50" />
                            <p>No content available or unable to read file.</p>
                        </div>
                    )}
                </div>
             </div>
        ) : (
            <div className="flex flex-col w-full h-full bg-slate-900">
                 <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {chatHistory.map((msg, i) => (
                        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                                msg.role === 'user' 
                                ? 'bg-blue-600 text-white rounded-br-none' 
                                : 'bg-slate-800 text-slate-200 rounded-bl-none'
                            }`}>
                                <ReactMarkdown>{msg.parts}</ReactMarkdown>
                            </div>
                        </div>
                    ))}
                    {chatLoading && (
                        <div className="flex justify-start">
                             <div className="bg-slate-800 rounded-2xl rounded-bl-none px-4 py-3">
                                <Loader2 className="animate-spin text-slate-400" size={20} />
                             </div>
                        </div>
                    )}
                 </div>
                 <div className="p-4 border-t border-slate-800 bg-slate-950">
                     <div className="flex gap-2 max-w-4xl mx-auto">
                         <input 
                            type="text"
                            value={inputMessage}
                            onChange={(e) => setInputMessage(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleChat()}
                            placeholder="Ask Gemini about this project file..."
                            className="flex-1 bg-slate-800 border-slate-700 border rounded-lg px-4 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                         />
                         <button 
                            onClick={handleChat}
                            disabled={chatLoading || !inputMessage.trim()}
                            className="bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white p-2 rounded-lg transition-colors"
                        >
                             <Send size={20} />
                         </button>
                     </div>
                 </div>
            </div>
        )}
      </div>
    </div>
  );
};

import { AlertTriangle } from 'lucide-react';
