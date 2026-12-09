export type SmartxAdFormat =
  | 'SINGLE_SPOT_REPLACEMENT'
  | 'HBBTV_SPLIT_SCREEN_L_BANNER'
  | 'ATV_INTERMISSION'
  | 'CTV_MIDROLL_POD';

export type DaypartSlot =
  | 'MORNING_KIDS_06_12'
  | 'DAYTIME_12_18'
  | 'ACCESS_PRIME_18_20'
  | 'PRIME_TIME_20_23'
  | 'LATE_NIGHT_23_06';

export type ApprovalStatus =
  | 'PENDING_REVIEW'
  | 'AUTO_FIX_APPLIED'
  | 'READY_FOR_SSAI'
  | 'REJECTED';

export type EuropeanMarket = 'DE' | 'AT' | 'CH' | 'ES' | 'IT' | 'NL';

export type BroadcasterId =
  | 'RTL+'
  | 'VOX'
  | 'ZDF'
  | 'ProSieben'
  | 'DAZN_DE'
  | 'Atresmedia'
  | 'Mediaset'
  | 'RTL_NL';

export type AdvertiserCategory =
  | 'AUTOMOTIVE_EV'
  | 'AUTOMOTIVE_ICE'
  | 'STREAMING_ENTERTAINMENT'
  | 'FINTECH'
  | 'RETAIL_BANKING'
  | 'SPIRITS_ALCOHOL'
  | 'SPORTS_BETTING'
  | 'TRAVEL_AIRLINES'
  | 'CLEAN_TECH'
  | 'FMCG';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: 'INGESTED' | 'AUTO_PATCHED' | 'MANUAL_EDIT' | 'VAST_UPDATED' | 'APPROVED_FOR_SSAI' | 'REJECTED';
  actor: string;
  note: string;
  score?: number;
}

export interface CreativeSpec {
  id: string;
  title: string;
  advertiser: string;
  parentCompany?: string;
  category: AdvertiserCategory;
  market: EuropeanMarket;
  broadcasterTarget: BroadcasterId;
  adFormat: SmartxAdFormat;
  universalAdId?: string;
  widthPx: number;
  heightPx: number;
  durationSec: number;
  bitrateKbps: number;
  frameRate?: number;
  loudnessLufs: number;
  truePeakDbtp?: number;
  disclaimerText: string;
  disclaimerFontPx: number;
  disclaimerContrast: number; // WCAG contrast ratio (min 4.5)
  disclaimerPosition: 'TOP_LEFT' | 'TOP_RIGHT' | 'BOTTOM_LEFT' | 'BOTTOM_RIGHT';
  accentColor: string;
  headline: string;
  subline: string;
  ctaLabel: string;
  daypart: DaypartSlot;
  vastXml: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  lastAuditedAt?: string;
  auditTrail?: AuditLogEntry[];
}

export interface RuleViolation {
  ruleId: string;
  category: 'VIDEO_SPEC' | 'AUDIO_EBU_R128' | 'BROADCASTER_LEGAL' | 'SAFE_ZONE' | 'VAST_PROTOCOL' | 'BRAND_SAFETY';
  severity: 'BLOCKER' | 'WARNING';
  title: string;
  expected: string;
  actual: string;
  remediationHint: string;
  policyProvenance?: string; // Knowledge Graph statute / broadcaster policy citation
  autoFixable: boolean;
  patch?: Partial<CreativeSpec>;
}

export interface GraphContextSummary {
  broadcasterNodeId: string;
  jurisdiction: string;
  applicableStatutes: string[];
  parentCompany: string;
  iabTaxonomyPath: string[];
  allowedVendors: string[];
  historicalPrecedents: string[];
  subgraphNodeCount: number;
  subgraphEdgeCount: number;
}

export interface AuditReport {
  creativeId: string;
  deterministicScore: number; // 0-100
  passedAllBlockers: boolean;
  violations: RuleViolation[];
  graphContext: GraphContextSummary;
  aiCoPilot: {
    source: 'GEMINI_2_5_FLASH' | 'DETERMINISTIC_EXPLAINER';
    executiveSummary: string;
    brandSafetyAssessment: string;
    recommendedAction: 'APPROVE_FOR_SSAI' | 'APPLY_AUTO_FIX_AND_REVIEW' | 'HOLD_FOR_AGENCY_REENCODE';
    confidence: number;
  };
  evaluatedAt: string;
}

