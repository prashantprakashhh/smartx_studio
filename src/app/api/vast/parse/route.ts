import { NextRequest, NextResponse } from 'next/server';
import { inspectVastXml } from '@/lib/vast-parser';
import { BroadcasterId } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const { vastXml, broadcaster } = (await req.json()) as {
      vastXml?: string;
      broadcaster?: BroadcasterId;
    };
    if (!vastXml || !vastXml.trim()) {
      return NextResponse.json({ error: 'vastXml is required' }, { status: 400 });
    }
    const result = inspectVastXml(vastXml, broadcaster);
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'VAST parse failed' },
      { status: 400 }
    );
  }
}
