'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Tv,
  Code2,
  Activity,
  Network,
  Wrench,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Plus,
  Check,
  FileText,
  Copy,
} from 'lucide-react';
import { AuditReport, BroadcasterId, CreativeSpec, DaypartSlot } from '@/lib/types';
import { buildCompliantVast42 } from '@/lib/vast-parser';
import { TvViewportSimulator } from './TvViewportSimulator';
import { VastInspectorPanel } from './VastInspectorPanel';
import { PodWaterfallDebugger } from './PodWaterfallDebugger';
import { KnowledgeGraphExplorer } from './KnowledgeGraphExplorer';
import { NewCreativeModal } from './NewCreativeModal';

type WorkspaceView = 'compliance' | 'vast' | 'pod' | 'graph';

export const SmartxStudioWorkspace: React.FC = () => {
  const [creatives, setCreatives] = useState<CreativeSpec[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeView, setActiveView] = useState<WorkspaceView>('compliance');
  const [audit, setAudit] = useState<AuditReport | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [geminiEnabled, setGeminiEnabled] = useState(false);
  const [qaReport, setQaReport] = useState<{ creativeId: string; content: string } | null>(null);
  const [generatingReport, setGeneratingReport] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedCreative = creatives.find((c) => c.id === selectedId) || creatives[0];

  const loadCreatives = async (focusId?: string) => {
    const res = await fetch('/api/campaigns');
    const data = await res.json();
    if (data.creatives) {
      setCreatives(data.creatives);
      if (focusId) {
        setSelectedId(focusId);
      } else if (data.creatives.length > 0 && !selectedId) {
        setSelectedId(data.creatives[0].id);
      }
    }
  };

  const evaluateSelected = async (spec: CreativeSpec) => {
    setAuditing(true);
    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creative: spec }),
      });
      const data = await res.json();
      if (data.report) setAudit(data.report);
    } finally {
      setAuditing(false);
    }
  };

  useEffect(() => {
    loadCreatives();
    fetch('/api/report')
      .then((r) => r.json())
      .then((d) => setGeminiEnabled(Boolean(d.enabled)))
      .catch(() => setGeminiEnabled(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedCreative) {
      evaluateSelected(selectedCreative);
      setQaReport((prev) => (prev && prev.creativeId === selectedCreative.id ? prev : null));
    }
  }, [selectedCreative]);

  const generateQaReport = async () => {
    if (!selectedCreative) return;
    setGeneratingReport(true);
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creative: selectedCreative }),
      });
      const data = await res.json();
      if (data.report?.content) {
        setQaReport({ creativeId: selectedCreative.id, content: data.report.content });
      }
    } finally {
      setGeneratingReport(false);
    }
  };

  const patchCreative = async (
    id: string,
    patch: Partial<CreativeSpec>,
    actionLabel?: 'AUTO_PATCHED' | 'MANUAL_EDIT' | 'VAST_UPDATED' | 'APPROVED_FOR_SSAI'
  ) => {
    const res = await fetch('/api/campaigns', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, patch, actionLabel }),
    });
    const data = await res.json();
    if (data.creative) {
      setCreatives((prev) => prev.map((c) => (c.id === id ? data.creative : c)));
    }
  };

  const patchCreativeDebounced = (id: string, patch: Partial<CreativeSpec>) => {
    setCreatives((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      patchCreative(id, patch, 'MANUAL_EDIT');
    }, 240);
  };

  const applyAllAutoFixes = async () => {
    if (!selectedCreative || !audit) return;
    const mergedPatch: Partial<CreativeSpec> = { approvalStatus: 'AUTO_FIX_APPLIED' };
    for (const v of audit.violations) {
      if (v.autoFixable && v.patch) {
        Object.assign(mergedPatch, v.patch);
      }
    }
    await patchCreative(selectedCreative.id, mergedPatch, 'AUTO_PATCHED');
  };

  const approveForSsai = async () => {
    if (!selectedCreative) return;
    await patchCreative(
      selectedCreative.id,
      {
        approvalStatus: 'READY_FOR_SSAI',
        approvedBy: 'AdOps QA Lead',
        lastAuditedAt: new Date().toISOString(),
      },
      'APPROVED_FOR_SSAI'
    );
  };

  const resetDemoQueue = async () => {
    const res = await fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'RESET' }),
    });
    const data = await res.json();
    if (data.creatives) {
      setCreatives(data.creatives);
      setSelectedId(data.creatives[0]?.id || '');
    }
  };

  const fixableCount = audit?.violations.filter((v) => v.autoFixable).length ?? 0;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F4F6F9] text-slate-900">
      {/* Left Queue Sidebar */}
      <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white flex flex-col">
        <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-[#0066CC] flex items-center justify-center font-mono text-xs font-bold text-white tracking-tight">
              sx
            </div>
            <div className="leading-none">
              <span className="text-sm font-bold tracking-tight text-slate-900">smartx</span>
              <span className="text-sm font-normal text-slate-500 ml-1">Studio</span>
            </div>
          </div>

          <button
            onClick={resetDemoQueue}
            title="Reset queue"
            className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Creatives ({creatives.length})
          </span>
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded bg-[#0066CC] text-white hover:bg-[#0052A3] transition-colors"
          >
            <Plus className="w-3 h-3" /> New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
          {creatives.map((item) => {
            const active = selectedCreative?.id === item.id;
            const approved = item.approvalStatus === 'READY_FOR_SSAI';
            return (
              <button
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                  active
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-slate-900'
                    : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold truncate ${
                      active ? 'text-[#004C99]' : 'text-slate-800'
                    }`}
                  >
                    {item.title}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      approved ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    title={approved ? 'Ready for SSAI' : 'Needs QA'}
                  />
                </div>
                <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500 font-mono">
                  <span>
                    {item.broadcasterTarget} ({item.market})
                  </span>
                  <span>
                    {item.loudnessLufs.toFixed(1)} LUFS · {item.durationSec}s
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-14 px-6 border-b border-slate-200 bg-white flex items-center justify-between gap-4">
          <nav className="flex items-center gap-1 h-full">
            {[
              { id: 'compliance', label: 'Compliance', icon: Tv },
              { id: 'vast', label: 'VAST XML', icon: Code2 },
              { id: 'pod', label: 'Ad-Pod', icon: Activity },
              { id: 'graph', label: 'Policy Graph', icon: Network },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveView(tab.id as WorkspaceView)}
                  className={`inline-flex items-center gap-2 px-3.5 h-full text-xs font-medium border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#0066CC] text-[#0066CC]'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {selectedCreative && audit && (
            <div className="flex items-center gap-3 text-xs font-mono">
              <span className="text-slate-500 hidden sm:inline">
                {selectedCreative.id} · {audit.graphContext.jurisdiction}
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700">
                Score{' '}
                <strong
                  className={
                    audit.deterministicScore >= 90 ? 'text-emerald-600' : 'text-amber-600'
                  }
                >
                  {audit.deterministicScore}
                </strong>
                /100
              </span>
            </div>
          )}
        </header>

        {/* Active Workspace Body */}
        <div className="flex-1 p-6 overflow-y-auto">
          {selectedCreative && activeView === 'compliance' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 max-w-[1440px]">
              {/* Left 7 Cols: Viewport + Compact Controls */}
              <div className="xl:col-span-7 space-y-4">
                <TvViewportSimulator creative={selectedCreative} />

                {/* Compact Spec Controls */}
                <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Broadcaster
                      </label>
                      <select
                        value={selectedCreative.broadcasterTarget}
                        onChange={(e) =>
                          patchCreative(
                            selectedCreative.id,
                            {
                              broadcasterTarget: e.target.value as BroadcasterId,
                              approvalStatus: 'PENDING_REVIEW',
                            },
                            'MANUAL_EDIT'
                          )
                        }
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-[#0066CC]"
                      >
                        <option value="RTL+">RTL+ (DE)</option>
                        <option value="VOX">VOX (DE)</option>
                        <option value="ZDF">ZDF (DE Public)</option>
                        <option value="ProSieben">ProSieben (DE)</option>
                        <option value="DAZN_DE">DAZN_DE (DE)</option>
                        <option value="Atresmedia">Atresmedia (ES)</option>
                        <option value="Mediaset">Mediaset (IT)</option>
                        <option value="RTL_NL">RTL_NL (NL)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Daypart
                      </label>
                      <select
                        value={selectedCreative.daypart}
                        onChange={(e) =>
                          patchCreative(
                            selectedCreative.id,
                            {
                              daypart: e.target.value as DaypartSlot,
                              approvalStatus: 'PENDING_REVIEW',
                            },
                            'MANUAL_EDIT'
                          )
                        }
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 font-mono text-[11px] focus:outline-none focus:border-[#0066CC]"
                      >
                        <option value="DAYTIME_12_18">12:00–18:00 Daytime</option>
                        <option value="ACCESS_PRIME_18_20">18:00–20:00 Access Prime</option>
                        <option value="PRIME_TIME_20_23">20:00–23:00 Prime Time</option>
                        <option value="LATE_NIGHT_23_06">23:00–06:00 Late Night</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Ad Label
                      </label>
                      <select
                        value={selectedCreative.disclaimerText}
                        onChange={(e) =>
                          patchCreative(
                            selectedCreative.id,
                            {
                              disclaimerText: e.target.value,
                              approvalStatus: 'PENDING_REVIEW',
                            },
                            'MANUAL_EDIT'
                          )
                        }
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-[#0066CC]"
                      >
                        <option value="Werbung">Werbung (DE)</option>
                        <option value="Werbung · Ab 18 Jahren">Werbung · Ab 18</option>
                        <option value="Publicidad">Publicidad (ES)</option>
                        <option value="Pubblicità">Pubblicità (IT)</option>
                        <option value="Reclame">Reclame (NL)</option>
                        <option value="Ad">Ad</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Loudness ({selectedCreative.loudnessLufs.toFixed(1)} LUFS)
                      </label>
                      <input
                        type="range"
                        min={-28}
                        max={-14}
                        step={0.2}
                        value={selectedCreative.loudnessLufs}
                        onChange={(e) =>
                          patchCreativeDebounced(selectedCreative.id, {
                            loudnessLufs: Number(e.target.value),
                            approvalStatus: 'PENDING_REVIEW',
                          })
                        }
                        className="w-full accent-[#0066CC] mt-1"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Label Size ({selectedCreative.disclaimerFontPx}px)
                      </label>
                      <input
                        type="range"
                        min={12}
                        max={32}
                        step={1}
                        value={selectedCreative.disclaimerFontPx}
                        onChange={(e) =>
                          patchCreativeDebounced(selectedCreative.id, {
                            disclaimerFontPx: Number(e.target.value),
                            approvalStatus: 'PENDING_REVIEW',
                          })
                        }
                        className="w-full accent-[#0066CC] mt-1"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Position
                      </label>
                      <select
                        value={selectedCreative.disclaimerPosition}
                        onChange={(e) =>
                          patchCreative(
                            selectedCreative.id,
                            {
                              disclaimerPosition: e.target.value as CreativeSpec['disclaimerPosition'],
                              approvalStatus: 'PENDING_REVIEW',
                            },
                            'MANUAL_EDIT'
                          )
                        }
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 font-mono text-[11px] focus:outline-none focus:border-[#0066CC]"
                      >
                        <option value="TOP_LEFT">TOP_LEFT</option>
                        <option value="TOP_RIGHT">TOP_RIGHT</option>
                        <option value="BOTTOM_LEFT">BOTTOM_LEFT</option>
                        <option value="BOTTOM_RIGHT">BOTTOM_RIGHT</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Compact Audit Trail */}
                {selectedCreative.auditTrail && selectedCreative.auditTrail.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2">
                    <div className="text-xs font-semibold text-slate-700">Activity Log</div>
                    <div className="divide-y divide-slate-100">
                      {selectedCreative.auditTrail.slice(0, 4).map((entry) => (
                        <div
                          key={entry.id}
                          className="py-1.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="text-slate-700 truncate">{entry.note}</span>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {entry.actor}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Release Gate + Rule Checks */}
              <div className="xl:col-span-5 space-y-4">
                {audit && (
                  <>
                    {/* Release Decision Card */}
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {audit.passedAllBlockers
                              ? 'Ready for SSAI Release'
                              : `${audit.violations.length} Compliance Issue${
                                  audit.violations.length === 1 ? '' : 's'
                                }`}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {audit.graphContext.parentCompany} ·{' '}
                            {audit.graphContext.iabTaxonomyPath.join(' / ')}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          {auditing ? 'Checking...' : audit.graphContext.jurisdiction}
                        </span>
                      </div>

                      {audit.graphContext.historicalPrecedents.length > 0 && (
                        <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
                          <span className="text-slate-500 font-mono text-[10px] uppercase block mb-0.5">
                            Prior Precedent
                          </span>
                          {audit.graphContext.historicalPrecedents[0]}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {fixableCount > 0 && (
                          <button
                            onClick={applyAllAutoFixes}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#0066CC] text-white hover:bg-[#0052A3] transition-colors"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            Auto-Fix ({fixableCount})
                          </button>
                        )}

                        <button
                          onClick={approveForSsai}
                          disabled={!audit.passedAllBlockers}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                            audit.passedAllBlockers
                              ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {selectedCreative.approvalStatus === 'READY_FOR_SSAI'
                            ? 'Approved for SSAI'
                            : 'Approve for SSAI'}
                        </button>

                        {geminiEnabled && (
                          <button
                            onClick={generateQaReport}
                            disabled={generatingReport}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {generatingReport ? 'Generating...' : 'QA Report'}
                          </button>
                        )}
                      </div>

                      {geminiEnabled && qaReport && (
                        <div className="p-3 rounded bg-slate-50 border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-slate-700">
                              QA Incident & Prevention Report
                            </span>
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(qaReport.content);
                                setCopiedReport(true);
                                setTimeout(() => setCopiedReport(false), 1800);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0066CC] hover:underline"
                            >
                              <Copy className="w-3 h-3" />
                              {copiedReport ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                            {qaReport.content}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Rule Violations */}
                    <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700">
                          Broadcast & Policy Checks
                        </span>
                        <button
                          onClick={() => setActiveView('graph')}
                          className="text-xs font-medium text-[#0066CC] hover:underline"
                        >
                          Policy Graph →
                        </button>
                      </div>

                      {audit.violations.length === 0 ? (
                        <div className="p-3.5 rounded bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-800">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>All technical, audio, legal, and VAST checks passed.</span>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
                          {audit.violations.map((v) => (
                            <div
                              key={v.ruleId}
                              className="p-3 rounded bg-slate-50 border border-slate-200 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <AlertCircle
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      v.severity === 'BLOCKER' ? 'text-red-600' : 'text-amber-600'
                                    }`}
                                  />
                                  <span className="text-xs font-semibold text-slate-800 truncate">
                                    {v.title}
                                  </span>
                                </div>
                                {v.autoFixable && v.patch ? (
                                  <button
                                    onClick={() =>
                                      patchCreative(selectedCreative.id, v.patch!, 'AUTO_PATCHED')
                                    }
                                    className="text-xs font-medium text-[#0066CC] hover:underline shrink-0"
                                  >
                                    Fix
                                  </button>
                                ) : (
                                  v.ruleId === 'VAST-42-006' && (
                                    <button
                                      onClick={() => setActiveView('vast')}
                                      className="text-xs font-medium text-[#0066CC] hover:underline shrink-0"
                                    >
                                      Open VAST →
                                    </button>
                                  )
                                )}
                              </div>

                              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                                <span>
                                  {v.ruleId} · Expected: {v.expected}
                                </span>
                                <span className="text-red-600 truncate max-w-[45%]">
                                  {v.actual}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {selectedCreative && activeView === 'vast' && (
            <div className="max-w-[1440px]">
              <VastInspectorPanel
                vastXml={selectedCreative.vastXml}
                broadcaster={selectedCreative.broadcasterTarget}
                onUpdateVast={(xml) =>
                  patchCreative(
                    selectedCreative.id,
                    {
                      vastXml: xml,
                      approvalStatus: 'PENDING_REVIEW',
                    },
                    'VAST_UPDATED'
                  )
                }
                onAutoUpgradeVast={() =>
                  patchCreative(
                    selectedCreative.id,
                    {
                      vastXml: buildCompliantVast42({
                        adId: selectedCreative.id,
                        title: selectedCreative.title,
                        durationSec: selectedCreative.durationSec,
                        universalAdId: selectedCreative.universalAdId,
                      }),
                      approvalStatus: 'AUTO_FIX_APPLIED',
                    },
                    'VAST_UPDATED'
                  )
                }
              />
            </div>
          )}

          {activeView === 'pod' && (
            <div className="max-w-[1440px]">
              <PodWaterfallDebugger approvedCreatives={creatives} />
            </div>
          )}

          {activeView === 'graph' && (
            <div className="max-w-[1440px]">
              <KnowledgeGraphExplorer />
            </div>
          )}
        </div>
      </main>

      <NewCreativeModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => {
          setCreatives((prev) => [created, ...prev]);
          setSelectedId(created.id);
          setActiveView('compliance');
        }}
      />
    </div>
  );
};
