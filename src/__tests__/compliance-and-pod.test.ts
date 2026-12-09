import { describe, expect, it } from 'vitest';
import { evaluateCreativeCompliance, runHybridAudit } from '@/lib/compliance-engine';
import { inspectVastXml, buildCompliantVast42 } from '@/lib/vast-parser';
import { simulateAdPodAuction } from '@/lib/pod-simulator';
import { knowledgeGraph } from '@/lib/knowledge-graph';
import {
  BROKEN_VAST_WRAPPER,
  INITIAL_CREATIVES,
  INITIAL_POD_CANDIDATES,
  VALID_VAST_42,
} from '@/lib/seed-data';

describe('smartx Graph-Powered Pan-European Broadcaster Compliance Engine', () => {
  it('passes a fully compliant 1080p -23 LUFS creative with zero violations', () => {
    const compliant = INITIAL_CREATIVES[0];
    const violations = evaluateCreativeCompliance(compliant);
    expect(violations).toHaveLength(0);
  });

  it('flags EBU R128 loudness, true peak, MStV "Werbung" wording, 22px font floor, and HbbTV bottom-right safe-zone collisions', () => {
    const hbbtvBanner = INITIAL_CREATIVES[1];
    const violations = evaluateCreativeCompliance(hbbtvBanner);
    const ruleIds = violations.map((v) => v.ruleId);

    expect(ruleIds).toContain('EBU-R128-001');
    expect(ruleIds).toContain('EBU-R128-002');
    expect(ruleIds).toContain('MSTV-08-001');
    expect(ruleIds).toContain('TV-UI-002');
    expect(ruleIds).toContain('HBBTV-SAFE-004');
  });

  it('enforces JMStV youth protection watershed and surfaces GraphRAG historical precedents for Caledonia Spirits on VOX', async () => {
    const spiritsSpot = INITIAL_CREATIVES[2];
    const report = await runHybridAudit(spiritsSpot);

    expect(report.passedAllBlockers).toBe(false);
    expect(report.violations.some((v) => v.ruleId === 'JMSTV-06-005')).toBe(true);
    expect(report.aiCoPilot.recommendedAction).toBe('HOLD_FOR_AGENCY_REENCODE');
    expect(report.graphContext.historicalPrecedents.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces German Public Service MStV § 39 post-20:00 commercial ban on ZDF via Knowledge Graph', () => {
    const zdfPrimeSpot = INITIAL_CREATIVES[3];
    const violations = evaluateCreativeCompliance(zdfPrimeSpot);
    expect(violations.some((v) => v.ruleId === 'PUBLIC-TV-20H')).toBe(true);
  });

  it('enforces Spanish LGCA Art. 121 "Publicidad" label on Atresmedia instead of German "Werbung"', () => {
    const spainSpot = INITIAL_CREATIVES[4];
    const violations = evaluateCreativeCompliance(spainSpot);
    const labelViolation = violations.find((v) => v.ruleId === 'MSTV-08-001');
    expect(labelViolation).toBeDefined();
    expect(labelViolation?.expected).toContain('Publicidad');
    expect(labelViolation?.patch?.disclaimerText).toBe('Publicidad');
  });
});

describe('VAST 4.2 / 3.0 XML & Hostname-Safe TCF v2.2 Inspector', () => {
  it('validates clean VAST 4.2 InLine XML with UniversalAdId, Mezzanine, and HTTPS verified trackers', () => {
    const res = inspectVastXml(VALID_VAST_42, 'RTL+');
    expect(res.validXml).toBe(true);
    expect(res.vastVersion).toBe('4.2');
    expect(res.isWrapper).toBe(false);
    expect(res.universalAdId).toBe('SMARTX-DE-90412');
    expect(res.hasMezzanine).toBe(true);
    expect(res.hasErrorBeacon).toBe(true);
    expect(res.mediaFiles).toHaveLength(1);
    expect(res.issues).toHaveLength(0);
  });

  it('detects legacy VAST 3.0 wrappers, insecure HTTP pixels, and blocks hostname spoofing attempts', () => {
    const res = inspectVastXml(BROKEN_VAST_WRAPPER, 'VOX');
    expect(res.validXml).toBe(true);
    expect(res.isWrapper).toBe(true);
    expect(res.issues.length).toBeGreaterThanOrEqual(4);

    // Ensure ?ref=smartclip.net cannot spoof trusted vendor hostname matching
    const spoofedXml = VALID_VAST_42.replace(
      'https://track.smartclip.net/imp?ad=90412&cb=[CACHEBUSTING]',
      'https://evil-tracker.example.com/imp?ref=smartclip.net'
    );
    const spoofRes = inspectVastXml(spoofedXml, 'RTL+');
    expect(spoofRes.issues.some((i) => i.includes('evil-tracker.example.com'))).toBe(true);
  });

  it('auto-upgrades broken VAST tags to fully compliant VAST 4.2 InLine XML', () => {
    const upgraded = buildCompliantVast42({
      adId: 'CR-2026-03',
      title: 'Highland Single Malt',
      durationSec: 25,
    });
    const res = inspectVastXml(upgraded, 'VOX');
    expect(res.issues).toHaveLength(0);
    expect(res.vastVersion).toBe('4.2');
    expect(res.durationSec).toBe(25);
  });
});

describe('OpenRTB 2.6 Dynamic Ad-Pod Optimizer & Knowledge Graph Separation', () => {
  it('catches cross-subcategory EV vs ICE conflicts via KG IAB Parent Category separation', () => {
    const sim = simulateAdPodAuction({
      broadcaster: 'RTL+',
      deviceType: 'HbbTV_2_0_4',
      podMaxDurationSec: 75,
      maxSlots: 3,
      timeoutBudgetMs: 120,
      enforceCompetitiveSeparation: true,
      separationMode: 'IAB_PARENT_CATEGORY',
      optimizationStrategy: 'GREEDY_PRIORITY',
      floorCpmEur: 15,
      candidates: INITIAL_POD_CANDIDATES,
    });

    // Polestar (AUTOMOTIVE_EV) wins; Audi (AUTOMOTIVE_ICE) must be blocked by KG parent sector AUTOMOTIVE
    const audiDrop = sim.droppedSpots.find((d) => d.advertiser === 'Audi AG');
    expect(audiDrop?.status).toBe('DROPPED_COMPETITIVE_SEPARATION');
    expect(audiDrop?.conflictGraphPath).toContain('AUTOMOTIVE');
  });

  it('recovers higher pod eCPM with Yield-Optimized DP packing vs Greedy Priority waterfall', () => {
    const sim = simulateAdPodAuction({
      broadcaster: 'RTL+',
      deviceType: 'HbbTV_2_0_4',
      podMaxDurationSec: 75,
      maxSlots: 3,
      timeoutBudgetMs: 120,
      enforceCompetitiveSeparation: true,
      separationMode: 'IAB_PARENT_CATEGORY',
      optimizationStrategy: 'YIELD_OPTIMIZED_DP',
      floorCpmEur: 15,
      candidates: INITIAL_POD_CANDIDATES,
    });

    expect(sim.projectedRevenueEurPer1k).toBeGreaterThan(sim.greedyBaselineRevenueEurPer1k);
    expect(sim.yieldUpliftEurPer1k).toBeGreaterThan(0);
    expect(sim.totalFilledDurationSec).toBeLessThanOrEqual(75);
  });

  it('computes 2-hop Knowledge Graph blast radius for vendor TCF consent revocation', () => {
    const impact = knowledgeGraph.computeBlastRadius('ven:dv', INITIAL_CREATIVES);
    expect(impact).not.toBeNull();
    expect(impact!.impactedBroadcasters).toContain('RTL+');
    expect(impact!.impactedCreatives.length).toBeGreaterThanOrEqual(1);
    expect(impact!.estimatedAtRiskRevenuePct).toBeGreaterThan(0);
  });
});
