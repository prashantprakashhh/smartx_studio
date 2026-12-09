import { BidderCandidate, CreativeSpec } from './types';

export const VALID_VAST_42 = `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="4.2" xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <Ad id="SMARTX-DE-90412" sequence="1">
    <InLine>
      <AdSystem version="8.4">smartx-adserver</AdSystem>
      <AdTitle>Polestar 4 DACH Launch CTV 30s</AdTitle>
      <Error><![CDATA[https://track.smartclip.net/err?ad=90412&code=[ERRORCODE]]]></Error>
      <Impression id="imp-primary"><![CDATA[https://track.smartclip.net/imp?ad=90412&cb=[CACHEBUSTING]]]></Impression>
      <Creatives>
        <Creative id="cr-90412" sequence="1">
          <UniversalAdId idRegistry="smartclip.tv">SMARTX-DE-90412</UniversalAdId>
          <Linear>
            <Duration>00:00:30</Duration>
            <TrackingEvents>
              <Tracking event="start"><![CDATA[https://track.smartclip.net/ev?t=start&ad=90412]]></Tracking>
              <Tracking event="firstQuartile"><![CDATA[https://track.smartclip.net/ev?t=q1&ad=90412]]></Tracking>
              <Tracking event="midpoint"><![CDATA[https://track.smartclip.net/ev?t=mid&ad=90412]]></Tracking>
              <Tracking event="thirdQuartile"><![CDATA[https://track.smartclip.net/ev?t=q3&ad=90412]]></Tracking>
              <Tracking event="complete"><![CDATA[https://track.smartclip.net/ev?t=complete&ad=90412]]></Tracking>
            </TrackingEvents>
            <MediaFiles>
              <Mezzanine delivery="progressive" type="video/mp4" width="1920" height="1080" codec="H.264">
                <![CDATA[https://cdn.smartclip.net/ssai/mezzanine/polestar4_1080p_23lufs.mp4]]>
              </Mezzanine>
              <MediaFile id="mf-1080p" delivery="progressive" type="video/mp4" width="1920" height="1080" bitrate="14500">
                <![CDATA[https://cdn.smartclip.net/ssai/mezzanine/polestar4_1080p_23lufs.mp4]]>
              </MediaFile>
            </MediaFiles>
          </Linear>
        </Creative>
      </Creatives>
    </InLine>
  </Ad>
</VAST>`;

export const BROKEN_VAST_WRAPPER = `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="3.0">
  <Ad id="EXT-AGENCY-4419">
    <Wrapper>
      <AdSystem>ThirdPartyAgencyDSP</AdSystem>
      <VASTAdTagURI><![CDATA[http://insecure-ad-proxy.example.org/vast/redirect?id=4419]]></VASTAdTagURI>
      <Impression><![CDATA[http://insecure-ad-proxy.example.org/pixel?e=imp]]></Impression>
      <Creatives>
        <Creative>
          <Linear>
            <Duration>00:00:25</Duration>
            <TrackingEvents>
              <Tracking event="start"><![CDATA[https://unknown-unverified-tracker.io/start]]></Tracking>
            </TrackingEvents>
            <MediaFiles>
              <MediaFile delivery="progressive" type="video/mp4" width="1280" height="720" bitrate="4200">
                <![CDATA[https://cdn.agency.example/spot_720p_loud.mp4]]>
              </MediaFile>
            </MediaFiles>
          </Linear>
        </Creative>
      </Creatives>
    </Wrapper>
  </Ad>
</VAST>`;

