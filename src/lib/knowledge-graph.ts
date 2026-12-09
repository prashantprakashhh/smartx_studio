import {
  BlastRadiusResult,
  BroadcasterId,
  CompetitiveSeparationMode,
  CreativeSpec,
  GraphContextSummary,
  KgEdge,
  KgGraphSnapshot,
  KgNode,
  KgNodeType,
  KgRelationType,
} from './types';

export type GraphLens = 'all' | 'policy' | 'taxonomy' | 'supplychain' | 'devices';

export interface BroadcasterPolicyProfile {
  broadcaster: BroadcasterId;
  market: string;
  jurisdictionName: string;
  isPublicService: boolean;
  noCommercialAdsAfter20: boolean;
  requiredAdLabels: string[];
  preferredAdLabel: string;
  minFontPx: number;
  minContrast: number;
  hbbtvBlockedPositions: string[];
  ageGateWatershedHour: number;
  ageGateRequiredCopy: string;
  applicableStatutes: string[];
  allowedVendorDomains: string[];
  allowedVendorNames: string[];
}

export interface TaxonomyResolution {
  advertiser: string;
  parentCompany: string;
  category: string;
  parentCategory: string;
  iabPath: string[];
  isAgeGated: boolean;
}

class AdTechKnowledgeGraph {
  private nodes = new Map<string, KgNode>();
  private edges: KgEdge[] = [];

  constructor() {
    this.seedSmartclipOntology();
  }

  private addNode(node: KgNode) {
    this.nodes.set(node.id, node);
  }

  private addEdge(
    source: string,
    target: string,
    relation: KgRelationType,
    label?: string,
    metadata?: Record<string, string | number | boolean>
  ) {
    const id = `e:${source}->${relation}->${target}`;
    if (!this.edges.some((e) => e.id === id)) {
      this.edges.push({ id, source, target, relation, label: label ?? relation, metadata });
    }
  }

