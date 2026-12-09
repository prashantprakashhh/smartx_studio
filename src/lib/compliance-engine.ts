import { AuditReport, CreativeSpec, RuleViolation } from './types';
import { inspectVastXml } from './vast-parser';
import { knowledgeGraph } from './knowledge-graph';

/**
 * Graph-Powered Pan-European Broadcaster & HbbTV/CTV Technical Compliance Engine.
 * Resolves jurisdiction statutes, broadcaster-specific policies (e.g. ZDF post-20:00 cap,
 * DE MStV / ES LGCA / IT TUSMA / NL Mediawet), EBU R128 loudness, HbbTV safe zones,
 * and broadcaster TCF v2.2 VAST vendor trust directly from the AdTech Knowledge Graph.
 */
export function evaluateCreativeCompliance(spec: CreativeSpec): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const policy = knowledgeGraph.getBroadcasterPolicyProfile(spec.broadcasterTarget);
  const taxonomy = knowledgeGraph.resolveAdvertiserTaxonomy(
    spec.advertiser,
    spec.category,
    spec.parentCompany
  );

  // 1. SSAI Mezzanine Video Resolution (Full HD 1920x1080)
  if (spec.widthPx < 1920 || spec.heightPx < 1080) {
    violations.push({
      ruleId: 'SSAI-VID-001',
      category: 'VIDEO_SPEC',
      severity: 'BLOCKER',
      title: 'Below SSAI 1080p Mezzanine Resolution',
      expected: '1920x1080 px (Full HD)',
      actual: `${spec.widthPx}x${spec.heightPx} px`,
      remediationHint: 'Transcode mezzanine master to 1920x1080 H.264 High@L4.1 before SSAI stitching.',
      policyProvenance: `${spec.broadcasterTarget} → SSAI Mezzanine Spec`,
      autoFixable: true,
      patch: { widthPx: 1920, heightPx: 1080 },
    });
  }

  // 2. Mezzanine Bitrate Floor (>= 8,000 kbps for crisp CTV playback)
  if (spec.bitrateKbps < 8000) {
    violations.push({
      ruleId: 'SSAI-VID-002',
      category: 'VIDEO_SPEC',
      severity: 'WARNING',
      title: 'Low Mezzanine Video Bitrate',
      expected: '>= 8,000 kbps',
      actual: `${spec.bitrateKbps.toLocaleString()} kbps`,
      remediationHint: 'Re-encode mezzanine stream at 12,000–15,000 kbps to prevent CTV macroblocking.',
      policyProvenance: `${spec.broadcasterTarget} → SSAI Bitrate Floor`,
      autoFixable: true,
      patch: { bitrateKbps: 12500 },
    });
  }

  // 3. EBU R128 Broadcast Audio Loudness (-23.0 LUFS +/- 1.0 LU)
  if (Math.abs(spec.loudnessLufs - -23.0) > 1.0) {
    violations.push({
      ruleId: 'EBU-R128-001',
      category: 'AUDIO_EBU_R128',
      severity: 'BLOCKER',
      title: 'EBU R128 Integrated Loudness Out of Tolerance',
      expected: '-23.0 LUFS (±1.0 LU)',
      actual: `${spec.loudnessLufs.toFixed(1)} LUFS`,
      remediationHint: 'Apply EBU R128 loudness normalization filter (-23.0 LUFS, -1.0 dBTP true peak).',
      policyProvenance: `${policy.jurisdictionName} → EBU R128 Audio`,
      autoFixable: true,
      patch: { loudnessLufs: -23.0, truePeakDbtp: -1.0 },
    });
  }

  // 3b. EBU R128 True Peak Check (<= -1.0 dBTP)
  if (typeof spec.truePeakDbtp === 'number' && spec.truePeakDbtp > -1.0) {
    violations.push({
      ruleId: 'EBU-R128-002',
      category: 'AUDIO_EBU_R128',
      severity: 'WARNING',
      title: 'EBU R128 True Peak Exceeds -1.0 dBTP Ceiling',
      expected: '<= -1.0 dBTP',
      actual: `${spec.truePeakDbtp.toFixed(1)} dBTP`,
      remediationHint: 'Apply brickwall true-peak limiter at -1.0 dBTP to avoid broadcast clipping.',
      policyProvenance: `${policy.jurisdictionName} → EBU R128 True Peak`,
      autoFixable: true,
      patch: { truePeakDbtp: -1.0 },
    });
  }

  // 4. Localized Broadcast Advertising Separation (KG-Resolved: DE MStV, ES LGCA, IT TUSMA, NL Mediawet)
  const normalizedLabel = spec.disclaimerText.trim().toLowerCase();
  const hasValidLocalizedLabel = policy.requiredAdLabels.some((lbl) =>
    normalizedLabel.includes(lbl)
  );
  if (!hasValidLocalizedLabel) {
    violations.push({
      ruleId: 'MSTV-08-001',
      category: 'BROADCASTER_LEGAL',
      severity: 'BLOCKER',
      title: `Missing Mandatory ${policy.market} Advertising Kennzeichnung`,
      expected: `Contains "${policy.preferredAdLabel}"`,
      actual: `"${spec.disclaimerText}"`,
      remediationHint: `Replace non-compliant tag with legally required "${policy.preferredAdLabel}" identifier for ${spec.broadcasterTarget} (${policy.jurisdictionName}).`,
      policyProvenance: `${spec.broadcasterTarget} → ${policy.jurisdictionName} → Mandatory Ad Label`,
      autoFixable: true,
      patch: { disclaimerText: policy.preferredAdLabel },
    });
  }

  // 5. Broadcaster Disclaimer Minimum Font Size (>= 22px on 1080p canvas)
  if (spec.disclaimerFontPx < policy.minFontPx) {
    violations.push({
      ruleId: 'TV-UI-002',
      category: 'BROADCASTER_LEGAL',
      severity: 'BLOCKER',
      title: `Disclaimer Font Size Below ${policy.minFontPx}px Broadcaster Floor`,
      expected: `>= ${policy.minFontPx} px (Helvetica/Sans)`,
      actual: `${spec.disclaimerFontPx} px`,
      remediationHint: `Increase "${policy.preferredAdLabel}" overlay badge typography to 24px for 3-meter living-room legibility.`,
      policyProvenance: `${spec.broadcasterTarget} → Broadcast Legibility Spec`,
      autoFixable: true,
      patch: { disclaimerFontPx: 24 },
    });
  }

  // 6. WCAG / Broadcast Legibility Contrast (>= 4.5:1)
  if (spec.disclaimerContrast < policy.minContrast) {
    violations.push({
      ruleId: 'TV-UI-003',
      category: 'BROADCASTER_LEGAL',
      severity: 'WARNING',
      title: 'Insufficient Disclaimer Badge Contrast Ratio',
      expected: `>= ${policy.minContrast}:1 contrast ratio`,
      actual: `${spec.disclaimerContrast.toFixed(1)}:1`,
      remediationHint: 'Add semi-opaque #09090B/85% backing pill behind disclaimer text (achieves 7.2:1).',
      policyProvenance: `${spec.broadcasterTarget} → WCAG AA / Broadcast Contrast`,
      autoFixable: true,
      patch: { disclaimerContrast: 7.2 },
    });
  }

  // 7. HbbTV Red/Yellow Button Safe-Zone Collision
  if (
    spec.adFormat === 'HBBTV_SPLIT_SCREEN_L_BANNER' &&
    policy.hbbtvBlockedPositions.includes(spec.disclaimerPosition)
  ) {
    violations.push({
      ruleId: 'HBBTV-SAFE-004',
      category: 'SAFE_ZONE',
      severity: 'BLOCKER',
      title: 'HbbTV Action Safe-Zone Collision (Bottom-Right)',
      expected: 'TOP_LEFT or TOP_RIGHT placement',
      actual: 'BOTTOM_RIGHT (occluded by HbbTV Red/Yellow button prompt)',
      remediationHint: `Relocate "${policy.preferredAdLabel}" badge to TOP_LEFT safe zone outside HbbTV interactive trigger area.`,
      policyProvenance: `${spec.broadcasterTarget} → HbbTV 2.0.4 L-Banner Safe Zone`,
      autoFixable: true,
      patch: { disclaimerPosition: 'TOP_LEFT' },
    });
  }

  // 8. Public Service Broadcaster Post-20:00 Commercial Ban (KG: ZDF -> MStV § 39)
  const isPost20 =
    spec.daypart === 'PRIME_TIME_20_23' || spec.daypart === 'LATE_NIGHT_23_06';
  if (policy.noCommercialAdsAfter20 && isPost20) {
    violations.push({
      ruleId: 'PUBLIC-TV-20H',
      category: 'BROADCASTER_LEGAL',
      severity: 'BLOCKER',
      title: `Public Broadcaster Post-20:00 Commercial Ban (${spec.broadcasterTarget})`,
      expected: 'DAYTIME_12_18 or ACCESS_PRIME_18_20 (before 20:00)',
      actual: `Scheduled in ${spec.daypart} on Public Service channel ${spec.broadcasterTarget}`,
      remediationHint:
        'German MStV § 39 prohibits commercial spots on ZDF/ARD after 20:00. Re-flight to ACCESS_PRIME_18_20 or move campaign to commercial inventory (RTL+/VOX).',
      policyProvenance: `${spec.broadcasterTarget} → MStV § 39 Public Service Cap`,
      autoFixable: true,
      patch: { daypart: 'ACCESS_PRIME_18_20' },
    });
  }

  // 9. Youth Protection Watershed (KG-Resolved Age-Gated IAB Taxonomy)
  const beforeWatershed =
    spec.daypart === 'MORNING_KIDS_06_12' ||
    spec.daypart === 'DAYTIME_12_18' ||
    spec.daypart === 'ACCESS_PRIME_18_20';

  if (taxonomy.isAgeGated && beforeWatershed) {
    violations.push({
      ruleId: 'JMSTV-06-005',
      category: 'BRAND_SAFETY',
      severity: 'BLOCKER',
      title: 'Youth Protection Watershed Violation (JMStV / Age-Gated)',
      expected: `Post-${policy.ageGateWatershedHour}:00 (PRIME_TIME_20_23 or LATE_NIGHT_23_06)`,
      actual: `${spec.category} (${taxonomy.iabPath.join(' → ')}) scheduled in ${spec.daypart}`,
      remediationHint: `Restrict campaign flighting to post-${policy.ageGateWatershedHour}:00 Prime Time / Late Night inventory.`,
      policyProvenance: `${policy.jurisdictionName} → JMStV § 6 → ${taxonomy.iabPath.join(' → ')}`,
      autoFixable: true,
      patch: { daypart: 'PRIME_TIME_20_23' },
    });
  }

  // 10. VAST XML Protocol, HTTPS Security & Broadcaster TCF v2.2 Vendor Trust
  const vastReport = inspectVastXml(spec.vastXml, spec.broadcasterTarget);
  if (!vastReport.validXml || vastReport.issues.length > 0) {
    violations.push({
      ruleId: 'VAST-42-006',
      category: 'VAST_PROTOCOL',
      severity: 'BLOCKER',
      title: `VAST Tag Protocol / TCF Vendor Issues (${vastReport.issues.length})`,
      expected: `Valid VAST 4.2 InLine with HTTPS + ${spec.broadcasterTarget} TCF v2.2 trusted trackers`,
      actual: vastReport.issues[0] || 'Malformed VAST XML',
      remediationHint: 'Upgrade VAST tag to HTTPS-only VAST 4.2 InLine template on smartclip CDN (use Tab 2 Auto-Upgrade).',
      policyProvenance: `${spec.broadcasterTarget} → TCF v2.2 Vendor Trust Graph`,
      autoFixable: false,
    });
  }

  return violations;
}

