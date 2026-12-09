import {
  BidderCandidate,
  CompetitiveSeparationMode,
  PodOptimizationStrategy,
  PodSimulationRequest,
  PodSimulationResult,
} from './types';
import { knowledgeGraph } from './knowledge-graph';

const DEAL_PRIORITY: Record<BidderCandidate['dealType'], number> = {
  PG_DIRECT: 4,
  FIRST_PARTY_DME: 3,
  PMP_DEAL: 2,
  OPEN_RTB_2_6: 1,
};

function runGreedyPack(
  eligible: BidderCandidate[],
  req: PodSimulationRequest,
  separationMode: CompetitiveSeparationMode
): { selected: BidderCandidate[]; dropped: BidderCandidate[] } {
  const sorted = [...eligible].sort((a, b) => {
    const prioDiff = DEAL_PRIORITY[b.dealType] - DEAL_PRIORITY[a.dealType];
    if (prioDiff !== 0) return prioDiff;
    return b.cpmEur - a.cpmEur;
  });

  const selected: BidderCandidate[] = [];
  const dropped: BidderCandidate[] = [];
  let usedDuration = 0;

  for (const bid of sorted) {
    const conflict = knowledgeGraph.checkCompetitiveConflict(bid, selected, separationMode);
    if (conflict.conflict) {
      dropped.push({
        ...bid,
        status: 'DROPPED_COMPETITIVE_SEPARATION',
        dropReason: conflict.reason,
        conflictGraphPath: conflict.graphPath,
      });
      continue;
    }

    if (
      selected.length >= req.maxSlots ||
      usedDuration + bid.durationSec > req.podMaxDurationSec
    ) {
      dropped.push({
        ...bid,
        status: 'DROPPED_POD_DURATION',
        dropReason: `Exceeds remaining pod capacity (${req.podMaxDurationSec - usedDuration}s left, max ${req.maxSlots} slots)`,
      });
      continue;
    }

    selected.push({ ...bid, status: 'SELECTED' });
    usedDuration += bid.durationSec;
  }

  return { selected, dropped };
}

function runYieldOptimizedPack(
  eligible: BidderCandidate[],
  req: PodSimulationRequest,
  separationMode: CompetitiveSeparationMode
): { selected: BidderCandidate[]; dropped: BidderCandidate[] } {
  // Exact branch-and-bound search over eligible candidates (fast for pod auctions <= 25 bids)
  // Guarantees maximum total pod eCPM while respecting slot count, duration budget, and KG separation.
  const ordered = [...eligible].sort((a, b) => {
    // PG_DIRECT gets slight priority weight so guaranteed deals aren't starved on ties
    const scoreA = a.cpmEur + (a.dealType === 'PG_DIRECT' ? 2 : 0);
    const scoreB = b.cpmEur + (b.dealType === 'PG_DIRECT' ? 2 : 0);
    return scoreB - scoreA;
  });

  let bestCombo: BidderCandidate[] = [];
  let bestRevenue = -1;
  let bestDuration = -1;

  const current: BidderCandidate[] = [];

  function dfs(index: number, usedDur: number, currentRev: number) {
    if (
      currentRev > bestRevenue ||
      (Math.abs(currentRev - bestRevenue) < 0.001 && usedDur > bestDuration)
    ) {
      bestRevenue = currentRev;
      bestDuration = usedDur;
      bestCombo = [...current];
    }

    if (index >= ordered.length || current.length >= req.maxSlots) return;

    // Upper-bound pruning
    let maxPossibleAdd = 0;
    let slotsLeft = req.maxSlots - current.length;
    for (let i = index; i < ordered.length && slotsLeft > 0; i++) {
      maxPossibleAdd += ordered[i].cpmEur;
      slotsLeft--;
    }
    if (currentRev + maxPossibleAdd < bestRevenue - 0.001) return;

    for (let i = index; i < ordered.length; i++) {
      const cand = ordered[i];
      if (usedDur + cand.durationSec > req.podMaxDurationSec) continue;
      const conflict = knowledgeGraph.checkCompetitiveConflict(cand, current, separationMode);
      if (conflict.conflict) continue;

      current.push(cand);
      dfs(i + 1, usedDur + cand.durationSec, currentRev + cand.cpmEur);
      current.pop();
    }
  }

  dfs(0, 0, 0);

  const selectedIds = new Set(bestCombo.map((b) => b.id));
  const selected = bestCombo.map((b) => ({ ...b, status: 'SELECTED' as const }));
  const usedDur = selected.reduce((sum, s) => sum + s.durationSec, 0);

  const dropped: BidderCandidate[] = [];
  for (const bid of ordered) {
    if (selectedIds.has(bid.id)) continue;
    const conflict = knowledgeGraph.checkCompetitiveConflict(bid, selected, separationMode);
    if (conflict.conflict) {
      dropped.push({
        ...bid,
        status: 'DROPPED_COMPETITIVE_SEPARATION',
        dropReason: conflict.reason,
        conflictGraphPath: conflict.graphPath,
      });
    } else if (
      selected.length >= req.maxSlots ||
      usedDur + bid.durationSec > req.podMaxDurationSec
    ) {
      dropped.push({
        ...bid,
        status: 'DROPPED_POD_DURATION',
        dropReason: `Out-packed by higher-yield pod combination (${req.podMaxDurationSec - usedDur}s left, max ${req.maxSlots} slots)`,
      });
    } else {
      dropped.push({
        ...bid,
        status: 'OUTBID',
        dropReason: 'Outbid by higher-yielding pod combination',
      });
    }
  }

  return { selected, dropped };
}

