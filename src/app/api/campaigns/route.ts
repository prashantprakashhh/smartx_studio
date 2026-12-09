import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { creativeStore } from '@/lib/store';
import { evaluateCreativeCompliance } from '@/lib/compliance-engine';
import { buildCompliantVast42 } from '@/lib/vast-parser';
import { knowledgeGraph } from '@/lib/knowledge-graph';
import { AuditLogEntry, BroadcasterId, CreativeSpec, EuropeanMarket } from '@/lib/types';

const BroadcasterEnum = z.enum([
  'RTL+',
  'VOX',
  'ZDF',
  'ProSieben',
  'DAZN_DE',
  'Atresmedia',
  'Mediaset',
  'RTL_NL',
]);

const CategoryEnum = z.enum([
  'AUTOMOTIVE_EV',
  'AUTOMOTIVE_ICE',
  'STREAMING_ENTERTAINMENT',
  'FINTECH',
  'RETAIL_BANKING',
  'SPIRITS_ALCOHOL',
  'SPORTS_BETTING',
  'TRAVEL_AIRLINES',
  'CLEAN_TECH',
  'FMCG',
]);

const AdFormatEnum = z.enum([
  'SINGLE_SPOT_REPLACEMENT',
  'HBBTV_SPLIT_SCREEN_L_BANNER',
  'ATV_INTERMISSION',
  'CTV_MIDROLL_POD',
]);

const DaypartEnum = z.enum([
  'MORNING_KIDS_06_12',
  'DAYTIME_12_18',
  'ACCESS_PRIME_18_20',
  'PRIME_TIME_20_23',
  'LATE_NIGHT_23_06',
]);

const PositionEnum = z.enum(['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_RIGHT']);

const CreateCreativeSchema = z.object({
  title: z.string().min(2),
  advertiser: z.string().min(2),
  parentCompany: z.string().optional(),
  category: CategoryEnum,
  broadcasterTarget: BroadcasterEnum,
  adFormat: AdFormatEnum,
  widthPx: z.number().int().positive().default(1920),
  heightPx: z.number().int().positive().default(1080),
  durationSec: z.number().int().min(5).max(90).default(20),
  bitrateKbps: z.number().int().positive().default(12000),
  frameRate: z.number().int().positive().default(25),
  loudnessLufs: z.number().default(-23.0),
  truePeakDbtp: z.number().default(-1.2),
  disclaimerText: z.string().default('Werbung'),
  disclaimerFontPx: z.number().int().min(8).max(64).default(24),
  disclaimerContrast: z.number().min(1).max(21).default(7.0),
  disclaimerPosition: PositionEnum.default('TOP_LEFT'),
  accentColor: z.string().default('#38BDF8'),
  headline: z.string().min(2),
  subline: z.string().default(''),
  ctaLabel: z.string().default('Mehr erfahren'),
  daypart: DaypartEnum.default('PRIME_TIME_20_23'),
  vastXml: z.string().optional(),
});

const PatchCreativeSchema = z.object({
  id: z.string().min(1),
  actionLabel: z
    .enum(['AUTO_PATCHED', 'MANUAL_EDIT', 'VAST_UPDATED', 'APPROVED_FOR_SSAI', 'REJECTED'])
    .optional(),
  patch: z.object({
    title: z.string().min(2).optional(),
    broadcasterTarget: BroadcasterEnum.optional(),
    adFormat: AdFormatEnum.optional(),
    widthPx: z.number().int().positive().optional(),
    heightPx: z.number().int().positive().optional(),
    durationSec: z.number().int().min(5).max(90).optional(),
    bitrateKbps: z.number().int().positive().optional(),
    loudnessLufs: z.number().optional(),
    truePeakDbtp: z.number().optional(),
    disclaimerText: z.string().optional(),
    disclaimerFontPx: z.number().int().min(8).max(64).optional(),
    disclaimerContrast: z.number().min(1).max(21).optional(),
    disclaimerPosition: PositionEnum.optional(),
    daypart: DaypartEnum.optional(),
    vastXml: z.string().optional(),
    approvalStatus: z
      .enum(['PENDING_REVIEW', 'AUTO_FIX_APPLIED', 'READY_FOR_SSAI', 'REJECTED'])
      .optional(),
    approvedBy: z.string().optional(),
    lastAuditedAt: z.string().optional(),
  }),
});