export const INITIAL_CREATIVES: CreativeSpec[] = [
  {
    id: 'CR-2026-01',
    title: 'Polestar 4 — Electric Performance DACH',
    advertiser: 'Polestar Automotive GmbH',
    parentCompany: 'Geely Holding Group',
    category: 'AUTOMOTIVE_EV',
    market: 'DE',
    broadcasterTarget: 'RTL+',
    adFormat: 'SINGLE_SPOT_REPLACEMENT',
    universalAdId: 'SMARTX-DE-90412',
    widthPx: 1920,
    heightPx: 1080,
    durationSec: 30,
    bitrateKbps: 14500,
    frameRate: 25,
    loudnessLufs: -23.0,
    truePeakDbtp: -1.2,
    disclaimerText: 'Werbung',
    disclaimerFontPx: 24,
    disclaimerContrast: 7.4,
    disclaimerPosition: 'TOP_LEFT',
    accentColor: '#38BDF8',
    headline: 'POLESTAR 4 · ZERO TAILPIPE. PURE PRECISION.',
    subline: 'Ab sofort Probefahrt in Berlin, München & Hamburg buchen.',
    ctaLabel: 'Jetzt konfigurieren',
    daypart: 'PRIME_TIME_20_23',
    vastXml: VALID_VAST_42,
    approvalStatus: 'READY_FOR_SSAI',
    approvedBy: 'AdOps QA Lead',
    lastAuditedAt: '2026-12-09T14:20:00Z',
    auditTrail: [
      {
        id: 'log-1',
        timestamp: '2026-12-09T14:15:00Z',
        action: 'INGESTED',
        actor: 'smartx Ingest Pipeline',
        note: 'Mezzanine 1080p/25fps verified against RTL+ policy graph',
        score: 100,
      },
      {
        id: 'log-2',
        timestamp: '2026-12-09T14:20:00Z',
        action: 'APPROVED_FOR_SSAI',
        actor: 'AdOps QA Lead',
        note: 'Signed off for RTL+ SSAI stitching',
        score: 100,
      },
    ],
  },
  {
    id: 'CR-2026-02',
    title: 'HbbTV Switch-In L-Banner — RTL+ Champions Night',
    advertiser: 'RTL+ Originals',
    parentCompany: 'RTL Group / Bertelsmann',
    category: 'STREAMING_ENTERTAINMENT',
    market: 'DE',
    broadcasterTarget: 'RTL+',
    adFormat: 'HBBTV_SPLIT_SCREEN_L_BANNER',
    universalAdId: 'SMARTX-DE-90418',
    widthPx: 1920,
    heightPx: 1080,
    durationSec: 20,
    bitrateKbps: 12000,
    frameRate: 25,
    loudnessLufs: -18.2, // VIOLATION: EBU R128
    truePeakDbtp: -0.4, // VIOLATION: True peak
    disclaimerText: 'Ad', // VIOLATION: MStV requires Werbung
    disclaimerFontPx: 16, // VIOLATION: >= 22px
    disclaimerContrast: 2.6, // VIOLATION: >= 4.5:1
    disclaimerPosition: 'BOTTOM_RIGHT', // VIOLATION: HbbTV Red/Yellow button collision
    accentColor: '#F59E0B',
    headline: 'UEFA EUROPA LEAGUE · LIVE AUF RTL+',
    subline: 'Gelbe Taste drücken für Multi-Cam & Live-Statistiken',
    ctaLabel: 'Stream starten',
    daypart: 'PRIME_TIME_20_23',
    vastXml: VALID_VAST_42,
    approvalStatus: 'PENDING_REVIEW',
    auditTrail: [
      {
        id: 'log-3',
        timestamp: '2026-12-09T15:02:00Z',
        action: 'INGESTED',
        actor: 'Agency Upload Portal',
        note: 'Flagged by RTL+ HbbTV 2.0.4 Knowledge Graph gate',
      },
    ],
  },
  {
    id: 'CR-2026-03',
    title: 'Highland Single Malt — Late Evening Reserve',
    advertiser: 'Caledonia Spirits AG',
    parentCompany: 'Caledonia Spirits Group',
    category: 'SPIRITS_ALCOHOL',
    market: 'DE',
    broadcasterTarget: 'VOX',
    adFormat: 'ATV_INTERMISSION',
    widthPx: 1280, // VIOLATION: Below 1080p
    heightPx: 720,
    durationSec: 25,
    bitrateKbps: 4200, // VIOLATION: Below 8000 kbps
    frameRate: 25,
    loudnessLufs: -22.8,
    truePeakDbtp: -1.1,
    disclaimerText: 'Werbung · Ab 18 Jahren',
    disclaimerFontPx: 22,
    disclaimerContrast: 6.1,
    disclaimerPosition: 'TOP_LEFT',
    accentColor: '#EF4444',
    headline: 'CRAFTED FOR QUIET HOURS · 18 YEARS MATURED',
    subline: 'Genuss mit Verantwortung. Ab 18 Jahren.',
    ctaLabel: 'Mehr erfahren',
    daypart: 'ACCESS_PRIME_18_20', // VIOLATION: JMStV watershed
    vastXml: BROKEN_VAST_WRAPPER, // VIOLATION: VAST 3.0 wrapper + HTTP + unverified host
    approvalStatus: 'PENDING_REVIEW',
    auditTrail: [
      {
        id: 'log-4',
        timestamp: '2026-12-09T15:30:00Z',
        action: 'INGESTED',
        actor: 'ThirdPartyAgencyDSP',
        note: 'GraphRAG matched Q3 VOX Wrapper Drop Precedent',
      },
    ],
  },
  {
    id: 'CR-2026-04',
    title: 'VW ID.7 Tourer — ZDF Evening Flight',
    advertiser: 'Volkswagen AG',
    parentCompany: 'Volkswagen Group',
    category: 'AUTOMOTIVE_EV',
    market: 'DE',
    broadcasterTarget: 'ZDF',
    adFormat: 'SINGLE_SPOT_REPLACEMENT',
    universalAdId: 'SMARTX-DE-90455',
    widthPx: 1920,
    heightPx: 1080,
    durationSec: 20,
    bitrateKbps: 13800,
    frameRate: 25,
    loudnessLufs: -23.1,
    truePeakDbtp: -1.3,
    disclaimerText: 'Werbung',
    disclaimerFontPx: 24,
    disclaimerContrast: 6.8,
    disclaimerPosition: 'TOP_LEFT',
    accentColor: '#60A5FA',
    headline: 'DER NEUE VOLKSWAGEN ID.7 TOURER',
    subline: 'Bis zu 685 km Reichweite. Made in Germany.',
    ctaLabel: 'Jetzt entdecken',
    daypart: 'PRIME_TIME_20_23', // VIOLATION: ZDF Public Service post-20:00 commercial ban (MStV § 39)
    vastXml: VALID_VAST_42,
    approvalStatus: 'PENDING_REVIEW',
    auditTrail: [
      {
        id: 'log-5',
        timestamp: '2026-12-09T16:10:00Z',
        action: 'INGESTED',
        actor: 'DACH Media Agency',
        note: 'Targeted to ZDF Prime Time — pending Public Broadcast MStV § 39 check',
      },
    ],
  },
  {
    id: 'CR-2026-05',
    title: 'N26 Metal — Iberia CTV Midroll (Atresmedia)',
    advertiser: 'N26 Bank AG',
    parentCompany: 'N26 Group',
    category: 'FINTECH',
    market: 'ES',
    broadcasterTarget: 'Atresmedia',
    adFormat: 'CTV_MIDROLL_POD',
    universalAdId: 'SMARTX-ES-40120',
    widthPx: 1920,
    heightPx: 1080,
    durationSec: 15,
    bitrateKbps: 13800,
    frameRate: 25,
    loudnessLufs: -23.2,
    truePeakDbtp: -1.4,
    disclaimerText: 'Werbung', // VIOLATION: Atresmedia (ES) requires "Publicidad" under LGCA Art. 121!
    disclaimerFontPx: 24,
    disclaimerContrast: 6.4,
    disclaimerPosition: 'TOP_RIGHT',
    accentColor: '#10B981',
    headline: 'BANCA SIN COMISIONES OCULTAS · N26 METAL',
    subline: 'Abre tu cuenta en 8 minutos desde tu móvil.',
    ctaLabel: 'Abrir cuenta',
    daypart: 'PRIME_TIME_20_23',
    vastXml: VALID_VAST_42,
    approvalStatus: 'PENDING_REVIEW',
    auditTrail: [
      {
        id: 'log-6',
        timestamp: '2026-12-09T16:40:00Z',
        action: 'INGESTED',
        actor: 'Pan-EU Trafficking Desk',
        note: 'Cross-border DE→ES adaptation queued for Atresmedia LGCA verification',
      },
    ],
  },
];

