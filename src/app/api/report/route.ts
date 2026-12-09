import { NextRequest, NextResponse } from 'next/server';
import { creativeStore } from '@/lib/store';
import { evaluateCreativeCompliance } from '@/lib/compliance-engine';
import { knowledgeGraph } from '@/lib/knowledge-graph';
import { CreativeSpec } from '@/lib/types';

export async function GET() {
  return NextResponse.json({
    enabled: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured' },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as { creativeId?: string; creative?: CreativeSpec };
    const spec = body.creative ?? (body.creativeId ? creativeStore.get(body.creativeId) : undefined);
    if (!spec) {
      return NextResponse.json({ error: 'Creative not found' }, { status: 404 });
    }

    const violations = evaluateCreativeCompliance(spec);
    const graphContext = knowledgeGraph.extractCreativeSubgraph(spec);
    const trail = spec.auditTrail ?? [];

    const prompt = `You are a Senior Broadcast AdOps QA Lead at smartclip (RTL Group).
Write a concise, practical QA Incident & Prevention Report for this creative so the trafficking team and agency do not repeat the same mistakes on future flights.
Keep it strictly factual, crisp, and formatted in 3 short sections with plain bullet points (no marketing fluff):
1. Issues Detected
2. Fixes Applied
3. Prevention for Next Flight

Creative: ${spec.title} (${spec.id})
Advertiser: ${spec.advertiser} (Holding: ${graphContext.parentCompany})
Broadcaster & Market: ${spec.broadcasterTarget} (${graphContext.jurisdiction})
Format & Daypart: ${spec.adFormat} · ${spec.daypart}
Current Status: ${spec.approvalStatus}
Remaining Open Violations: ${violations.length === 0 ? 'None (All Passed)' : JSON.stringify(violations.map((v) => ({ rule: v.ruleId, title: v.title, expected: v.expected, actual: v.actual })))}
Activity / Fix History: ${JSON.stringify(trail.map((t) => ({ action: t.action, note: t.note, actor: t.actor })))}
Applicable Statutes: ${graphContext.applicableStatutes.join(' | ')}
Historical Precedents: ${graphContext.historicalPrecedents.join(' | ') || 'None'}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 450 },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: `Gemini API returned HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      return NextResponse.json({ error: 'Empty response from Gemini' }, { status: 502 });
    }

    return NextResponse.json({
      report: {
        creativeId: spec.id,
        generatedAt: new Date().toISOString(),
        model: 'gemini-2.5-flash',
        content: text,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Report generation failed' },
      { status: 400 }
    );
  }
}