export async function GET() {
  return NextResponse.json({ creatives: creativeStore.list() });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (body?.action === 'RESET') {
      return NextResponse.json({ creatives: creativeStore.reset() });
    }

    const parsed = CreateCreativeSchema.parse(body);
    const id = `CR-2026-${String(creativeStore.list().length + 1).padStart(2, '0')}`;
    const policy = knowledgeGraph.getBroadcasterPolicyProfile(parsed.broadcasterTarget as BroadcasterId);
    const taxonomy = knowledgeGraph.resolveAdvertiserTaxonomy(
      parsed.advertiser,
      parsed.category,
      parsed.parentCompany
    );

    const created: CreativeSpec = {
      ...parsed,
      id,
      market: policy.market as EuropeanMarket,
      parentCompany: taxonomy.parentCompany,
      universalAdId: `SMARTX-${policy.market}-${id.replace(/[^0-9]/g, '')}`,
      vastXml:
        parsed.vastXml?.trim() ||
        buildCompliantVast42({
          adId: id,
          title: parsed.title,
          durationSec: parsed.durationSec,
        }),
      approvalStatus: 'PENDING_REVIEW',
    };

    const saved = creativeStore.create(created);
    return NextResponse.json({ creative: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid payload' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, patch, actionLabel } = PatchCreativeSchema.parse(body);

    const existing = creativeStore.get(id);
    if (!existing) {
      return NextResponse.json({ error: 'Creative not found' }, { status: 404 });
    }

    const nextPatch: Partial<CreativeSpec> = { ...patch };

    // Keep market synced with Knowledge Graph when broadcasterTarget changes
    if (patch.broadcasterTarget) {
      const policy = knowledgeGraph.getBroadcasterPolicyProfile(patch.broadcasterTarget);
      nextPatch.market = policy.market as EuropeanMarket;
    }

    // Server-side compliance gate: block READY_FOR_SSAI if any BLOCKER rule still fails
    const candidateSpec: CreativeSpec = { ...existing, ...nextPatch };
    const violations = evaluateCreativeCompliance(candidateSpec);
    const blockers = violations.filter((v) => v.severity === 'BLOCKER');

    if (nextPatch.approvalStatus === 'READY_FOR_SSAI' && blockers.length > 0) {
      return NextResponse.json(
        {
          error: `Server compliance gate rejected SSAI release: ${blockers.length} blocker(s) remain (${blockers[0].ruleId}).`,
          blockers,
        },
        { status: 422 }
      );
    }

    const score = Math.max(
      0,
      100 - blockers.length * 22 - violations.filter((v) => v.severity === 'WARNING').length * 8
    );

    let logEntry: Omit<AuditLogEntry, 'id' | 'timestamp'> | undefined;
    if (actionLabel || nextPatch.approvalStatus === 'READY_FOR_SSAI' || nextPatch.approvalStatus === 'AUTO_FIX_APPLIED') {
      const resolvedAction =
        actionLabel ??
        (nextPatch.approvalStatus === 'READY_FOR_SSAI'
          ? 'APPROVED_FOR_SSAI'
          : nextPatch.approvalStatus === 'AUTO_FIX_APPLIED'
            ? 'AUTO_PATCHED'
            : 'MANUAL_EDIT');
      logEntry = {
        action: resolvedAction,
        actor:
          resolvedAction === 'APPROVED_FOR_SSAI'
            ? nextPatch.approvedBy || 'Senior AdOps Engineer'
            : 'smartx Studio Operator',
        note:
          resolvedAction === 'APPROVED_FOR_SSAI'
            ? `Human sign-off verified server-side for ${candidateSpec.broadcasterTarget} SSAI stitching`
            : resolvedAction === 'AUTO_PATCHED'
              ? `Applied deterministic patch (${Object.keys(patch).filter((k) => k !== 'approvalStatus').join(', ')})`
              : resolvedAction === 'VAST_UPDATED'
                ? 'Updated VAST 4.2 XML payload'
                : `Updated ${Object.keys(patch).filter((k) => k !== 'approvalStatus').join(', ')}`,
        score,
      };
    }

    const updated = creativeStore.update(id, nextPatch, logEntry);
    return NextResponse.json({ creative: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Patch failed' },
      { status: 400 }
    );
  }
}