  private seedSmartclipOntology() {
    // 1. European Jurisdictions
    this.addNode({
      id: 'jur:DE',
      type: 'JURISDICTION',
      label: 'Germany (DE)',
      subtitle: 'DACH Core Market',
      metadata: { market: 'DE', language: 'de', regulator: 'Die Medienanstalten / KJM' },
    });
    this.addNode({
      id: 'jur:ES',
      type: 'JURISDICTION',
      label: 'Spain (ES)',
      subtitle: 'Iberia Market',
      metadata: { market: 'ES', language: 'es', regulator: 'CNMC' },
    });
    this.addNode({
      id: 'jur:IT',
      type: 'JURISDICTION',
      label: 'Italy (IT)',
      subtitle: 'Southern Europe',
      metadata: { market: 'IT', language: 'it', regulator: 'AGCOM' },
    });
    this.addNode({
      id: 'jur:NL',
      type: 'JURISDICTION',
      label: 'Netherlands (NL)',
      subtitle: 'Benelux Market',
      metadata: { market: 'NL', language: 'nl', regulator: 'CvdM' },
    });

    // 2. Broadcast Statutes & Legal Rules
    this.addNode({
      id: 'stat:MSTV_8',
      type: 'STATUTE',
      label: 'MStV § 8 (DE)',
      subtitle: 'Mandatory "Werbung" / "Anzeige" separation',
      metadata: { requiredLabels: ['werbung', 'anzeige'], preferredLabel: 'Werbung', minFontPx: 22 },
    });
    this.addNode({
      id: 'stat:JMSTV_6',
      type: 'STATUTE',
      label: 'JMStV § 6 (DE)',
      subtitle: 'Youth protection watershed (20:00)',
      metadata: { watershedHour: 20, restrictedCategories: ['SPIRITS_ALCOHOL', 'SPORTS_BETTING'], requiredCopy: 'Ab 18 Jahren' },
    });
    this.addNode({
      id: 'stat:RSTV_PUBLIC_20',
      type: 'STATUTE',
      label: 'MStV § 39 Public Service Cap',
      subtitle: 'No commercial ads after 20:00 on ARD/ZDF',
      metadata: { noAdsAfter20: true },
    });
    this.addNode({
      id: 'stat:LGCA_ES',
      type: 'STATUTE',
      label: 'LGCA Art. 121 (ES)',
      subtitle: 'Mandatory "Publicidad" & post-20:30 spirits rule',
      metadata: { requiredLabels: ['publicidad', 'anuncio'], preferredLabel: 'Publicidad', minFontPx: 22, requiredCopy: '+18' },
    });
    this.addNode({
      id: 'stat:TUSMA_IT',
      type: 'STATUTE',
      label: 'TUSMA Art. 43 (IT)',
      subtitle: 'Mandatory "Pubblicità" identification',
      metadata: { requiredLabels: ['pubblicità', 'pubblicita'], preferredLabel: 'Pubblicità', minFontPx: 22, requiredCopy: '18+' },
    });
    this.addNode({
      id: 'stat:MEDIAWET_NL',
      type: 'STATUTE',
      label: 'Mediawet (NL)',
      subtitle: 'Mandatory "Reclame" & alcohol 21:00 watershed',
      metadata: { requiredLabels: ['reclame', 'advertentie'], preferredLabel: 'Reclame', minFontPx: 22, requiredCopy: 'Geen 18, geen alcohol' },
    });
    this.addNode({
      id: 'stat:EBU_R128',
      type: 'STATUTE',
      label: 'EBU R128 Audio',
      subtitle: '-23.0 LUFS (±1.0 LU) · -1.0 dBTP True Peak',
      metadata: { targetLufs: -23.0, toleranceLu: 1.0, maxTruePeakDbtp: -1.0 },
    });

    this.addEdge('jur:DE', 'stat:MSTV_8', 'ENFORCES', 'enforces');
    this.addEdge('jur:DE', 'stat:JMSTV_6', 'ENFORCES', 'enforces');
    this.addEdge('jur:DE', 'stat:RSTV_PUBLIC_20', 'ENFORCES', 'public service');
    this.addEdge('jur:DE', 'stat:EBU_R128', 'ENFORCES', 'broadcast audio');
    this.addEdge('jur:ES', 'stat:LGCA_ES', 'ENFORCES', 'enforces');
    this.addEdge('jur:ES', 'stat:EBU_R128', 'ENFORCES', 'broadcast audio');
    this.addEdge('jur:IT', 'stat:TUSMA_IT', 'ENFORCES', 'enforces');
    this.addEdge('jur:IT', 'stat:EBU_R128', 'ENFORCES', 'broadcast audio');
    this.addEdge('jur:NL', 'stat:MEDIAWET_NL', 'ENFORCES', 'enforces');
    this.addEdge('jur:NL', 'stat:EBU_R128', 'ENFORCES', 'broadcast audio');

    // 3. Broadcasters (smartclip / RTL Group European Footprint)
    const broadcasters: Array<{
      id: string;
      name: BroadcasterId;
      jur: string;
      publicService: boolean;
      subtitle: string;
      vendors: string[];
    }> = [
      { id: 'bc:RTL+', name: 'RTL+', jur: 'jur:DE', publicService: false, subtitle: 'RTL Deutschland Flagship OTT/ATV', vendors: ['ven:smartclip', 'ven:rtl', 'ven:dv', 'ven:ias', 'ven:moat'] },
      { id: 'bc:VOX', name: 'VOX', jur: 'jur:DE', publicService: false, subtitle: 'RTL Group Linear & HbbTV', vendors: ['ven:smartclip', 'ven:rtl', 'ven:dv', 'ven:ias'] },
      { id: 'bc:ZDF', name: 'ZDF', jur: 'jur:DE', publicService: true, subtitle: 'German Public Broadcaster (Post-20h Ban)', vendors: ['ven:smartclip', 'ven:dv'] },
      { id: 'bc:ProSieben', name: 'ProSieben', jur: 'jur:DE', publicService: false, subtitle: 'Commercial CTV / ATV Inventory', vendors: ['ven:smartclip', 'ven:dv', 'ven:ias', 'ven:moat'] },
      { id: 'bc:DAZN_DE', name: 'DAZN_DE', jur: 'jur:DE', publicService: false, subtitle: 'Live Sports SSAI Midroll', vendors: ['ven:smartclip', 'ven:dv', 'ven:ias'] },
      { id: 'bc:Atresmedia', name: 'Atresmedia', jur: 'jur:ES', publicService: false, subtitle: 'Spain ATV & CTV Leader', vendors: ['ven:smartclip', 'ven:dv', 'ven:ias'] },
      { id: 'bc:Mediaset', name: 'Mediaset', jur: 'jur:IT', publicService: false, subtitle: 'Italy Addressable TV Network', vendors: ['ven:smartclip', 'ven:ias', 'ven:moat'] },
      { id: 'bc:RTL_NL', name: 'RTL_NL', jur: 'jur:NL', publicService: false, subtitle: 'RTL Nederland / Videoland', vendors: ['ven:smartclip', 'ven:rtl', 'ven:dv', 'ven:ias'] },
    ];

    for (const b of broadcasters) {
      this.addNode({
        id: b.id,
        type: 'BROADCASTER',
        label: b.name,
        subtitle: b.subtitle,
        metadata: {
          broadcaster: b.name,
          isPublicService: b.publicService,
          noCommercialAdsAfter20: b.publicService,
        },
      });
      this.addEdge(b.id, b.jur, 'OPERATES_IN', 'operates in');
      if (b.publicService) {
        this.addEdge(b.id, 'stat:RSTV_PUBLIC_20', 'HAS_POLICY', 'subject to');
      }
      for (const v of b.vendors) {
        this.addEdge(b.id, v, 'TRUSTS_VENDOR', 'TCF v2.2 allowed');
      }
    }

    // 4. Ad Formats & Device Runtimes
    this.addNode({ id: 'fmt:L_BANNER', type: 'AD_FORMAT', label: 'HbbTV L-Banner', subtitle: 'Split-screen Switch-In', metadata: { blockedPositions: ['BOTTOM_RIGHT'] } });
    this.addNode({ id: 'fmt:SSR', type: 'AD_FORMAT', label: 'Single Spot Replacement', subtitle: 'Addressable Linear SSAI', metadata: { blockedPositions: [] } });
    this.addNode({ id: 'fmt:INTERMISSION', type: 'AD_FORMAT', label: 'ATV Intermission', subtitle: 'Pause / Switch-in overlay', metadata: { blockedPositions: [] } });
    this.addNode({ id: 'fmt:CTV_POD', type: 'AD_FORMAT', label: 'CTV Midroll Pod', subtitle: 'Dynamic OpenRTB 2.6 Pod', metadata: { blockedPositions: [] } });

    this.addNode({ id: 'dev:HbbTV_2_0_4', type: 'DEVICE_RUNTIME', label: 'HbbTV 2.0.4', subtitle: 'EU Broadcast Smart TV', metadata: { maxLatencyMs: 120, supportsOmidJs: false, preferredFps: 25 } });
    this.addNode({ id: 'dev:Samsung_Tizen_CTV', type: 'DEVICE_RUNTIME', label: 'Samsung Tizen CTV', subtitle: 'Tizen SSAI / HLS', metadata: { maxLatencyMs: 140, supportsOmidJs: true, preferredFps: 25 } });
    this.addNode({ id: 'dev:Apple_tvOS', type: 'DEVICE_RUNTIME', label: 'Apple tvOS', subtitle: 'HLS / Strict HTTPS + TLS 1.3', metadata: { maxLatencyMs: 150, supportsOmidJs: true, preferredFps: 25 } });
    this.addNode({ id: 'dev:Web_OTT', type: 'DEVICE_RUNTIME', label: 'Web OTT', subtitle: 'Browser DASH/HLS', metadata: { maxLatencyMs: 180, supportsOmidJs: true, preferredFps: 25 } });

    this.addEdge('bc:RTL+', 'fmt:L_BANNER', 'SUPPORTS_FORMAT', 'supports');
    this.addEdge('bc:RTL+', 'fmt:SSR', 'SUPPORTS_FORMAT', 'supports');
    this.addEdge('bc:VOX', 'fmt:INTERMISSION', 'SUPPORTS_FORMAT', 'supports');
    this.addEdge('bc:Atresmedia', 'fmt:L_BANNER', 'SUPPORTS_FORMAT', 'supports');
    this.addEdge('dev:HbbTV_2_0_4', 'fmt:L_BANNER', 'COMPATIBLE_WITH', 'native');
    this.addEdge('dev:HbbTV_2_0_4', 'fmt:SSR', 'COMPATIBLE_WITH', 'SSAI');
    this.addEdge('dev:Apple_tvOS', 'fmt:L_BANNER', 'INCOMPATIBLE_WITH', 'no HbbTV stack');
    this.addEdge('dev:Apple_tvOS', 'fmt:CTV_POD', 'COMPATIBLE_WITH', 'native');
    this.addEdge('dev:Samsung_Tizen_CTV', 'fmt:CTV_POD', 'COMPATIBLE_WITH', 'native');

    // 5. IAB Taxonomy Hierarchy (Parent -> Child)
    this.addNode({ id: 'iab:AUTOMOTIVE', type: 'IAB_CATEGORY', label: 'IAB-2 Automotive', subtitle: 'Parent Sector', metadata: { iabCode: 'IAB2', ageGated: false } });
    this.addNode({ id: 'iab:AUTOMOTIVE_EV', type: 'IAB_CATEGORY', label: 'Automotive EV', subtitle: 'Electric Vehicles', metadata: { iabCode: 'IAB2-EV', ageGated: false } });
    this.addNode({ id: 'iab:AUTOMOTIVE_ICE', type: 'IAB_CATEGORY', label: 'Automotive ICE/Hybrid', subtitle: 'Combustion & Hybrid', metadata: { iabCode: 'IAB2-ICE', ageGated: false } });
    this.addEdge('iab:AUTOMOTIVE_EV', 'iab:AUTOMOTIVE', 'CHILD_OF', 'sub-category');
    this.addEdge('iab:AUTOMOTIVE_ICE', 'iab:AUTOMOTIVE', 'CHILD_OF', 'sub-category');

    this.addNode({ id: 'iab:FINANCE', type: 'IAB_CATEGORY', label: 'IAB-13 Personal Finance', subtitle: 'Parent Sector', metadata: { iabCode: 'IAB13', ageGated: false } });
    this.addNode({ id: 'iab:FINTECH', type: 'IAB_CATEGORY', label: 'FinTech & Neobanks', subtitle: 'Digital Banking', metadata: { iabCode: 'IAB13-FT', ageGated: false } });
    this.addNode({ id: 'iab:RETAIL_BANKING', type: 'IAB_CATEGORY', label: 'Retail Banking', subtitle: 'Traditional Banking', metadata: { iabCode: 'IAB13-RB', ageGated: false } });
    this.addEdge('iab:FINTECH', 'iab:FINANCE', 'CHILD_OF', 'sub-category');
    this.addEdge('iab:RETAIL_BANKING', 'iab:FINANCE', 'CHILD_OF', 'sub-category');

    this.addNode({ id: 'iab:AGE_GATED', type: 'IAB_CATEGORY', label: 'Age-Restricted (18+)', subtitle: 'Watershed Controlled', metadata: { iabCode: 'IAB-SENSITIVE', ageGated: true } });
    this.addNode({ id: 'iab:SPIRITS_ALCOHOL', type: 'IAB_CATEGORY', label: 'Spirits & Alcohol', subtitle: 'Age-Gated Beverage', metadata: { iabCode: 'IAB8-5', ageGated: true } });
    this.addNode({ id: 'iab:SPORTS_BETTING', type: 'IAB_CATEGORY', label: 'Sports Betting', subtitle: 'GlüStV / JMStV Restricted', metadata: { iabCode: 'IAB9-7', ageGated: true } });
    this.addEdge('iab:SPIRITS_ALCOHOL', 'iab:AGE_GATED', 'CHILD_OF', 'regulated');
    this.addEdge('iab:SPORTS_BETTING', 'iab:AGE_GATED', 'CHILD_OF', 'regulated');
    this.addEdge('stat:JMSTV_6', 'iab:AGE_GATED', 'RESTRICTS_CATEGORY', 'post-20:00 only');

    this.addNode({ id: 'iab:ENTERTAINMENT', type: 'IAB_CATEGORY', label: 'IAB-1 Arts & Entertainment', subtitle: 'Parent Sector', metadata: { iabCode: 'IAB1', ageGated: false } });
    this.addNode({ id: 'iab:STREAMING_ENTERTAINMENT', type: 'IAB_CATEGORY', label: 'Streaming & OTT', subtitle: 'SVOD / AVOD', metadata: { iabCode: 'IAB1-7', ageGated: false } });
    this.addEdge('iab:STREAMING_ENTERTAINMENT', 'iab:ENTERTAINMENT', 'CHILD_OF', 'sub-category');

    this.addNode({ id: 'iab:TRAVEL_AIRLINES', type: 'IAB_CATEGORY', label: 'Travel & Airlines', subtitle: 'Aviation', metadata: { iabCode: 'IAB20-1', ageGated: false } });
    this.addNode({ id: 'iab:CLEAN_TECH', type: 'IAB_CATEGORY', label: 'Clean Tech & Energy', subtitle: 'B2B / Energy', metadata: { iabCode: 'IAB19-CT', ageGated: false } });
    this.addNode({ id: 'iab:FMCG', type: 'IAB_CATEGORY', label: 'FMCG & Consumer Goods', subtitle: 'Retail', metadata: { iabCode: 'IAB22', ageGated: false } });

    // 6. Holding Companies & Advertisers
    this.addNode({ id: 'hc:GEELY', type: 'HOLDING_COMPANY', label: 'Geely Holding Group', subtitle: 'Polestar · Volvo · Lotus', metadata: {} });
    this.addNode({ id: 'hc:VW_GROUP', type: 'HOLDING_COMPANY', label: 'Volkswagen Group', subtitle: 'VW · Audi · Porsche · Cupra', metadata: {} });
    this.addNode({ id: 'hc:MERCEDES', type: 'HOLDING_COMPANY', label: 'Mercedes-Benz Group', subtitle: 'Mercedes-Benz · AMG', metadata: {} });
    this.addNode({ id: 'hc:RTL_GROUP', type: 'HOLDING_COMPANY', label: 'RTL Group / Bertelsmann', subtitle: 'RTL+ · VOX · smartclip', metadata: {} });
    this.addNode({ id: 'hc:N26', type: 'HOLDING_COMPANY', label: 'N26 Group', subtitle: 'Independent Neobank', metadata: {} });
    this.addNode({ id: 'hc:TRADE_REPUBLIC', type: 'HOLDING_COMPANY', label: 'Trade Republic Holding', subtitle: 'Brokerage & FinTech', metadata: {} });
    this.addNode({ id: 'hc:CALEDONIA', type: 'HOLDING_COMPANY', label: 'Caledonia Spirits Group', subtitle: 'Premium Spirits', metadata: {} });
    this.addNode({ id: 'hc:LUFTHANSA', type: 'HOLDING_COMPANY', label: 'Lufthansa Group', subtitle: 'LH · Swiss · Eurowings', metadata: {} });

    const advertisers: Array<{ id: string; name: string; hc: string; cat: string }> = [
      { id: 'adv:polestar', name: 'Polestar Automotive GmbH', hc: 'hc:GEELY', cat: 'iab:AUTOMOTIVE_EV' },
      { id: 'adv:vw', name: 'Volkswagen AG', hc: 'hc:VW_GROUP', cat: 'iab:AUTOMOTIVE_EV' },
      { id: 'adv:audi', name: 'Audi AG', hc: 'hc:VW_GROUP', cat: 'iab:AUTOMOTIVE_ICE' },
      { id: 'adv:mercedes', name: 'Mercedes-Benz EQ', hc: 'hc:MERCEDES', cat: 'iab:AUTOMOTIVE_EV' },
      { id: 'adv:rtl_orig', name: 'RTL+ Originals', hc: 'hc:RTL_GROUP', cat: 'iab:STREAMING_ENTERTAINMENT' },
      { id: 'adv:n26', name: 'N26 Bank AG', hc: 'hc:N26', cat: 'iab:FINTECH' },
      { id: 'adv:traderepublic', name: 'Trade Republic', hc: 'hc:TRADE_REPUBLIC', cat: 'iab:FINTECH' },
      { id: 'adv:caledonia', name: 'Caledonia Spirits AG', hc: 'hc:CALEDONIA', cat: 'iab:SPIRITS_ALCOHOL' },
      { id: 'adv:lufthansa', name: 'Lufthansa Group', hc: 'hc:LUFTHANSA', cat: 'iab:TRAVEL_AIRLINES' },
    ];

    for (const a of advertisers) {
      this.addNode({ id: a.id, type: 'ADVERTISER', label: a.name, metadata: { advertiser: a.name } });
      this.addEdge(a.id, a.hc, 'SUBSIDIARY_OF', 'owned by');
      this.addEdge(a.id, a.cat, 'BELONGS_TO', 'category');
    }

    // 7. Verification Vendors & DSP Supply Chain
    this.addNode({ id: 'ven:smartclip', type: 'VENDOR', label: 'smartclip CDN & Tracking', subtitle: 'smartclip.net / smartclip.tv', metadata: { domains: ['smartclip.net', 'smartclip.tv'], tcfId: 115, firstParty: true } });
    this.addNode({ id: 'ven:rtl', type: 'VENDOR', label: 'RTL Group AdTech', subtitle: 'rtl.de', metadata: { domains: ['rtl.de'], tcfId: 404, firstParty: true } });
    this.addNode({ id: 'ven:dv', type: 'VENDOR', label: 'DoubleVerify', subtitle: 'doubleverify.com (TCF #126)', metadata: { domains: ['doubleverify.com'], tcfId: 126, firstParty: false } });
    this.addNode({ id: 'ven:ias', type: 'VENDOR', label: 'Integral Ad Science (IAS)', subtitle: 'iasds01.com (TCF #278)', metadata: { domains: ['iasds01.com'], tcfId: 278, firstParty: false } });
    this.addNode({ id: 'ven:moat', type: 'VENDOR', label: 'Oracle Moat', subtitle: 'moatads.com', metadata: { domains: ['moatads.com'], tcfId: 277, firstParty: false } });

    this.addNode({ id: 'dsp:smartx', type: 'DSP', label: 'smartx AdServer (InLine)', subtitle: 'Zero-hop SSAI Direct', metadata: { avgLatencyMs: 28, wrapperRisk: false } });
    this.addNode({ id: 'dsp:ttd', type: 'DSP', label: 'The Trade Desk PMP', subtitle: 'OpenRTB 2.6 Partner', metadata: { avgLatencyMs: 68, wrapperRisk: false } });
    this.addNode({ id: 'dsp:agency_wrapper', type: 'DSP', label: 'ThirdPartyAgencyDSP', subtitle: 'Legacy VAST 3.0 Wrapper', metadata: { avgLatencyMs: 145, wrapperRisk: true } });

    this.addEdge('dsp:smartx', 'ven:smartclip', 'FIRES_TRACKER', 'primary beacon');
    this.addEdge('dsp:ttd', 'ven:dv', 'FIRES_TRACKER', 'verification');
    this.addEdge('dsp:ttd', 'ven:ias', 'FIRES_TRACKER', 'verification');
    this.addEdge('adv:caledonia', 'dsp:agency_wrapper', 'USES_DSP', 'legacy tag');
    this.addEdge('adv:polestar', 'dsp:smartx', 'USES_DSP', 'PG direct');
    this.addEdge('adv:n26', 'dsp:smartx', 'USES_DSP', '1P DME');
    this.addEdge('adv:traderepublic', 'dsp:ttd', 'USES_DSP', 'PMP deal');

    // 8. Historical QA Precedents (for GraphRAG institutional memory)
    this.addNode({
      id: 'prec:caledonia_vox',
      type: 'PRECEDENT',
      label: 'Q3 VOX Wrapper Drop Incident',
      subtitle: 'Caledonia Spirits · -85ms latency after migrating to smartx InLine',
      metadata: {
        summary: 'Caledonia Spirits failed 3 QA cycles on VOX last quarter due to ThirdPartyAgencyDSP VAST 3.0 HTTP wrappers; migrating to smartx InLine CDN eliminated 100% of pod drops and reduced auction latency by 85ms.',
      },
    });
    this.addNode({
      id: 'prec:zdf_prime',
      type: 'PRECEDENT',
      label: 'ZDF Post-20:00 Rejection Precedent',
      subtitle: 'MStV §39 Public Broadcast Restriction',
      metadata: {
        summary: 'Public service channels (ZDF/ARD) strictly reject commercial spots scheduled after 20:00 (PRIME_TIME_20_23 / LATE_NIGHT_23_06) under MStV § 39; re-flighting to ACCESS_PRIME_18_20 or switching to RTL+/VOX resolves the block.',
      },
    });
    this.addNode({
      id: 'prec:hbbtv_red_btn',
      type: 'PRECEDENT',
      label: 'HbbTV L-Banner Occlusion Fix',
      subtitle: 'RTL+ Switch-In Safe-Zone Standard',
      metadata: {
        summary: 'Bottom-right disclaimer badges on HbbTV L-Banners are occluded by the Red/Yellow Smart TV prompt on 68% of Samsung/LG sets; TOP_LEFT with 24px font passes all RTL+ QA checks on first review.',
      },
    });

    this.addEdge('adv:caledonia', 'prec:caledonia_vox', 'HISTORICAL_INCIDENT', 'prior QA');
    this.addEdge('dsp:agency_wrapper', 'prec:caledonia_vox', 'HISTORICAL_INCIDENT', 'root cause');
    this.addEdge('bc:ZDF', 'prec:zdf_prime', 'HISTORICAL_INCIDENT', 'policy precedent');
    this.addEdge('fmt:L_BANNER', 'prec:hbbtv_red_btn', 'HISTORICAL_INCIDENT', 'layout precedent');
  }

