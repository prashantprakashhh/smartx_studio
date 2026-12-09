'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BlastRadiusResult, KgGraphSnapshot, KgNode, KgNodeType } from '@/lib/types';
import { GraphLens } from '@/lib/knowledge-graph';

const TYPE_COLUMN_ORDER: Record<KgNodeType, number> = {
  JURISDICTION: 0,
  HOLDING_COMPANY: 0,
  DEVICE_RUNTIME: 0,
  STATUTE: 1,
  ADVERTISER: 1,
  BROADCASTER: 2,
  DSP: 2,
  AD_FORMAT: 3,
  IAB_CATEGORY: 3,
  VENDOR: 3,
  PRECEDENT: 4,
};

const DEMO_SCENARIOS: Array<{ label: string; nodeId: string; lens: GraphLens }> = [
  { label: 'DoubleVerify TCF Loss', nodeId: 'ven:dv', lens: 'supplychain' },
  { label: 'Legacy DSP Outage', nodeId: 'dsp:agency_wrapper', lens: 'supplychain' },
  { label: 'ZDF MStV §39 Rule', nodeId: 'stat:RSTV_PUBLIC_20', lens: 'policy' },
  { label: 'VW Group Holding', nodeId: 'hc:VW_GROUP', lens: 'taxonomy' },
];