export interface VastInspectionResult {
  validXml: boolean;
  vastVersion: string;
  adSystem: string;
  isWrapper: boolean;
  wrapperDepth: number;
  adId: string;
  universalAdId: string | null;
  hasMezzanine: boolean;
  hasOmidVerification: boolean;
  hasErrorBeacon: boolean;
  durationSec: number;
  mediaFiles: Array<{
    delivery: string;
    type: string;
    width: number;
    height: number;
    bitrate: number;
    url: string;
    hostname: string;
    httpsSecure: boolean;
  }>;
  trackingEvents: Array<{
    event: string;
    url: string;
    hostname: string;
    httpsSecure: boolean;
    trustedVendor: boolean;
    vendorName: string;
    tcfAllowedOnBroadcaster: boolean;
  }>;
  issues: string[];
  warnings: string[];
}

export type CompetitiveSeparationMode = 'OFF' | 'EXACT_CATEGORY' | 'IAB_PARENT_CATEGORY' | 'HOLDING_COMPANY';
export type PodOptimizationStrategy = 'GREEDY_PRIORITY' | 'YIELD_OPTIMIZED_DP';

export interface BidderCandidate {
  id: string;
  demandSource: string;
  dealType: 'PG_DIRECT' | 'PMP_DEAL' | 'OPEN_RTB_2_6' | 'FIRST_PARTY_DME';
  advertiser: string;
  parentCompany?: string;
  category: string;
  cpmEur: number;
  durationSec: number;
  latencyMs: number;
  frequencyCapOk: boolean;
  vastValid: boolean;
  brandSafe: boolean;
  fromQaQueue?: boolean;
  status?:
    | 'SELECTED'
    | 'DROPPED_COMPETITIVE_SEPARATION'
    | 'DROPPED_FREQ_CAP'
    | 'DROPPED_POD_DURATION'
    | 'DROPPED_TIMEOUT'
    | 'DROPPED_VAST_ERROR'
    | 'DROPPED_DEVICE_INCOMPATIBLE'
    | 'OUTBID';
  dropReason?: string;
  conflictGraphPath?: string;
}

export interface PodSimulationRequest {
  broadcaster: string;
  deviceType: 'HbbTV_2_0_4' | 'Samsung_Tizen_CTV' | 'Apple_tvOS' | 'Web_OTT';
  podMaxDurationSec: number;
  maxSlots: number;
  timeoutBudgetMs: number;
  enforceCompetitiveSeparation: boolean;
  separationMode?: CompetitiveSeparationMode;
  optimizationStrategy?: PodOptimizationStrategy;
  floorCpmEur: number;
  minCpmPerSecEur?: number;
  candidates: BidderCandidate[];
}

export interface PodSimulationResult {
  selectedSpots: BidderCandidate[];
  droppedSpots: BidderCandidate[];
  totalFilledDurationSec: number;
  fillRatePct: number;
  projectedRevenueEurPer1k: number;
  greedyBaselineRevenueEurPer1k: number;
  yieldUpliftEurPer1k: number;
  avgDecisionLatencyMs: number;
  separationMode: CompetitiveSeparationMode;
  optimizationStrategy: PodOptimizationStrategy;
  rootCauseSummary: string;
}

// Knowledge Graph Types
export type KgNodeType =
  | 'JURISDICTION'
  | 'STATUTE'
  | 'BROADCASTER'
  | 'AD_FORMAT'
  | 'ADVERTISER'
  | 'HOLDING_COMPANY'
  | 'IAB_CATEGORY'
  | 'VENDOR'
  | 'DSP'
  | 'DEVICE_RUNTIME'
  | 'PRECEDENT';

export type KgRelationType =
  | 'ENFORCES'
  | 'OPERATES_IN'
  | 'HAS_POLICY'
  | 'SUPPORTS_FORMAT'
  | 'RESTRICTS_CATEGORY'
  | 'SUBSIDIARY_OF'
  | 'BELONGS_TO'
  | 'CHILD_OF'
  | 'TRUSTS_VENDOR'
  | 'USES_DSP'
  | 'FIRES_TRACKER'
  | 'COMPATIBLE_WITH'
  | 'INCOMPATIBLE_WITH'
  | 'HISTORICAL_INCIDENT';

export interface KgNode {
  id: string;
  type: KgNodeType;
  label: string;
  subtitle?: string;
  metadata: Record<string, string | number | boolean | string[]>;
}

export interface KgEdge {
  id: string;
  source: string;
  target: string;
  relation: KgRelationType;
  label?: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface KgGraphSnapshot {
  nodes: KgNode[];
  edges: KgEdge[];
  stats: {
    totalNodes: number;
    totalEdges: number;
    byType: Record<string, number>;
  };
}

export interface BlastRadiusResult {
  originNode: KgNode;
  impactedNodeIds: string[];
  impactedEdgeIds: string[];
  impactedBroadcasters: string[];
  impactedCreatives: Array<{ id: string; title: string; broadcaster: string; reason: string }>;
  estimatedAtRiskRevenuePct: number;
  mitigationPlan: string;
}
