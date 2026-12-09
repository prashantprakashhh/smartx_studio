import { NextRequest, NextResponse } from 'next/server';
import { GraphLens, knowledgeGraph } from '@/lib/knowledge-graph';
import { creativeStore } from '@/lib/store';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lensParam = (searchParams.get('lens') || 'all') as GraphLens;
  const validLenses: GraphLens[] = ['all', 'policy', 'taxonomy', 'supplychain', 'devices'];
  const lens = validLenses.includes(lensParam) ? lensParam : 'all';

  const snapshot = knowledgeGraph.getSnapshot(lens);
  return NextResponse.json({ lens, snapshot });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { action?: string; nodeId?: string };
    if (body.action === 'BLAST_RADIUS' && body.nodeId) {
      const impact = knowledgeGraph.computeBlastRadius(body.nodeId, creativeStore.list());
      if (!impact) {
        return NextResponse.json({ error: 'Knowledge Graph node not found' }, { status: 404 });
      }
      return NextResponse.json({ impact });
    }

    return NextResponse.json({ error: 'Unsupported graph action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Graph query failed' },
      { status: 400 }
    );
  }
}
