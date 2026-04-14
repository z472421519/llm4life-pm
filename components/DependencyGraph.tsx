
import React from 'react';
import { DependencyGraphData } from '../types';
import { ArrowRight } from 'lucide-react';

interface Props {
    data: DependencyGraphData;
}

const cleanNodeName = (name: string) =>
    name.replace(/ [a-f0-9]{32}\.md$/, '').replace(/\.md$/, '');

export const DependencyGraph: React.FC<Props> = ({ data }) => {
    if (!data.nodes || data.nodes.length === 0) return null;

    // Configuration for layout
    const NODE_WIDTH = 180;
    const NODE_HEIGHT = 60;
    const X_GAP = 250;
    const Y_GAP = 100;
    const PADDING = 50;

    // Group nodes by level
    const levels: Record<number, typeof data.nodes> = {};
    let maxLevel = 0;
    
    data.nodes.forEach(node => {
        const lvl = node.level || 0;
        if (!levels[lvl]) levels[lvl] = [];
        levels[lvl].push(node);
        if (lvl > maxLevel) maxLevel = lvl;
    });

    // Calculate positions
    const nodePositions: Record<string, { x: number, y: number }> = {};
    let maxY = 0;

    Object.keys(levels).forEach(levelStr => {
        const level = parseInt(levelStr);
        const nodesInLevel = levels[level];
        nodesInLevel.forEach((node, index) => {
            // Center vertically based on the column height
            // Simple stack for now
            const x = PADDING + level * X_GAP;
            const y = PADDING + index * Y_GAP;
            nodePositions[node.id] = { x, y };
            if (y > maxY) maxY = y;
        });
    });

    const svgWidth = PADDING * 2 + (maxLevel + 1) * X_GAP;
    const svgHeight = Math.max(400, maxY + NODE_HEIGHT + PADDING);

    return (
        <div className="w-full overflow-x-auto bg-slate-900 rounded-xl border border-slate-800 p-4">
            <div className="mb-4 p-4 bg-slate-800/50 rounded-lg">
                <h3 className="text-sm font-semibold text-blue-400 mb-1">AI Graph Analysis</h3>
                <p className="text-sm text-slate-300">{data.summary}</p>
            </div>

            <div className="relative min-w-[600px]" style={{ width: svgWidth, height: svgHeight }}>
                <svg width={svgWidth} height={svgHeight} className="absolute top-0 left-0 pointer-events-none">
                    <defs>
                        <marker
                            id="arrowhead"
                            markerWidth="10"
                            markerHeight="7"
                            refX="9"
                            refY="3.5"
                            orient="auto"
                        >
                            <polygon points="0 0, 10 3.5, 0 7" fill="#64748b" />
                        </marker>
                    </defs>
                    {data.edges.map((edge, i) => {
                        const start = nodePositions[edge.from];
                        const end = nodePositions[edge.to];
                        if (!start || !end) return null;

                        const startX = start.x + NODE_WIDTH;
                        const startY = start.y + NODE_HEIGHT / 2;
                        const endX = end.x;
                        const endY = end.y + NODE_HEIGHT / 2;

                        // Bezier curve
                        const controlPoint1X = startX + (endX - startX) / 2;
                        const controlPoint1Y = startY;
                        const controlPoint2X = startX + (endX - startX) / 2;
                        const controlPoint2Y = endY;

                        return (
                            <g key={i}>
                                <path
                                    d={`M ${startX} ${startY} C ${controlPoint1X} ${controlPoint1Y}, ${controlPoint2X} ${controlPoint2Y}, ${endX} ${endY}`}
                                    fill="none"
                                    stroke="#475569"
                                    strokeWidth="2"
                                    markerEnd="url(#arrowhead)"
                                />
                            </g>
                        );
                    })}
                </svg>

                {data.nodes.map((node) => {
                    const pos = nodePositions[node.id];
                    if (!pos) return null;
                    return (
                        <div
                            key={node.id}
                            className="absolute flex flex-col justify-center px-4 bg-slate-800 border border-slate-700 rounded-lg shadow-lg hover:border-blue-500 transition-colors cursor-default group"
                            style={{
                                left: pos.x,
                                top: pos.y,
                                width: NODE_WIDTH,
                                height: NODE_HEIGHT,
                            }}
                        >
                            <div className="text-xs font-bold text-slate-500 uppercase mb-1">Level {node.level}</div>
                            <div className="text-sm font-medium text-slate-200 truncate" title={node.name}>
                                {cleanNodeName(node.name).substring(0, 20)}
                            </div>
                            
                            {/* Tooltip */}
                            <div className="absolute left-0 -top-16 w-64 bg-black text-xs text-slate-300 p-2 rounded border border-slate-700 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                                <p className="font-bold text-white mb-1">{node.name}</p>
                                {node.description}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
