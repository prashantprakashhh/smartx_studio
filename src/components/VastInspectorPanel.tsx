'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Play, Wand2 } from 'lucide-react';
import { BroadcasterId, VastInspectionResult } from '@/lib/types';

interface Props {
  vastXml: string;
  broadcaster: BroadcasterId;
  onUpdateVast: (xml: string) => void;
  onAutoUpgradeVast: () => void;
}

export const VastInspectorPanel: React.FC<Props> = ({
  vastXml,
  broadcaster,
  onUpdateVast,
  onAutoUpgradeVast,
}) => {
  const [draftXml, setDraftXml] = useState(vastXml);
  const [report, setReport] = useState<VastInspectionResult | null>(null);
  const [loading, setLoading] = useState(false);

  const inspect = async (xmlToCheck: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/vast/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vastXml: xmlToCheck, broadcaster }),
      });
      const data = await res.json();
      if (data.result) setReport(data.result);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setDraftXml(vastXml);
    inspect(vastXml);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vastXml, broadcaster]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left: XML Editor */}
      <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-800">VAST XML ({broadcaster})</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={onAutoUpgradeVast}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Upgrade to VAST 4.2
            </button>
            <button
              onClick={() => {
                onUpdateVast(draftXml);
                inspect(draftXml);
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-[#0066CC] text-white hover:bg-[#0052A3]"
            >
              <Play className="w-3 h-3 fill-current" />
              Validate & Save
            </button>
          </div>
        </div>

        <textarea
          value={draftXml}
          onChange={(e) => setDraftXml(e.target.value)}
          rows={20}
          spellCheck={false}
          className="w-full bg-slate-50 border border-slate-200 rounded p-3 font-mono text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#0066CC]"
        />
      </div>

      {/* Right: Diagnostics */}
      <div className="xl:col-span-5 space-y-4">
        {report && (
          <>
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">Inspection Result</span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-mono font-medium ${
                    report.issues.length === 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}
                >
                  {report.issues.length === 0 ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" /> {report.issues.length} Error(s)
                    </>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">VERSION</div>
                  <div className="text-slate-900 font-semibold mt-0.5">v{report.vastVersion}</div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">STRUCTURE</div>
                  <div className="text-slate-900 font-semibold mt-0.5">
                    {report.isWrapper ? 'Wrapper' : 'InLine'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">UNIVERSAL AD ID</div>
                  <div className="text-slate-900 font-semibold mt-0.5 truncate">
                    {report.universalAdId || 'Missing'}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">MEZZANINE</div>
                  <div className="text-slate-900 font-semibold mt-0.5">
                    {report.hasMezzanine ? 'Present' : 'Fallback'} · {report.durationSec}s
                  </div>
                </div>
              </div>

              {report.issues.length > 0 && (
                <div className="space-y-1.5">
                  {report.issues.map((iss, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
                    >
                      <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0 mt-0.5" />
                      <span>{iss}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Trackers */}
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-semibold text-slate-700">
                Trackers & TCF Trust ({report.trackingEvents.length})
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {report.trackingEvents.map((t, i) => {
                  const ok = t.httpsSecure && t.trustedVendor && t.tcfAllowedOnBroadcaster;
                  return (
                    <div
                      key={i}
                      className="py-2 flex items-center justify-between gap-3 text-xs font-mono"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-800 font-medium">{t.event}</div>
                        <div className="text-[11px] text-slate-500 truncate">{t.hostname}</div>
                      </div>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          ok ? 'text-emerald-600' : 'text-red-600'
                        }`}
                      >
                        {ok ? 'Allowed' : 'Blocked'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