  getNode(id: string): KgNode | undefined {
    return this.nodes.get(id);
  }

  getOutgoing(nodeId: string, relation?: KgRelationType): KgEdge[] {
    return this.edges.filter((e) => e.source === nodeId && (!relation || e.relation === relation));
  }

  getIncoming(nodeId: string, relation?: KgRelationType): KgEdge[] {
    return this.edges.filter((e) => e.target === nodeId && (!relation || e.relation === relation));
  }

  getBroadcasterPolicyProfile(broadcaster: BroadcasterId): BroadcasterPolicyProfile {
    const bcNodeId = `bc:${broadcaster}`;
    const bcNode = this.nodes.get(bcNodeId);
    const jurEdge = this.getOutgoing(bcNodeId, 'OPERATES_IN')[0];
    const jurNode = jurEdge ? this.nodes.get(jurEdge.target) : this.nodes.get('jur:DE');
    const jurId = jurNode?.id ?? 'jur:DE';

    const statuteEdges = [
      ...this.getOutgoing(jurId, 'ENFORCES'),
      ...this.getOutgoing(bcNodeId, 'HAS_POLICY'),
    ];
    const statutes = Array.from(new Set(statuteEdges.map((e) => e.target)))
      .map((id) => this.nodes.get(id))
      .filter((n): n is KgNode => Boolean(n));

    const isPublicService = Boolean(bcNode?.metadata.isPublicService);
    const noCommercialAdsAfter20 = Boolean(bcNode?.metadata.noCommercialAdsAfter20);

    // Determine localized ad label statute
    const labelStatute = statutes.find((s) => Array.isArray(s.metadata.requiredLabels));
    const requiredAdLabels = (labelStatute?.metadata.requiredLabels as string[]) ?? ['werbung', 'anzeige'];
    const preferredAdLabel = (labelStatute?.metadata.preferredLabel as string) ?? 'Werbung';
    const minFontPx = (labelStatute?.metadata.minFontPx as number) ?? 22;

    const ageStatute = statutes.find((s) => typeof s.metadata.requiredCopy === 'string');
    const ageGateRequiredCopy = (ageStatute?.metadata.requiredCopy as string) ?? 'Ab 18 Jahren';
    const ageGateWatershedHour = (ageStatute?.metadata.watershedHour as number) ?? 20;

    // Allowed TCF v2.2 vendors for this broadcaster
    const vendorEdges = this.getOutgoing(bcNodeId, 'TRUSTS_VENDOR');
    const allowedVendorDomains: string[] = [];
    const allowedVendorNames: string[] = [];
    for (const ve of vendorEdges) {
      const vNode = this.nodes.get(ve.target);
      if (vNode) {
        allowedVendorNames.push(vNode.label);
        const domains = vNode.metadata.domains;
        if (Array.isArray(domains)) {
          allowedVendorDomains.push(...domains);
        }
      }
    }

    return {
      broadcaster,
      market: String(jurNode?.metadata.market ?? 'DE'),
      jurisdictionName: jurNode?.label ?? 'Germany (DE)',
      isPublicService,
      noCommercialAdsAfter20,
      requiredAdLabels,
      preferredAdLabel,
      minFontPx,
      minContrast: 4.5,
      hbbtvBlockedPositions: ['BOTTOM_RIGHT'],
      ageGateWatershedHour,
      ageGateRequiredCopy,
      applicableStatutes: statutes
        .filter((s) => isPublicService || s.id !== 'stat:RSTV_PUBLIC_20')
        .map((s) => `${s.label}: ${s.subtitle}`),
      allowedVendorDomains,
      allowedVendorNames,
    };
  }

