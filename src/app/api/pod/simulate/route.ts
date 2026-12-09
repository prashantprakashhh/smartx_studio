import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { simulateAdPodAuction } from '@/lib/pod-simulator';

const PodSimulationSchema = z.object({
  broadcaster: z.string().min(1),
  deviceType: z.enum(['HbbTV_2_0_4', 'Samsung_Tizen_CTV', 'Apple_tvOS', 'Web_OTT']),
  podMaxDurationSec: z.number().int().min(10).max(300),
  maxSlots: z.number().int().min(1).max(10),
  timeoutBudgetMs: z.number().int().min(20).max(1000),
  enforceCompetitiveSeparation: z.boolean(),
  separationMode: z
    .enum(['OFF', 'EXACT_CATEGORY', 'IAB_PARENT_CATEGORY', 'HOLDING_COMPANY'])
    .optional(),
  optimizationStrategy: z.enum(['GREEDY_PRIORITY', 'YIELD_OPTIMIZED_DP']).optional(),
  floorCpmEur: z.number().min(0),
  minCpmPerSecEur: z.number().min(0).optional(),
  candidates: z.array(
    z.object({
      id: z.string(),
      demandSource: z.string(),
      dealType: z.enum(['PG_DIRECT', 'PMP_DEAL', 'OPEN_RTB_2_6', 'FIRST_PARTY_DME']),
      advertiser: z.string(),
      parentCompany: z.string().optional(),
      category: z.string(),
      cpmEur: z.number(),
      durationSec: z.number().int().positive(),
      latencyMs: z.number().nonnegative(),
      frequencyCapOk: z.boolean(),
      vastValid: z.boolean(),
      brandSafe: z.boolean(),
      fromQaQueue: z.boolean().optional(),
    })
  ),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const payload = PodSimulationSchema.parse(body);
    const result = simulateAdPodAuction(payload);
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Pod simulation failed' },
      { status: 400 }
    );
  }
}