export const KnowledgeGraphExplorer: React.FC = () => {
  const [lens, setLens] = useState<GraphLens>('policy');
  const [snapshot, setSnapshot] = useState<KgGraphSnapshot | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [impact, setImpact] = useState<BlastRadiusResult | null>(null);
  const [loadingImpact, setLoadingImpact] = useState(false);

  const loadSnapshot = async (nextLens: GraphLens) => {
    const res = await fetch(`/api/graph?lens=${nextLens}`);
    const data = await res.json();
    if (data.snapshot) setSnapshot(data.snapshot);
  };

  const runBlastRadius = async (nodeId: string) => {
    setSelectedNodeId(nodeId);
    setLoadingImpact(true);
    try {
      const res = await fetch('/api/graph', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'BLAST_RADIUS', nodeId }),
      });
      const data = await res.json();
      if (data.impact) setImpact(data.impact);
    } finally {
      setLoadingImpact(false);
    }
  };

  useEffect(() => {
    loadSnapshot(lens);
  }, [lens]);

  const layout = useMemo(() => {
    if (!snapshot) {
      return {
        positions: new Map<string, { x: number; y: number }>(),
        width: 920,
        height: 480,
      };
    }

    const cols = new Map<number, KgNode[]>();
    for (const node of snapshot.nodes) {
      const colIdx = TYPE_COLUMN_ORDER[node.type] ?? 2;
      const list = cols.get(colIdx) ?? [];
      list.push(node);
      cols.set(colIdx, list);
    }

    const sortedColKeys = Array.from(cols.keys()).sort((a, b) => a - b);
    const maxRows = Math.max(1, ...Array.from(cols.values()).map((c) => c.length));
    const width = Math.max(920, sortedColKeys.length * 220);
    const height = Math.max(460, maxRows * 70 + 70);

    const positions = new Map<string, { x: number; y: number }>();
    sortedColKeys.forEach((colKey, idx) => {
      const colNodes = cols.get(colKey) ?? [];
      const x =
        sortedColKeys.length === 1
          ? width / 2
          : 110 + (idx * (width - 220)) / Math.max(1, sortedColKeys.length - 1);
      const stepY = (height - 80) / Math.max(1, colNodes.length);
      colNodes.forEach((node, rowIdx) => {
        positions.set(node.id, { x, y: 45 + stepY * rowIdx + stepY / 2 });
      });
    });

    return { positions, width, height };
  }, [snapshot]);

  const impactedNodeSet = useMemo(() => new Set(impact?.impactedNodeIds ?? []), [impact]);
  const impactedEdgeSet = useMemo(() => new Set(impact?.impactedEdgeIds ?? []), [impact]);

  return (
    <div className="space-y-5">
      {/* Top Filter & Impact Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'policy', label: 'Policies' },
              { id: 'taxonomy', label: 'Taxonomy' },
              { id: 'supplychain', label: 'Supply Chain' },
              { id: 'devices', label: 'Devices' },
              { id: 'all', label: 'All' },
            ] as Array<{ id: GraphLens; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setLens(item.id)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                lens === item.id
                  ? 'bg-[#0066CC] text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 mr-1">Simulate impact:</span>
          {DEMO_SCENARIOS.map((sc) => (
            <button
              key={sc.nodeId}
              onClick={() => {
                setLens(sc.lens);
                runBlastRadius(sc.nodeId);
              }}
              className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                selectedNodeId === sc.nodeId
                  ? 'bg-red-50 border-red-300 text-red-700 font-medium'
                  : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
              }`}
            >
              {sc.label}
            </button>
          ))}
          {impact && (
            <button
              onClick={() => {
                setImpact(null);
                setSelectedNodeId(null);
              }}
              className="text-xs text-[#0066CC] hover:underline ml-1"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Graph Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-600">
            <span>Click any node to trace downstream impact</span>
            {snapshot && (
              <span className="font-mono text-[11px] text-slate-500">
                {snapshot.stats.totalNodes} nodes · {snapshot.stats.totalEdges} edges
              </span>
            )}
          </div>

          <div className="p-3 bg-[#F8FAFC] overflow-x-auto">
            {snapshot && (
              <svg
                viewBox={`0 0 ${layout.width} ${layout.height}`}
                className="w-full h-auto min-h-[450px]"
              >
                <defs>
                  <marker
                    id="arrow-neutral"
                    viewBox="0 0 10 10"
                    refX="10"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#94a3b8" />
                  </marker>
                  <marker
                    id="arrow-alert"
                    viewBox="0 0 10 10"
                    refX="10"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#dc2626" />
                  </marker>
                </defs>

                {snapshot.edges.map((edge) => {
                  const src = layout.positions.get(edge.source);
                  const tgt = layout.positions.get(edge.target);
                  if (!src || !tgt) return null;

                  const isImpacted = impactedEdgeSet.has(edge.id);
                  const dimmed = Boolean(impact) && !isImpacted;
                  const midX = (src.x + tgt.x) / 2;
                  const midY = (src.y + tgt.y) / 2;

                  return (
                    <g key={edge.id} opacity={dimmed ? 0.16 : 0.9}>
                      <path
                        d={`M ${src.x} ${src.y} Q ${midX} ${midY - 10} ${tgt.x} ${tgt.y}`}
                        fill="none"
                        stroke={isImpacted ? '#dc2626' : '#cbd5e1'}
                        strokeWidth={isImpacted ? 1.8 : 1.2}
                        strokeDasharray={edge.relation === 'INCOMPATIBLE_WITH' ? '4 3' : undefined}
                        markerEnd={isImpacted ? 'url(#arrow-alert)' : 'url(#arrow-neutral)'}
                      />
                    </g>
                  );
                })}

                {snapshot.nodes.map((node) => {
                  const pos = layout.positions.get(node.id);
                  if (!pos) return null;

                  const isOrigin = selectedNodeId === node.id;
                  const isImpacted = impactedNodeSet.has(node.id);
                  const dimmed = Boolean(impact) && !isImpacted;

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${pos.x}, ${pos.y})`}
                      onClick={() => runBlastRadius(node.id)}
                      className="cursor-pointer"
                      opacity={dimmed ? 0.25 : 1}
                    >
                      <rect
                        x={-76}
                        y={-20}
                        width={152}
                        height={40}
                        rx={6}
                        fill={isOrigin ? '#fef2f2' : isImpacted ? '#fffbeb' : '#ffffff'}
                        stroke={isOrigin ? '#dc2626' : isImpacted ? '#d97706' : '#cbd5e1'}
                        strokeWidth={isOrigin || isImpacted ? 1.6 : 1}
                      />
                      <text
                        x={0}
                        y={-4}
                        textAnchor="middle"
                        fontSize="7.5"
                        fill="#64748b"
                        className="font-mono uppercase tracking-wider"
                      >
                        {node.type.replace('_', ' ')}
                      </text>
                      <text
                        x={0}
                        y={10}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight={600}
                        fill="#0f172a"
                      >
                        {node.label.length > 21 ? `${node.label.slice(0, 20)}…` : node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>

        {/* Right 4 Cols: Impact Summary */}
        <div className="xl:col-span-4">
          {!impact ? (
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm text-xs text-slate-600 space-y-2">
              <div className="text-sm font-semibold text-slate-900">Impact Inspector</div>
              <p className="leading-relaxed">
                Select any node in the graph or choose a scenario above to inspect affected
                broadcasters, live creatives, and mitigation steps.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-4">
              <div>
                <div className="text-[11px] font-mono text-slate-500">
                  {loadingImpact ? 'Computing...' : impact.originNode.type}
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {impact.originNode.label}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">NODES</div>
                  <div className="text-slate-900 font-semibold mt-0.5">
                    {impact.impactedNodeIds.length}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">CREATIVES</div>
                  <div className="text-slate-900 font-semibold mt-0.5">
                    {impact.impactedCreatives.length}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-red-50 border border-red-200">
                  <div className="text-[10px] text-red-600">AT RISK</div>
                  <div className="text-red-700 font-semibold mt-0.5">
                    ~{impact.estimatedAtRiskRevenuePct}%
                  </div>
                </div>
              </div>

              {impact.impactedCreatives.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">Affected Creatives</div>
                  <div className="divide-y divide-slate-100 max-h-44 overflow-y-auto">
                    {impact.impactedCreatives.map((c) => (
                      <div key={c.id} className="py-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-800 font-medium truncate">{c.title}</span>
                          <span className="font-mono text-[11px] text-slate-500 ml-2 shrink-0">
                            {c.broadcaster}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{c.reason}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">Mitigation</div>
                <p className="leading-relaxed">{impact.mitigationPlan}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
