'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, XCircle, Plus } from 'lucide-react';
import { INITIAL_POD_CANDIDATES } from '@/lib/seed-data';
import {
  BidderCandidate,
  CompetitiveSeparationMode,
  CreativeSpec,
  PodOptimizationStrategy,
  PodSimulationResult,
} from '@/lib/types';

interface Props {
  approvedCreatives?: CreativeSpec[];
}

export const PodWaterfallDebugger: React.FC<Props> = ({ approvedCreatives = [] }) => {
  const [broadcaster, setBroadcaster] = useState('RTL+');
  const [deviceType, setDeviceType] = useState<
    'HbbTV_2_0_4' | 'Samsung_Tizen_CTV' | 'Apple_tvOS' | 'Web_OTT'
  >('HbbTV_2_0_4');
  const [podMaxDurationSec, setPodMaxDurationSec] = useState(75);
  const [maxSlots] = useState(3);
  const [timeoutBudgetMs, setTimeoutBudgetMs] = useState(120);
  const [floorCpmEur, setFloorCpmEur] = useState(15.0);
  const [separationMode, setSeparationMode] =
    useState<CompetitiveSeparationMode>('IAB_PARENT_CATEGORY');
  const [optimizationStrategy, setOptimizationStrategy] =
    useState<PodOptimizationStrategy>('YIELD_OPTIMIZED_DP');
  const [includeQaQueue, setIncludeQaQueue] = useState(true);
  const [baseCandidates, setBaseCandidates] = useState<BidderCandidate[]>(INITIAL_POD_CANDIDATES);
  const [result, setResult] = useState<PodSimulationResult | null>(null);

  const mergedCandidates = useMemo(() => {
    if (!includeQaQueue) return baseCandidates;
    const existingAdvertisers = new Set(baseCandidates.map((c) => c.advertiser.toLowerCase()));
    const queueBids: BidderCandidate[] = approvedCreatives
      .filter((c) => c.approvalStatus === 'READY_FOR_SSAI')
      .filter((c) => !existingAdvertisers.has(c.advertiser.toLowerCase()))
      .map((c, idx) => ({
        id: `QA-${c.id}`,
        demandSource: `QA Approved (${c.broadcasterTarget})`,
        dealType: 'FIRST_PARTY_DME',
        advertiser: c.advertiser,
        parentCompany: c.parentCompany,
        category: c.category,
        cpmEur: 30.5 + idx * 1.2,
        durationSec: c.durationSec,
        latencyMs: 32,
        frequencyCapOk: true,
        vastValid: true,
        brandSafe: true,
        fromQaQueue: true,
      }));
    return [...queueBids, ...baseCandidates];
  }, [baseCandidates, approvedCreatives, includeQaQueue]);

  useEffect(() => {
    const runSimulation = async () => {
      const res = await fetch('/api/pod/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          broadcaster,
          deviceType,
          podMaxDurationSec,
          maxSlots,
          timeoutBudgetMs,
          floorCpmEur,
          enforceCompetitiveSeparation: separationMode !== 'OFF',
          separationMode,
          optimizationStrategy,
          candidates: mergedCandidates,
        }),
      });
      const data = await res.json();
      if (data.result) setResult(data.result);
    };
    runSimulation();
  }, [
    broadcaster,
    deviceType,
    podMaxDurationSec,
    maxSlots,
    timeoutBudgetMs,
    floorCpmEur,
    separationMode,
    optimizationStrategy,
    mergedCandidates,
  ]);

  const toggleCandidateValid = (id: string, field: 'frequencyCapOk' | 'vastValid') => {
    setBaseCandidates((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: !c[field] } : c))
    );
  };

  const injectVwHoldingBid = () => {
    const nextIdx = baseCandidates.length + 1;
    setBaseCandidates((prev) => [
      ...prev,
      {
        id: `BID-0${nextIdx}`,
        demandSource: 'smartx PMP Automotive',
        dealType: 'PMP_DEAL',
        advertiser: 'Volkswagen AG',
        parentCompany: 'Volkswagen Group',
        category: 'AUTOMOTIVE_EV',
        cpmEur: 33.2,
        durationSec: 20,
        latencyMs: 41,
        frequencyCapOk: true,
        vastValid: true,
        brandSafe: true,
      },
    ]);
  };

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800">
            OpenRTB 2.6 Ad-Pod Parameters
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIncludeQaQueue((v) => !v)}
              className={`px-2.5 py-1 rounded text-xs border font-medium transition-colors ${
                includeQaQueue
                  ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0052A3]'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              QA Queue Sync: {includeQaQueue ? 'On' : 'Off'}
            </button>
            <button
              onClick={injectVwHoldingBid}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3 h-3" /> Add VW Bid
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Broadcaster</label>
            <select
              value={broadcaster}
              onChange={(e) => setBroadcaster(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-[#0066CC]"
            >
              <option>RTL+</option>
              <option>VOX</option>
              <option>ZDF</option>
              <option>ProSieben</option>
              <option>Atresmedia</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Device</label>
            <select
              value={deviceType}
              onChange={(e) => setDeviceType(e.target.value as typeof deviceType)}
              className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-[#0066CC]"
            >
              <option value="HbbTV_2_0_4">HbbTV 2.0.4</option>
              <option value="Samsung_Tizen_CTV">Samsung Tizen</option>
              <option value="Apple_tvOS">Apple tvOS</option>
              <option value="Web_OTT">Web OTT</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Pod ({podMaxDurationSec}s)
            </label>
            <input
              type="range"
              min={30}
              max={120}
              step={5}
              value={podMaxDurationSec}
              onChange={(e) => setPodMaxDurationSec(Number(e.target.value))}
              className="w-full accent-[#0066CC] mt-1.5"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Timeout ({timeoutBudgetMs}ms)
            </label>
            <input
              type="range"
              min={50}
              max={200}
              step={10}
              value={timeoutBudgetMs}
              onChange={(e) => setTimeoutBudgetMs(Number(e.target.value))}
              className="w-full accent-[#0066CC] mt-1.5"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Floor (€{floorCpmEur.toFixed(0)})
            </label>
            <input
              type="range"
              min={5}
              max={32}
              step={1}
              value={floorCpmEur}
              onChange={(e) => setFloorCpmEur(Number(e.target.value))}
              className="w-full accent-[#0066CC] mt-1.5"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Separation</label>
            <select
              value={separationMode}
              onChange={(e) => setSeparationMode(e.target.value as CompetitiveSeparationMode)}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-800 focus:outline-none focus:border-[#0066CC]"
            >
              <option value="HOLDING_COMPANY">Holding + Sector</option>
              <option value="IAB_PARENT_CATEGORY">IAB Parent Sector</option>
              <option value="EXACT_CATEGORY">Exact Category</option>
              <option value="OFF">Off</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Packing</label>
            <select
              value={optimizationStrategy}
              onChange={(e) => setOptimizationStrategy(e.target.value as PodOptimizationStrategy)}
              className="w-full bg-white border border-[#0066CC] rounded px-2 py-1.5 text-[#0052A3] font-medium focus:outline-none"
            >
              <option value="YIELD_OPTIMIZED_DP">Yield-Optimized DP</option>
              <option value="GREEDY_PRIORITY">Greedy Waterfall</option>
            </select>
          </div>
        </div>
      </div>

      {result && (
        <>
          {/* Stitched Timeline */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Stitched Pod ({result.totalFilledDurationSec}s / {podMaxDurationSec}s ·{' '}
                {result.fillRatePct}% Fill)
              </span>
              <div className="flex items-center gap-4 font-mono">
                <span className="text-slate-900 font-semibold">
                  €{result.projectedRevenueEurPer1k.toFixed(2)} eCPM
                </span>
                {result.yieldUpliftEurPer1k > 0 && (
                  <span className="text-emerald-600 font-medium">
                    +€{result.yieldUpliftEurPer1k.toFixed(2)} vs Greedy
                  </span>
                )}
                <span className="text-slate-500">{result.avgDecisionLatencyMs}ms avg</span>
              </div>
            </div>

            <div className="w-full h-11 rounded bg-slate-100 border border-slate-200 p-1 flex gap-1.5">
              {result.selectedSpots.map((spot) => {
                const widthPct = Math.max(12, (spot.durationSec / podMaxDurationSec) * 100);
                return (
                  <div
                    key={spot.id}
                    style={{ width: `${widthPct}%` }}
                    className="h-full rounded bg-[#EFF6FF] border border-[#93C5FD] px-2.5 flex items-center justify-between overflow-hidden"
                  >
                    <span className="text-xs font-semibold text-[#004C99] truncate">
                      {spot.advertiser}
                    </span>
                    <span className="text-[11px] font-mono text-[#0066CC] ml-2 shrink-0">
                      {spot.durationSec}s · €{spot.cpmEur.toFixed(0)}
                    </span>
                  </div>
                );
              })}
              {result.totalFilledDurationSec < podMaxDurationSec && (
                <div className="flex-1 h-full rounded border border-dashed border-slate-300 flex items-center justify-center text-[11px] font-mono text-slate-400">
                  {podMaxDurationSec - result.totalFilledDurationSec}s open
                </div>
              )}
            </div>
          </div>

          {/* Waterfall Table */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500 font-semibold">
                    <th className="py-2.5 px-4">Advertiser</th>
                    <th className="py-2.5 px-3">Deal</th>
                    <th className="py-2.5 px-3">CPM</th>
                    <th className="py-2.5 px-3">Dur</th>
                    <th className="py-2.5 px-3">Latency</th>
                    <th className="py-2.5 px-3">Freq</th>
                    <th className="py-2.5 px-3">VAST</th>
                    <th className="py-2.5 px-4">Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...result.selectedSpots, ...result.droppedSpots].map((bid) => {
                    const won = bid.status === 'SELECTED';
                    return (
                      <tr key={bid.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">{bid.advertiser}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{bid.category}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {bid.dealType}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                          €{bid.cpmEur.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">{bid.durationSec}s</td>
                        <td
                          className={`py-2.5 px-3 font-mono ${
                            bid.latencyMs > timeoutBudgetMs ? 'text-red-600 font-medium' : 'text-slate-600'
                          }`}
                        >
                          {bid.latencyMs}ms
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => toggleCandidateValid(bid.id, 'frequencyCapOk')}
                            disabled={bid.fromQaQueue}
                            className={`text-[11px] font-mono font-medium ${
                              bid.frequencyCapOk ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {bid.frequencyCapOk ? 'OK' : 'Capped'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => toggleCandidateValid(bid.id, 'vastValid')}
                            disabled={bid.fromQaQueue}
                            className={`text-[11px] font-mono font-medium ${
                              bid.vastValid ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {bid.vastValid ? 'Valid' : 'Invalid'}
                          </button>
                        </td>
                        <td className="py-2.5 px-4">
                          {won ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-mono text-[11px] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                            </span>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 text-red-600 font-mono text-[11px] font-medium">
                                <XCircle className="w-3.5 h-3.5" /> {bid.status}
                              </span>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {bid.conflictGraphPath || bid.dropReason}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