  resolveVendorByHostname(hostname: string, broadcaster?: BroadcasterId): {
    trustedVendor: boolean;
    vendorName: string;
    tcfAllowedOnBroadcaster: boolean;
  } {
    const normalizedHost = hostname.toLowerCase();
    const allVendors = Array.from(this.nodes.values()).filter((n) => n.type === 'VENDOR');
    const matched = allVendors.find((v) => {
      const domains = v.metadata.domains;
      if (!Array.isArray(domains)) return false;
      return domains.some((d) => normalizedHost === d || normalizedHost.endsWith(`.${d}`));
    });

    if (!matched) {
      return {
        trustedVendor: false,
        vendorName: 'Unverified External Host',
        tcfAllowedOnBroadcaster: false,
      };
    }

    if (!broadcaster) {
      return {
        trustedVendor: true,
        vendorName: matched.label,
        tcfAllowedOnBroadcaster: true,
      };
    }

    const bcEdges = this.getOutgoing(`bc:${broadcaster}`, 'TRUSTS_VENDOR');
    const tcfAllowedOnBroadcaster = bcEdges.some((e) => e.target === matched.id);

    return {
      trustedVendor: true,
      vendorName: matched.label,
      tcfAllowedOnBroadcaster,
    };
  }

  resolveAdvertiserTaxonomy(advertiser: string, category: string, explicitParent?: string): TaxonomyResolution {
    const advNode = Array.from(this.nodes.values()).find(
      (n) =>
        n.type === 'ADVERTISER' &&
        (n.label.toLowerCase() === advertiser.toLowerCase() ||
          advertiser.toLowerCase().includes(n.label.toLowerCase().split(' ')[0]))
    );

    let parentCompany = explicitParent || 'Independent Advertiser';
    if (advNode) {
      const hcEdge = this.getOutgoing(advNode.id, 'SUBSIDIARY_OF')[0];
      const hcNode = hcEdge ? this.nodes.get(hcEdge.target) : undefined;
      if (hcNode) parentCompany = hcNode.label;
    }

    const catNode = this.nodes.get(`iab:${category}`);
    const parentCatEdge = catNode ? this.getOutgoing(catNode.id, 'CHILD_OF')[0] : undefined;
    const parentCatNode = parentCatEdge ? this.nodes.get(parentCatEdge.target) : undefined;

    const parentCategory = parentCatNode ? parentCatNode.id.replace('iab:', '') : category;
    const iabPath = parentCatNode
      ? [parentCatNode.label, catNode?.label ?? category]
      : [catNode?.label ?? category];

    const isAgeGated = Boolean(catNode?.metadata.ageGated || parentCatNode?.metadata.ageGated);

    return {
      advertiser,
      parentCompany,
      category,
      parentCategory,
      iabPath,
      isAgeGated,
    };
  }

