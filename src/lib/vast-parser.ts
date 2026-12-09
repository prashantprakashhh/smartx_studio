import { BroadcasterId, VastInspectionResult } from './types';
import { knowledgeGraph } from './knowledge-graph';

function parseDurationToSec(raw: string): number {
  const parts = raw.trim().split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

function stripCdata(raw: string): string {
  return raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(attrString)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function extractElements(xml: string, tagName: string): Array<{ attrs: Record<string, string>; body: string }> {
  // Uses strict tag boundary (?:\s|>|\/) so <MediaFile> never matches <MediaFiles>
  const regex = new RegExp(`<${tagName}(?=[\\s>/])([^>]*)>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const results: Array<{ attrs: Record<string, string>; body: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(xml)) !== null) {
    results.push({
      attrs: parseAttributes(m[1] ?? ''),
      body: stripCdata(m[2] ?? ''),
    });
  }
  return results;
}

function safeParseUrl(raw: string): { valid: boolean; httpsSecure: boolean; hostname: string } {
  try {
    const parsed = new URL(raw);
    return {
      valid: true,
      httpsSecure: parsed.protocol === 'https:',
      hostname: parsed.hostname.toLowerCase(),
    };
  } catch {
    return {
      valid: false,
      httpsSecure: false,
      hostname: 'invalid-url',
    };
  }
}

export function inspectVastXml(xml: string, broadcaster?: BroadcasterId): VastInspectionResult {
  // Strip XML comments before inspection
  const cleaned = xml.replace(/<!--[\s\S]*?-->/g, '').trim();
  const issues: string[] = [];
  const warnings: string[] = [];

  const hasVastOpen = /<VAST(?=[\s>])/i.test(cleaned);
  const hasVastClose = /<\/VAST>/i.test(cleaned);

  if (!cleaned.startsWith('<') || !hasVastOpen || !hasVastClose) {
    return {
      validXml: false,
      vastVersion: 'UNKNOWN',
      adSystem: 'UNKNOWN',
      isWrapper: false,
      wrapperDepth: 0,
      adId: 'N/A',
      universalAdId: null,
      hasMezzanine: false,
      hasOmidVerification: false,
      hasErrorBeacon: false,
      durationSec: 0,
      mediaFiles: [],
      trackingEvents: [],
      issues: ['Malformed or incomplete <VAST> root document'],
      warnings: [],
    };
  }

  const vastOpenMatch = cleaned.match(/<VAST(?=[\s>])([^>]*)>/i);
  const vastAttrs = parseAttributes(vastOpenMatch?.[1] ?? '');
  const vastVersion = vastAttrs.version || 'UNKNOWN';
  if (vastVersion !== '4.2' && vastVersion !== '4.1') {
    issues.push(`Legacy VAST ${vastVersion} detected; VAST 4.2 required for SSAI mezzanine separation`);
  }

  const adOpenMatch = cleaned.match(/<Ad(?=[\s>])([^>]*)>/i);
  const adAttrs = parseAttributes(adOpenMatch?.[1] ?? '');
  const adId = adAttrs.id || 'UNSPECIFIED';

  const adSystemEl = extractElements(cleaned, 'AdSystem')[0];
  const adSystem = adSystemEl?.body || 'UNKNOWN';

  const wrapperEls = extractElements(cleaned, 'Wrapper');
  const isWrapper = wrapperEls.length > 0;
  const wrapperDepth = wrapperEls.length;
  if (isWrapper) {
    issues.push('External <Wrapper> redirect introduces CTV auction latency and SSAI proxy failure risk');
  }

  const durationEl = extractElements(cleaned, 'Duration')[0];
  const durationSec = durationEl ? parseDurationToSec(durationEl.body) : 0;
  if (durationSec <= 0) {
    issues.push('Missing or invalid <Duration> HH:MM:SS element');
  }

  // VAST 4.2 SSAI-specific elements
  const universalAdIdEl = extractElements(cleaned, 'UniversalAdId')[0];
  const universalAdId = universalAdIdEl?.body || null;
  if (!universalAdId) {
    warnings.push('Missing <UniversalAdId> (recommended for cross-broadcaster deduplication & clearance)');
  }

  const mezzanineEls = extractElements(cleaned, 'Mezzanine');
  const hasMezzanine = mezzanineEls.length > 0;
  if (!hasMezzanine && !isWrapper) {
    warnings.push('No dedicated <Mezzanine> element; SSAI stitcher will fall back to highest-bitrate <MediaFile>');
  }

  const verificationEls = extractElements(cleaned, 'Verification');
  const hasOmidVerification = verificationEls.length > 0;
  if (hasOmidVerification) {
    warnings.push('OMID <AdVerifications> detected: JS verification scripts do not execute on pure SSAI/HbbTV—ensure server-side proxy measurement');
  }

  const errorEls = extractElements(cleaned, 'Error');
  const hasErrorBeacon = errorEls.length > 0;
  if (!hasErrorBeacon) {
    warnings.push('Missing <Error> VAST macro beacon ([ERRORCODE]) for SSAI drop telemetry');
  }

  // Extract MediaFiles (strict boundary: never matches <MediaFiles>)
  const mediaFiles: VastInspectionResult['mediaFiles'] = [];
  for (const mf of extractElements(cleaned, 'MediaFile')) {
    const parsedUrl = safeParseUrl(mf.body);
    const width = Number(mf.attrs.width || 0);
    const height = Number(mf.attrs.height || 0);
    const bitrate = Number(mf.attrs.bitrate || 0);
    const delivery = mf.attrs.delivery || 'progressive';
    const type = mf.attrs.type || 'video/mp4';

    if (!parsedUrl.httpsSecure) {
      issues.push(`Insecure non-HTTPS MediaFile URI: ${mf.body}`);
    }
    if (width < 1920 || height < 1080) {
      issues.push(`MediaFile resolution ${width}x${height} is below 1920x1080 Full HD CTV spec`);
    }

    mediaFiles.push({
      delivery,
      type,
      width,
      height,
      bitrate,
      url: mf.body,
      hostname: parsedUrl.hostname,
      httpsSecure: parsedUrl.httpsSecure,
    });
  }

  if (mediaFiles.length === 0 && !isWrapper) {
    issues.push('No <MediaFile> elements found inside <Linear> creative');
  }

  // Extract Impressions & TrackingEvents with hostname-safe Knowledge Graph vendor verification
  const trackingEvents: VastInspectionResult['trackingEvents'] = [];

  for (const imp of extractElements(cleaned, 'Impression')) {
    const parsedUrl = safeParseUrl(imp.body);
    const vendor = knowledgeGraph.resolveVendorByHostname(parsedUrl.hostname, broadcaster);
    if (!parsedUrl.httpsSecure) {
      issues.push(`Insecure HTTP impression pixel blocked by CTV player: ${imp.body}`);
    }
    if (!vendor.trustedVendor) {
      issues.push(`Unverified tracker host "${parsedUrl.hostname}" requires smartx proxy allowlisting`);
    } else if (!vendor.tcfAllowedOnBroadcaster && broadcaster) {
      issues.push(`Vendor ${vendor.vendorName} (${parsedUrl.hostname}) lacks TCF v2.2 trust edge on ${broadcaster}`);
    }
    trackingEvents.push({
      event: 'impression',
      url: imp.body,
      hostname: parsedUrl.hostname,
      httpsSecure: parsedUrl.httpsSecure,
      trustedVendor: vendor.trustedVendor,
      vendorName: vendor.vendorName,
      tcfAllowedOnBroadcaster: vendor.tcfAllowedOnBroadcaster,
    });
  }

  for (const tr of extractElements(cleaned, 'Tracking')) {
    const event = tr.attrs.event || 'unknown';
    const parsedUrl = safeParseUrl(tr.body);
    const vendor = knowledgeGraph.resolveVendorByHostname(parsedUrl.hostname, broadcaster);
    if (!parsedUrl.httpsSecure) {
      issues.push(`Insecure HTTP tracking event (${event}): ${tr.body}`);
    }
    if (!vendor.trustedVendor) {
      issues.push(`Unverified tracking host "${parsedUrl.hostname}" on "${event}"`);
    } else if (!vendor.tcfAllowedOnBroadcaster && broadcaster) {
      issues.push(`Vendor ${vendor.vendorName} on "${event}" lacks TCF v2.2 trust edge on ${broadcaster}`);
    }
    trackingEvents.push({
      event,
      url: tr.body,
      hostname: parsedUrl.hostname,
      httpsSecure: parsedUrl.httpsSecure,
      trustedVendor: vendor.trustedVendor,
      vendorName: vendor.vendorName,
      tcfAllowedOnBroadcaster: vendor.tcfAllowedOnBroadcaster,
    });
  }

  return {
    validXml: true,
    vastVersion,
    adSystem,
    isWrapper,
    wrapperDepth,
    adId,
    universalAdId,
    hasMezzanine,
    hasOmidVerification,
    hasErrorBeacon,
    durationSec,
    mediaFiles,
    trackingEvents,
    issues,
    warnings,
  };
}

export function buildCompliantVast42(params: {
  adId: string;
  title: string;
  durationSec: number;
  universalAdId?: string;
}): string {
  const sec = String(Math.max(5, Math.min(90, params.durationSec))).padStart(2, '0');
  const uadId = params.universalAdId || `SMARTX-${params.adId.replace(/[^A-Z0-9]/gi, '')}`;
  const slug = params.adId.toLowerCase().replace(/[^a-z0-9]/g, '_');

  return `<?xml version="1.0" encoding="UTF-8"?>
<VAST version="4.2" xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <Ad id="${params.adId}" sequence="1">
    <InLine>
      <AdSystem version="8.4">smartx-adserver</AdSystem>
      <AdTitle>${params.title}</AdTitle>
      <Error><![CDATA[https://track.smartclip.net/err?ad=${params.adId}&code=[ERRORCODE]]]></Error>
      <Impression id="imp-primary"><![CDATA[https://track.smartclip.net/imp?ad=${params.adId}&cb=[CACHEBUSTING]]]></Impression>
      <Creatives>
        <Creative id="cr-${slug}" sequence="1">
          <UniversalAdId idRegistry="smartclip.tv">${uadId}</UniversalAdId>
          <Linear>
            <Duration>00:00:${sec}</Duration>
            <TrackingEvents>
              <Tracking event="start"><![CDATA[https://track.smartclip.net/ev?t=start&ad=${params.adId}]]></Tracking>
              <Tracking event="firstQuartile"><![CDATA[https://track.smartclip.net/ev?t=q1&ad=${params.adId}]]></Tracking>
              <Tracking event="midpoint"><![CDATA[https://track.smartclip.net/ev?t=mid&ad=${params.adId}]]></Tracking>
              <Tracking event="thirdQuartile"><![CDATA[https://track.smartclip.net/ev?t=q3&ad=${params.adId}]]></Tracking>
              <Tracking event="complete"><![CDATA[https://track.smartclip.net/ev?t=complete&ad=${params.adId}]]></Tracking>
            </TrackingEvents>
            <MediaFiles>
              <Mezzanine delivery="progressive" type="video/mp4" width="1920" height="1080" codec="H.264">
                <![CDATA[https://cdn.smartclip.net/ssai/mezzanine/${slug}_1080p_23lufs.mp4]]>
              </Mezzanine>
              <MediaFile id="mf-1080p" delivery="progressive" type="video/mp4" width="1920" height="1080" bitrate="14500">
                <![CDATA[https://cdn.smartclip.net/ssai/mezzanine/${slug}_1080p_23lufs.mp4]]>
              </MediaFile>
            </MediaFiles>
          </Linear>
        </Creative>
      </Creatives>
    </InLine>
  </Ad>
</VAST>`;
}