export async function runHybridAudit(spec: CreativeSpec): Promise<AuditReport> {
  const violations = evaluateCreativeCompliance(spec);
  const graphContext = knowledgeGraph.extractCreativeSubgraph(spec);
  const blockers = violations.filter((v) => v.severity === 'BLOCKER');
  const warnings = violations.filter((v) => v.severity === 'WARNING');

  const penalty = blockers.length * 22 + warnings.length * 8;
  const deterministicScore = Math.max(0, 100 - penalty);
  const passedAllBlockers = blockers.length === 0;

  const recommendedAction = passedAllBlockers
    ? 'APPROVE_FOR_SSAI'
    : violations.every((v) => v.autoFixable)
      ? 'APPLY_AUTO_FIX_AND_REVIEW'
      : 'HOLD_FOR_AGENCY_REENCODE';

  const precedentNote =
    graphContext.historicalPrecedents.length > 0
      ? ` GraphRAG Precedent: ${graphContext.historicalPrecedents[0]}`
      : '';

  const summary = passedAllBlockers
    ? `Creative "${spec.title}" satisfies all ${spec.broadcasterTarget} (${graphContext.jurisdiction}) technical, EBU R128 loudness (-23 LUFS), safe-zone, and TCF v2.2 VAST constraints across ${graphContext.subgraphNodeCount} Knowledge Graph nodes. Ready for human operator sign-off into SSAI.`
    : `Detected ${blockers.length} blocking violation(s) and ${warnings.length} warning(s) on ${spec.broadcasterTarget} (${graphContext.jurisdiction} · ${spec.adFormat}). ${
        violations.filter((v) => v.autoFixable).length
      } issue(s) can be patched deterministically in one click.${precedentNote}`;

  const taxonomy = knowledgeGraph.resolveAdvertiserTaxonomy(
    spec.advertiser,
    spec.category,
    spec.parentCompany
  );

  const brandSafety = taxonomy.isAgeGated
    ? `Age-gated sector (${taxonomy.iabPath.join(' → ')}, Holding: ${graphContext.parentCompany}): requires post-20:00 watershed enforcement and mandatory age-gate copy.`
    : `Brand-safe commercial sector (${taxonomy.iabPath.join(' → ')}, Holding: ${graphContext.parentCompany}) cleared for ${graphContext.jurisdiction} CTV/HbbTV distribution.`;

  return {
    creativeId: spec.id,
    deterministicScore,
    passedAllBlockers,
    violations,
    graphContext,
    aiCoPilot: {
      source: 'DETERMINISTIC_EXPLAINER',
      executiveSummary: summary,
      brandSafetyAssessment: brandSafety,
      recommendedAction,
      confidence: 0.99,
    },
    evaluatedAt: new Date().toISOString(),
  };
}