  checkCompetitiveConflict(
    candidate: { advertiser: string; category: string; parentCompany?: string },
    selected: Array<{ advertiser: string; category: string; parentCompany?: string }>,
    mode: CompetitiveSeparationMode
  ): { conflict: boolean; reason?: string; graphPath?: string } {
    if (mode === 'OFF') return { conflict: false };

    const candTax = this.resolveAdvertiserTaxonomy(
      candidate.advertiser,
      candidate.category,
      candidate.parentCompany
    );

    for (const placed of selected) {
      const placedTax = this.resolveAdvertiserTaxonomy(
        placed.advertiser,
        placed.category,
        placed.parentCompany
      );

      if (placed.category === candidate.category) {
        return {
          conflict: true,
          reason: `Competitive separation (${mode}): category ${candidate.category} already occupied by ${placed.advertiser}`,
          graphPath: `${candidate.advertiser} → [${candidate.category}] ← ${placed.advertiser}`,
        };
      }

      if (
        (mode === 'IAB_PARENT_CATEGORY' || mode === 'HOLDING_COMPANY') &&
        candTax.parentCategory === placedTax.parentCategory
      ) {
        return {
          conflict: true,
          reason: `KG IAB Taxonomy conflict: ${candidate.advertiser} (${candidate.category}) and ${placed.advertiser} (${placed.category}) share parent sector ${candTax.parentCategory}`,
          graphPath: `${candidate.advertiser} → ${candidate.category} → [Parent: ${candTax.parentCategory}] ← ${placed.category} ← ${placed.advertiser}`,
        };
      }

      if (
        mode === 'HOLDING_COMPANY' &&
        candTax.parentCompany !== 'Independent Advertiser' &&
        candTax.parentCompany === placedTax.parentCompany
      ) {
        return {
          conflict: true,
          reason: `KG Holding-Company conflict: ${candidate.advertiser} and ${placed.advertiser} both belong to ${candTax.parentCompany}`,
          graphPath: `${candidate.advertiser} → [Holding: ${candTax.parentCompany}] ← ${placed.advertiser}`,
        };
      }
    }

    return { conflict: false };
  }

