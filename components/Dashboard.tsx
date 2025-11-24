
import React, { useMemo } from 'react';
import { FileNode, ProjectData } from '../types';
import { parseAllProjects } from '../services/templateParser';
import { 
    PieChart, Pie, Cell, Tooltip, ResponsiveContainer, 
    BarChart, Bar, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { 
    Briefcase, Calendar, CheckCircle, 
    Clock, AlertCircle, User, ArrowRight 
} from 'lucide-react';

interface DashboardProps {
  root: FileNode;
}

export const Dashboard: React.FC<DashboardProps> = ({ root }) => {
  // 1. Parse all files locally without API
  const projects = useMemo(() => parseAllProjects(root), [root]);

  // 2. Aggregate Data for Charts
  const statusStats = useMemo(() => {
      let done = 0;
      let pending = 0;
      let inProgress = 0;

      projects.forEach(p => {
          p.tasks.forEach(t => {
              const s = t.status.toLowerCase();
              if (s.includes('done') || s.includes('完成')) done++;
              else if (s.includes('pending')) pending++;
              else inProgress++;
          });
      });

      return [
          { name: 'Done', value: done, color: '#10b981' },
          { name: 'In Progress', value: inProgress, color: '#3b82f6' },
          { name: 'Pending', value: pending, color: '#64748b' }
      ];
  }, [projects]);

  const upcomingMilestones = useMemo(() => {
      let all: { project: string, name: string, date: string, status: string }[] = [];
      projects.forEach(p => {
          p.milestones.forEach(m => {
             if (!m.status.toLowerCase().includes('done')) {
                 all.push({ ...m, project: p.projectName });
             }
          });
      });
      // Simple date sort string comparison (YYYY-MM-DD or MM.DD)
      return all.sort((a, b) => a.date.localeCompare(b.date));
  }, [projects]);

  return (
    <div className="h-full overflow-y-auto bg-slate-950 p-8 custom-scrollbar">
      <div className="max-w-7xl mx-auto space-y-8">
        
        <div className="flex items-center justify-between">
            <div>
                <h1 className="text-3xl font-bold text-white mb-2">Project Portfolio</h1>
                <p className="text-slate-400">
                    Tracking {projects.length} projects from local repository
                </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 px-4 py-2 rounded-lg">
                <span className="text-sm text-slate-400">Local Mode Active</span>
            </div>
        </div>

        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                <div className="flex items-center gap-3 mb-2">
                    <Briefcase className="text-blue-500" size={20} />
                    <h3 className="text-slate-400 font-medium">Active Projects</h3>
                </div>
                <p className="text-3xl font-bold text-white">{projects.length}</p>
            </div>
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                <div className="flex items-center gap-3 mb-2">
                    <CheckCircle className="text-emerald-500" size={20} />
                    <h3 className="text-slate-400 font-medium">Tasks Completed</h3>
                </div>
                <p className="text-3xl font-bold text-white">{statusStats.find(s => s.name === 'Done')?.value || 0}</p>
            </div>
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                 <div className="flex items-center gap-3 mb-2">
                    <Clock className="text-yellow-500" size={20} />
                    <h3 className="text-slate-400 font-medium">In Progress</h3>
                </div>
                <p className="text-3xl font-bold text-white">{statusStats.find(s => s.name === 'In Progress')?.value || 0}</p>
            </div>
            <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                 <div className="flex items-center gap-3 mb-2">
                    <AlertCircle className="text-slate-500" size={20} />
                    <h3 className="text-slate-400 font-medium">Next Milestones</h3>
                </div>
                <p className="text-3xl font-bold text-white">{upcomingMilestones.length}</p>
            </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Left Col: Project Cards */}
            <div className="lg:col-span-2 space-y-6">
                <h3 className="text-lg font-semibold text-white">Project Status</h3>
                <div className="grid grid-cols-1 gap-4">
                    {projects.map((project) => (
                        <div key={project.fileId} className="bg-slate-900 rounded-xl border border-slate-800 p-6 hover:border-blue-500/30 transition-all group">
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <h4 className="text-lg font-bold text-blue-100 group-hover:text-blue-400 transition-colors">
                                        {project.projectName}
                                    </h4>
                                    <div className="flex items-center gap-4 mt-1 text-sm text-slate-500">
                                        <span className="flex items-center gap-1"><User size={12}/> {project.owner}</span>
                                        <span className="bg-slate-800 px-2 py-0.5 rounded text-xs border border-slate-700">{project.type}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-2xl font-bold text-white">{project.progress}%</div>
                                    <div className="text-xs text-slate-500">Overall Progress</div>
                                </div>
                            </div>
                            
                            {/* Progress Bar */}
                            <div className="w-full bg-slate-800 rounded-full h-2 mb-4 overflow-hidden">
                                <div 
                                    className="bg-blue-600 h-2 rounded-full transition-all duration-500" 
                                    style={{ width: `${project.progress}%` }}
                                ></div>
                            </div>

                            {/* Next Steps Snippet */}
                            {project.nextSteps.length > 0 && (
                                <div className="bg-slate-950/50 rounded-lg p-3 border border-slate-800/50">
                                    <p className="text-xs text-slate-500 font-bold mb-1 uppercase">Next Actions</p>
                                    <ul className="space-y-1">
                                        {project.nextSteps.slice(0, project.nextSteps.length).map((step, i) => (
                                            <li key={i} className="text-sm text-slate-300 flex items-center gap-2 truncate">
                                                <ArrowRight size={12} className="text-blue-500" />
                                                {step}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Right Col: Charts & Milestones */}
            <div className="space-y-8">
                
                {/* Task Distribution Chart */}
                <div className="bg-slate-900 p-6 rounded-xl border border-slate-800">
                    <h3 className="text-lg font-semibold text-white mb-4">Global Task Status</h3>
                    <div className="h-48">
                         <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={statusStats}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={40}
                                    outerRadius={60}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {statusStats.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                                    ))}
                                </Pie>
                                <Tooltip 
                                    contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', color: '#f8fafc' }}
                                    itemStyle={{ color: '#f8fafc' }}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-3 flex-wrap mt-2">
                        {statusStats.map((entry, i) => (
                            <div key={i} className="flex items-center gap-1 text-xs text-slate-400">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></span>
                                {entry.name} ({entry.value})
                            </div>
                        ))}
                    </div>
                </div>

                {/* Upcoming Milestones */}
                <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 flex flex-col h-[400px]">
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <Calendar size={18} className="text-purple-400"/>
                        Upcoming Milestones
                    </h3>
                    <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                        {upcomingMilestones.length === 0 ? (
                            <p className="text-slate-500 text-sm">No pending milestones found.</p>
                        ) : (
                            upcomingMilestones.map((m, i) => (
                                <div key={i} className="relative pl-4 border-l-2 border-slate-800 pb-1">
                                    <div className="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-slate-700 border-2 border-slate-900"></div>
                                    <div className="text-xs text-slate-500 font-mono mb-0.5">{m.date}</div>
                                    <div className="text-sm font-medium text-slate-200">{m.name}</div>
                                    <div className="text-xs text-blue-400 mt-0.5">{m.project}</div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

            </div>
        </div>

      </div>
    </div>
  );
};
