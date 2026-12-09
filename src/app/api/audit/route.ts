import { NextRequest, NextResponse } from 'next/server';
import { runHybridAudit } from '@/lib/compliance-engine';
import { creativeStore } from '@/lib/store';
import { CreativeSpec } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const spec: CreativeSpec | undefined = body.creative ?? creativeStore.get(body.creativeId);
    if (!spec) {
      return NextResponse.json({ error: 'Creative not found' }, { status: 404 });
    }
    const report = await runHybridAudit(spec);
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Audit evaluation failed' },
      { status: 400 }
    );
  }
}