/**
 * Simulates smartx OpenRTB 2.6 Dynamic Ad-Pod Decisioning with Knowledge Graph
 * taxonomy/holding-company separation and optional Yield-Optimized DP packing.
 */
export function simulateAdPodAuction(req: PodSimulationRequest): PodSimulationResult {
  const separationMode: CompetitiveSeparationMode =
    req.separationMode ?? (req.enforceCompetitiveSeparation ? 'IAB_PARENT_CATEGORY' : 'OFF');
  const optimizationStrategy: PodOptimizationStrategy =
    req.optimizationStrategy ?? 'GREEDY_PRIORITY';

  const preFilteredDropped: BidderCandidate[] = [];
  const eligible: BidderCandidate[] = [];

  for (const bid of req.candidates) {
    if (bid.latencyMs > req.timeoutBudgetMs) {
      preFilteredDropped.push({
        ...bid,
        status: 'DROPPED_TIMEOUT',
        dropReason: `Auction latency ${bid.latencyMs}ms exceeded ${req.timeoutBudgetMs}ms CTV timeout`,
      });
      continue;
    }

    if (!bid.vastValid || !bid.brandSafe) {
      preFilteredDropped.push({
        ...bid,
        status: 'DROPPED_VAST_ERROR',
        dropReason: !bid.vastValid
          ? 'VAST wrapper validation failed pre-stitch check'
          : 'Blocked by broadcaster brand-safety policy',
      });
      continue;
    }

    if (!bid.frequencyCapOk) {
      preFilteredDropped.push({
        ...bid,
        status: 'DROPPED_FREQ_CAP',
        dropReason: 'Household frequency cap (3/24h) already reached in DME',
      });
      continue;
    }

    if (bid.cpmEur < req.floorCpmEur) {
      preFilteredDropped.push({
        ...bid,
        status: 'OUTBID',
        dropReason: `Bid €${bid.cpmEur.toFixed(2)} below broadcaster floor €${req.floorCpmEur.toFixed(2)}`,
      });
      continue;
    }

    if (req.minCpmPerSecEur && bid.cpmEur / Math.max(1, bid.durationSec) < req.minCpmPerSecEur) {
      preFilteredDropped.push({
        ...bid,
        status: 'OUTBID',
        dropReason: `€${(bid.cpmEur / bid.durationSec).toFixed(2)}/s below OpenRTB 2.6 mincpmpersec (€${req.minCpmPerSecEur.toFixed(2)}/s)`,
      });
      continue;
    }

    eligible.push(bid);
  }

  const greedyOutcome = runGreedyPack(eligible, req, separationMode);
  const greedyBaselineRevenueEurPer1k = greedyOutcome.selected.reduce((sum, s) => sum + s.cpmEur, 0);

  const activeOutcome =
    optimizationStrategy === 'YIELD_OPTIMIZED_DP'
      ? runYieldOptimizedPack(eligible, req, separationMode)
      : greedyOutcome;

  const selectedSpots = activeOutcome.selected;
  const droppedSpots = [...preFilteredDropped, ...activeOutcome.dropped];

  const usedDuration = selectedSpots.reduce((sum, s) => sum + s.durationSec, 0);
  const fillRatePct =
    req.podMaxDurationSec > 0
      ? Math.round((usedDuration / req.podMaxDurationSec) * 1000) / 10
      : 0;

  const projectedRevenueEurPer1k = selectedSpots.reduce((sum, s) => sum + s.cpmEur, 0);
  const yieldUpliftEurPer1k =
    Math.round((projectedRevenueEurPer1k - greedyBaselineRevenueEurPer1k) * 100) / 100;

  const avgDecisionLatencyMs =
    selectedSpots.length > 0
      ? Math.round(
          selectedSpots.reduce((sum, s) => sum + s.latencyMs, 0) / selectedSpots.length
        )
      : 0;

  const topDrop = droppedSpots[0];
  const upliftText =
    yieldUpliftEurPer1k > 0
      ? ` Yield-Optimized DP recovered +€${yieldUpliftEurPer1k.toFixed(2)} eCPM vs greedy waterfall.`
      : '';

  const rootCauseSummary =
    droppedSpots.length === 0
      ? `100% clean auction on ${req.broadcaster} (${req.deviceType}): ${selectedSpots.length} spots filled ${usedDuration}s/${req.podMaxDurationSec}s.${upliftText}`
      : `Filled ${selectedSpots.length} slot(s) (${usedDuration}s / ${req.podMaxDurationSec}s, ${fillRatePct}% fill) generating €${projectedRevenueEurPer1k.toFixed(
          2
        )} combined pod eCPM.${upliftText} ${droppedSpots.length} candidate(s) dropped—primary cause: ${topDrop.advertiser} (${topDrop.dropReason}).`;

  return {
    selectedSpots,
    droppedSpots,
    totalFilledDurationSec: usedDuration,
    fillRatePct,
    projectedRevenueEurPer1k,
    greedyBaselineRevenueEurPer1k,
    yieldUpliftEurPer1k,
    avgDecisionLatencyMs,
    separationMode,
    optimizationStrategy,
    rootCauseSummary,
  };
}