  extractCreativeSubgraph(spec: CreativeSpec): GraphContextSummary {
    const profile = this.getBroadcasterPolicyProfile(spec.broadcasterTarget);
    const taxonomy = this.resolveAdvertiserTaxonomy(spec.advertiser, spec.category, spec.parentCompany);

    const precedents: string[] = [];
    const bcPrecEdges = this.getOutgoing(`bc:${spec.broadcasterTarget}`, 'HISTORICAL_INCIDENT');
    for (const e of bcPrecEdges) {
      const p = this.nodes.get(e.target);
      if (p?.metadata.summary) precedents.push(String(p.metadata.summary));
    }

    if (spec.adFormat === 'HBBTV_SPLIT_SCREEN_L_BANNER') {
      const fmtPrec = this.nodes.get('prec:hbbtv_red_btn');
      if (fmtPrec?.metadata.summary) precedents.push(String(fmtPrec.metadata.summary));
    }

    const advNode = Array.from(this.nodes.values()).find(
      (n) => n.type === 'ADVERTISER' && n.label.toLowerCase() === spec.advertiser.toLowerCase()
    );
    if (advNode) {
      for (const e of this.getOutgoing(advNode.id, 'HISTORICAL_INCIDENT')) {
        const p = this.nodes.get(e.target);
        if (p?.metadata.summary) precedents.push(String(p.metadata.summary));
      }
    }

    // Count reachable 2-hop neighborhood around broadcaster & advertiser
    const visitedNodes = new Set<string>([`bc:${spec.broadcasterTarget}`]);
    if (advNode) visitedNodes.add(advNode.id);
    const visitedEdges = new Set<string>();
    const queue = Array.from(visitedNodes).map((id) => ({ id, depth: 0 }));

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.depth >= 2) continue;
      for (const edge of this.edges) {
        if (edge.source === current.id || edge.target === current.id) {
          visitedEdges.add(edge.id);
          const next = edge.source === current.id ? edge.target : edge.source;
          if (!visitedNodes.has(next)) {
            visitedNodes.add(next);
            queue.push({ id: next, depth: current.depth + 1 });
          }
        }
      }
    }

    return {
      broadcasterNodeId: `bc:${spec.broadcasterTarget}`,
      jurisdiction: profile.jurisdictionName,
      applicableStatutes: profile.applicableStatutes,
      parentCompany: taxonomy.parentCompany,
      iabTaxonomyPath: taxonomy.iabPath,
      allowedVendors: profile.allowedVendorNames,
      historicalPrecedents: Array.from(new Set(precedents)),
      subgraphNodeCount: visitedNodes.size,
      subgraphEdgeCount: visitedEdges.size,
    };
  }

  computeBlastRadius(nodeId: string, creatives: CreativeSpec[]): BlastRadiusResult | null {
    const origin = this.nodes.get(nodeId);
    if (!origin) return null;

    const impactedNodeIds = new Set<string>([nodeId]);
    const impactedEdgeIds = new Set<string>();
    const queue: Array<{ id: string; depth: number }> = [{ id: nodeId, depth: 0 }];

    while (queue.length > 0) {
      const { id, depth } = queue.shift()!;
      if (depth >= 2) continue;
      for (const edge of this.edges) {
        if (edge.source === id || edge.target === id) {
          impactedEdgeIds.add(edge.id);
          const neighbor = edge.source === id ? edge.target : edge.source;
          if (!impactedNodeIds.has(neighbor)) {
            impactedNodeIds.add(neighbor);
            queue.push({ id: neighbor, depth: depth + 1 });
          }
        }
      }
    }

    const impactedBroadcasters = Array.from(impactedNodeIds)
      .map((id) => this.nodes.get(id))
      .filter((n): n is KgNode => Boolean(n && n.type === 'BROADCASTER'))
      .map((n) => n.label);

    const impactedCreatives: BlastRadiusResult['impactedCreatives'] = [];
    for (const c of creatives) {
      if (origin.type === 'VENDOR') {
        const domains = (origin.metadata.domains as string[]) ?? [];
        const usesVendor = domains.some((d) => c.vastXml.includes(d));
        const onImpactedBc = impactedBroadcasters.includes(c.broadcasterTarget);
        if (usesVendor || onImpactedBc) {
          impactedCreatives.push({
            id: c.id,
            title: c.title,
            broadcaster: c.broadcasterTarget,
            reason: usesVendor
              ? `VAST tag directly fires ${origin.label} tracker beacons`
              : `Flights on ${c.broadcasterTarget} where ${origin.label} holds TCF v2.2 trust`,
          });
        }
      } else if (origin.type === 'BROADCASTER' && c.broadcasterTarget === origin.label) {
        impactedCreatives.push({
          id: c.id,
          title: c.title,
          broadcaster: c.broadcasterTarget,
          reason: `Directly targeted to ${origin.label}`,
        });
      } else if (origin.type === 'STATUTE' || origin.type === 'JURISDICTION') {
        if (impactedBroadcasters.includes(c.broadcasterTarget)) {
          impactedCreatives.push({
            id: c.id,
            title: c.title,
            broadcaster: c.broadcasterTarget,
            reason: `Broadcaster ${c.broadcasterTarget} operates under ${origin.label}`,
          });
        }
      } else if (origin.type === 'DSP') {
        if (c.vastXml.toLowerCase().includes(origin.label.split(' ')[0].toLowerCase())) {
          impactedCreatives.push({
            id: c.id,
            title: c.title,
            broadcaster: c.broadcasterTarget,
            reason: `Creative VAST AdSystem routes through ${origin.label}`,
          });
        }
      } else if (origin.type === 'HOLDING_COMPANY' || origin.type === 'IAB_CATEGORY') {
        const tax = this.resolveAdvertiserTaxonomy(c.advertiser, c.category, c.parentCompany);
        if (
          tax.parentCompany === origin.label ||
          `iab:${c.category}` === origin.id ||
          `iab:${tax.parentCategory}` === origin.id
        ) {
          impactedCreatives.push({
            id: c.id,
            title: c.title,
            broadcaster: c.broadcasterTarget,
            reason: `Advertiser ${c.advertiser} maps into ${origin.label}`,
          });
        }
      } else if (origin.type === 'AD_FORMAT') {
        const formatMatch =
          (origin.id === 'fmt:L_BANNER' && c.adFormat === 'HBBTV_SPLIT_SCREEN_L_BANNER') ||
          (origin.id === 'fmt:SSR' && c.adFormat === 'SINGLE_SPOT_REPLACEMENT') ||
          (origin.id === 'fmt:INTERMISSION' && c.adFormat === 'ATV_INTERMISSION') ||
          (origin.id === 'fmt:CTV_POD' && c.adFormat === 'CTV_MIDROLL_POD');
        if (formatMatch) {
          impactedCreatives.push({
            id: c.id,
            title: c.title,
            broadcaster: c.broadcasterTarget,
            reason: `Uses ${origin.label} runtime template`,
          });
        }
      }
    }

    const estimatedAtRiskRevenuePct = Math.min(
      95,
      Math.max(8, Math.round((impactedCreatives.length / Math.max(1, creatives.length)) * 65 + impactedBroadcasters.length * 6))
    );

    const mitigationPlan =
      origin.type === 'VENDOR'
        ? `Activate smartx server-side proxy fallback for ${origin.label} and re-verify TCF v2.2 consent strings on ${impactedBroadcasters.join(', ') || 'affected broadcasters'}.`
        : origin.type === 'DSP'
          ? `Circuit-break ${origin.label} wrapper redirects, promote direct smartx InLine mezzanine tags, and widen fallback PMP fill.`
          : origin.type === 'STATUTE' || origin.type === 'JURISDICTION'
            ? `Trigger automated re-audit across all ${impactedCreatives.length} campaign(s) on ${impactedBroadcasters.join(', ') || 'affected inventory'} before next SSAI manifest refresh.`
            : `Re-evaluate competitive separation and pod pacing rules across ${impactedCreatives.length} linked creative(s) in smartx Studio.`;

    return {
      originNode: origin,
      impactedNodeIds: Array.from(impactedNodeIds),
      impactedEdgeIds: Array.from(impactedEdgeIds),
      impactedBroadcasters,
      impactedCreatives,
      estimatedAtRiskRevenuePct,
      mitigationPlan,
    };
  }

  getSnapshot(lens: GraphLens = 'all'): KgGraphSnapshot {
    const allowedTypesByLens: Record<GraphLens, KgNodeType[]> = {
      all: [
        'JURISDICTION',
        'STATUTE',
        'BROADCASTER',
        'AD_FORMAT',
        'ADVERTISER',
        'HOLDING_COMPANY',
        'IAB_CATEGORY',
        'VENDOR',
        'DSP',
        'DEVICE_RUNTIME',
        'PRECEDENT',
      ],
      policy: ['JURISDICTION', 'STATUTE', 'BROADCASTER', 'AD_FORMAT', 'PRECEDENT'],
      taxonomy: ['HOLDING_COMPANY', 'ADVERTISER', 'IAB_CATEGORY'],
      supplychain: ['BROADCASTER', 'VENDOR', 'DSP', 'ADVERTISER', 'PRECEDENT'],
      devices: ['BROADCASTER', 'AD_FORMAT', 'DEVICE_RUNTIME'],
    };

    const allowed = new Set(allowedTypesByLens[lens]);
    const nodes = Array.from(this.nodes.values()).filter((n) => allowed.has(n.type));
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = this.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));

    const byType: Record<string, number> = {};
    for (const n of nodes) {
      byType[n.type] = (byType[n.type] ?? 0) + 1;
    }

    return {
      nodes,
      edges,
      stats: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        byType,
      },
    };
  }
}

export const knowledgeGraph = new AdTechKnowledgeGraph();