export const INITIAL_POD_CANDIDATES: BidderCandidate[] = [
  {
    id: 'BID-01',
    demandSource: 'smartx PG Direct (RTL+)',
    dealType: 'PG_DIRECT',
    advertiser: 'Polestar Automotive GmbH',
    parentCompany: 'Geely Holding Group',
    category: 'AUTOMOTIVE_EV',
    cpmEur: 34.5,
    durationSec: 30,
    latencyMs: 42,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-02',
    demandSource: 'PubMatic OpenRTB 2.6',
    dealType: 'OPEN_RTB_2_6',
    advertiser: 'Audi AG',
    parentCompany: 'Volkswagen Group',
    category: 'AUTOMOTIVE_ICE', // Different exact category than EV, but SAME IAB Parent (AUTOMOTIVE)!
    cpmEur: 32.0,
    durationSec: 20,
    latencyMs: 64,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-03',
    demandSource: 'First-Party DME Audience Deal',
    dealType: 'FIRST_PARTY_DME',
    advertiser: 'N26 Bank AG',
    parentCompany: 'N26 Group',
    category: 'FINTECH',
    cpmEur: 28.9,
    durationSec: 25,
    latencyMs: 39,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-04',
    demandSource: 'The Trade Desk PMP',
    dealType: 'PMP_DEAL',
    advertiser: 'Trade Republic',
    parentCompany: 'Trade Republic Holding',
    category: 'FINTECH',
    cpmEur: 27.4,
    durationSec: 20,
    latencyMs: 74,
    frequencyCapOk: false, // Frequency cap exceeded for household
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-05',
    demandSource: 'Magnite CTV Private Deal',
    dealType: 'PMP_DEAL',
    advertiser: 'Lufthansa Group',
    parentCompany: 'Lufthansa Group',
    category: 'TRAVEL_AIRLINES',
    cpmEur: 26.5,
    durationSec: 20,
    latencyMs: 78,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-06',
    demandSource: 'External Agency Wrapper DSP',
    dealType: 'OPEN_RTB_2_6',
    advertiser: 'Caledonia Spirits AG',
    parentCompany: 'Caledonia Spirits Group',
    category: 'SPIRITS_ALCOHOL',
    cpmEur: 29.8,
    durationSec: 20,
    latencyMs: 145, // Exceeds 120ms CTV auction budget
    frequencyCapOk: true,
    vastValid: false,
    brandSafe: false,
  },
  {
    id: 'BID-07',
    demandSource: 'smartx House Promo Fill',
    dealType: 'PG_DIRECT',
    advertiser: 'RTL+ Originals',
    parentCompany: 'RTL Group / Bertelsmann',
    category: 'STREAMING_ENTERTAINMENT',
    cpmEur: 18.5,
    durationSec: 30,
    latencyMs: 18,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
  {
    id: 'BID-08',
    demandSource: 'smartx PMP Clean Energy',
    dealType: 'PMP_DEAL',
    advertiser: 'Siemens Energy',
    parentCompany: 'Siemens Group',
    category: 'CLEAN_TECH',
    cpmEur: 27.8,
    durationSec: 20,
    latencyMs: 36,
    frequencyCapOk: true,
    vastValid: true,
    brandSafe: true,
  },
];
