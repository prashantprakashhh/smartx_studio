'use client';

import React, { useEffect, useState } from 'react';
import { Play, Pause, Eye, EyeOff, Volume2 } from 'lucide-react';
import { CreativeSpec } from '@/lib/types';

interface Props {
  creative: CreativeSpec;
}

const POSITION_CLASSES: Record<CreativeSpec['disclaimerPosition'], string> = {
  TOP_LEFT: 'top-4 left-4',
  TOP_RIGHT: 'top-4 right-4',
  BOTTOM_LEFT: 'bottom-5 left-4',
  BOTTOM_RIGHT: 'bottom-5 right-4',
};

export const TvViewportSimulator: React.FC<Props> = ({ creative }) => {
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(4);
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [simulateHbbtvPrompt, setSimulateHbbtvPrompt] = useState(true);

  useEffect(() => {
    setElapsed(0);
  }, [creative.id, creative.adFormat]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setElapsed((prev) => (prev + 1 >= creative.durationSec ? 0 : prev + 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [playing, creative.durationSec]);

  const progressPct = Math.min(
    100,
    Math.round((elapsed / Math.max(1, creative.durationSec)) * 100)
  );
  const isSplitScreen = creative.adFormat === 'HBBTV_SPLIT_SCREEN_L_BANNER';
  const isIntermission = creative.adFormat === 'ATV_INTERMISSION';
  const bottomRightCollision = isSplitScreen && creative.disclaimerPosition === 'BOTTOM_RIGHT';

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
      {/* Toolbar */}
      <div className="px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-900">{creative.broadcasterTarget}</span>
          <span className="text-slate-300">·</span>
          <span className="font-mono text-[11px] text-slate-500">{creative.adFormat}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowSafeZones((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs border transition-colors ${
              showSafeZones
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0052A3] font-medium'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {showSafeZones ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            Safe Zones
          </button>

          <button
            onClick={() => setSimulateHbbtvPrompt((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs border transition-colors ${
              simulateHbbtvPrompt
                ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#0052A3] font-medium'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            HbbTV
          </button>

          <button
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-slate-900 text-white hover:bg-slate-800 font-medium"
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      {/* 16:9 Smart TV Screen Canvas (Real TV bezel contrast on white card) */}
      <div className="p-3.5 bg-slate-100/80">
        <div className="relative aspect-video w-full rounded-md overflow-hidden border border-slate-800 bg-[#0B1120] shadow-md select-none">
          {showSafeZones && (
            <>
              <div className="pointer-events-none absolute inset-[3.5%] border border-dashed border-sky-400/50 z-30">
                <span className="absolute -top-3.5 left-1 text-[9px] font-mono text-sky-300 bg-[#0B1120]/90 px-1">
                  93% Action
                </span>
              </div>
              <div className="pointer-events-none absolute inset-[5%] border border-dashed border-slate-400/40 z-30">
                <span className="absolute -bottom-3.5 left-1 text-[9px] font-mono text-slate-300 bg-[#0B1120]/90 px-1">
                  90% Title
                </span>
              </div>
            </>
          )}

          {isSplitScreen ? (
            <div className="w-full h-full grid grid-cols-12 grid-rows-12 bg-[#0B1120]">
              <div className="col-start-4 col-span-9 row-start-1 row-span-9 relative overflow-hidden border-b border-l border-slate-800 bg-slate-900/90 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-600 text-[10px] font-mono font-semibold text-white">
                    LIVE · {creative.broadcasterTarget}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">16:9 Scaled Feed</span>
                </div>
                <div className="my-auto text-center">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    Broadcast Program
                  </div>
                  <div className="text-xl font-semibold text-white mt-1">2 : 1 · 68:14</div>
                </div>
                <div className="text-[10px] font-mono text-slate-500 flex justify-between">
                  <span>-23.0 LUFS</span>
                  <span>HbbTV 2.0.4</span>
                </div>
              </div>

              <div className="col-start-1 col-span-3 row-start-1 row-span-12 p-3 flex flex-col justify-between border-r border-slate-800 bg-[#0F172A]">
                <div className="mt-8 space-y-2">
                  <div className="text-[10px] font-mono text-slate-400">{creative.advertiser}</div>
                  <h3 className="text-sm font-semibold leading-snug text-white">
                    {creative.headline}
                  </h3>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{creative.subline}</p>
                </div>
                <div className="py-1.5 px-2 rounded bg-[#0066CC] text-white text-center text-[11px] font-medium">
                  {creative.ctaLabel}
                </div>
              </div>

              <div className="col-start-4 col-span-9 row-start-10 row-span-3 px-5 py-2.5 bg-[#090E1A] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-white">{creative.title}</div>
                  <div className="text-[11px] text-slate-400">{creative.subline}</div>
                </div>
                <div className="shrink-0 px-3 py-1.5 rounded text-xs font-medium bg-[#0066CC] text-white">
                  {creative.ctaLabel}
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full h-full relative flex flex-col justify-between p-7 bg-gradient-to-br from-slate-900 via-[#0F172A] to-slate-950">
              <div className="flex items-center justify-end">
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-slate-200">
                  {isIntermission ? 'INTERMISSION' : `${creative.durationSec - elapsed}s`}
                </span>
              </div>

              <div className="max-w-xl space-y-2 my-auto">
                <div className="text-[11px] font-mono text-slate-400">
                  {creative.advertiser} · {creative.broadcasterTarget}
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white leading-tight">
                  {creative.headline}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">{creative.subline}</p>
              </div>

              <div className="space-y-1.5">
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#3B82F6] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-slate-400">
                  <span>
                    {creative.widthPx}×{creative.heightPx} · {creative.bitrateKbps.toLocaleString()}{' '}
                    kbps
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Volume2 className="w-3 h-3" />
                    {creative.loudnessLufs.toFixed(1)} LUFS
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Mandatory Advertising Disclaimer Badge */}
          <div
            className={`absolute z-40 px-2.5 py-1 rounded font-sans font-semibold tracking-wide transition-all ${
              POSITION_CLASSES[creative.disclaimerPosition]
            } ${
              bottomRightCollision
                ? 'ring-2 ring-red-500 bg-red-950/90 text-red-200'
                : creative.disclaimerContrast < 4.5
                  ? 'bg-slate-700/40 text-slate-400 border border-slate-600/40'
                  : 'bg-slate-950/90 text-white border border-slate-700'
            }`}
            style={{ fontSize: `${Math.max(11, Math.round(creative.disclaimerFontPx * 0.65))}px` }}
          >
            {creative.disclaimerText}
            <span className="ml-1.5 text-[9px] font-mono opacity-75">
              {creative.disclaimerFontPx}px
            </span>
          </div>

          {simulateHbbtvPrompt && (
            <div className="absolute bottom-4 right-4 z-30 flex items-center gap-2 px-2.5 py-1 rounded bg-black/85 border border-slate-700 text-[10px] font-mono text-slate-200">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
              <span>HbbTV</span>
              <span className="w-2 h-2 rounded-full bg-amber-400 inline-block ml-1" />
              <span>Info</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
