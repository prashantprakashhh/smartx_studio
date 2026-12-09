'use client';

import React, { useState } from 'react';
import { X, PlusCircle } from 'lucide-react';
import { BroadcasterId, CreativeSpec, DaypartSlot, SmartxAdFormat } from '@/lib/types';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (creative: CreativeSpec) => void;
}

export const NewCreativeModal: React.FC<Props> = ({ open, onClose, onCreated }) => {
  const [title, setTitle] = useState('Audi Q6 e-tron — HbbTV Spring Launch');
  const [advertiser, setAdvertiser] = useState('Audi AG');
  const [category, setCategory] = useState<CreativeSpec['category']>('AUTOMOTIVE_EV');
  const [broadcasterTarget, setBroadcasterTarget] = useState<BroadcasterId>('RTL+');
  const [adFormat, setAdFormat] = useState<SmartxAdFormat>('HBBTV_SPLIT_SCREEN_L_BANNER');
  const [loudnessLufs, setLoudnessLufs] = useState(-20.5);
  const [disclaimerText, setDisclaimerText] = useState('Werbung');
  const [disclaimerFontPx, setDisclaimerFontPx] = useState(20);
  const [disclaimerPosition, setDisclaimerPosition] =
    useState<CreativeSpec['disclaimerPosition']>('BOTTOM_RIGHT');
  const [daypart, setDaypart] = useState<DaypartSlot>('PRIME_TIME_20_23');
  const [headline, setHeadline] = useState('DER NEUE AUDI Q6 E-TRON · VORSPRUNG');
  const [subline, setSubline] = useState('Bis zu 625 km Reichweite. Jetzt Probefahrt buchen.');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          advertiser,
          category,
          broadcasterTarget,
          adFormat,
          widthPx: 1920,
          heightPx: 1080,
          durationSec: 20,
          bitrateKbps: 13500,
          loudnessLufs,
          truePeakDbtp: -1.1,
          disclaimerText,
          disclaimerFontPx,
          disclaimerContrast: 6.8,
          disclaimerPosition,
          accentColor: '#0066CC',
          headline,
          subline,
          ctaLabel: 'Jetzt entdecken',
          daypart,
        }),
      });
      const data = await res.json();
      if (data.creative) {
        onCreated(data.creative);
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xl">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <span className="text-sm font-semibold text-slate-900">New Creative</span>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Campaign Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 focus:outline-none focus:border-[#0066CC]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Advertiser
              </label>
              <input
                value={advertiser}
                onChange={(e) => setAdvertiser(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900 focus:outline-none focus:border-[#0066CC]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Broadcaster
              </label>
              <select
                value={broadcasterTarget}
                onChange={(e) => setBroadcasterTarget(e.target.value as BroadcasterId)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-[#0066CC]"
              >
                <option value="RTL+">RTL+ (DE)</option>
                <option value="VOX">VOX (DE)</option>
                <option value="ZDF">ZDF (DE Public)</option>
                <option value="ProSieben">ProSieben (DE)</option>
                <option value="DAZN_DE">DAZN_DE (DE)</option>
                <option value="Atresmedia">Atresmedia (ES)</option>
                <option value="Mediaset">Mediaset (IT)</option>
                <option value="RTL_NL">RTL_NL (NL)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Format</label>
              <select
                value={adFormat}
                onChange={(e) => setAdFormat(e.target.value as SmartxAdFormat)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-[#0066CC]"
              >
                <option value="HBBTV_SPLIT_SCREEN_L_BANNER">HbbTV L-Banner</option>
                <option value="SINGLE_SPOT_REPLACEMENT">Single Spot Replacement</option>
                <option value="ATV_INTERMISSION">ATV Intermission</option>
                <option value="CTV_MIDROLL_POD">CTV Midroll Pod</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CreativeSpec['category'])}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:outline-none focus:border-[#0066CC]"
              >
                <option value="AUTOMOTIVE_EV">AUTOMOTIVE_EV</option>
                <option value="AUTOMOTIVE_ICE">AUTOMOTIVE_ICE</option>
                <option value="FINTECH">FINTECH</option>
                <option value="STREAMING_ENTERTAINMENT">STREAMING</option>
                <option value="SPIRITS_ALCOHOL">SPIRITS_ALCOHOL</option>
                <option value="SPORTS_BETTING">SPORTS_BETTING</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Loudness (LUFS)
              </label>
              <input
                type="number"
                step="0.1"
                value={loudnessLufs}
                onChange={(e) => setLoudnessLufs(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Ad Label</label>
              <input
                value={disclaimerText}
                onChange={(e) => setDisclaimerText(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Font (px)
              </label>
              <input
                type="number"
                value={disclaimerFontPx}
                onChange={(e) => setDisclaimerFontPx(Number(e.target.value))}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Position</label>
              <select
                value={disclaimerPosition}
                onChange={(e) =>
                  setDisclaimerPosition(e.target.value as CreativeSpec['disclaimerPosition'])
                }
                className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-slate-900 font-mono"
              >
                <option value="BOTTOM_RIGHT">BOTTOM_RIGHT</option>
                <option value="TOP_LEFT">TOP_LEFT</option>
                <option value="TOP_RIGHT">TOP_RIGHT</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Headline</label>
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Daypart</label>
              <select
                value={daypart}
                onChange={(e) => setDaypart(e.target.value as DaypartSlot)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 font-mono"
              >
                <option value="PRIME_TIME_20_23">PRIME_TIME_20_23</option>
                <option value="ACCESS_PRIME_18_20">ACCESS_PRIME_18_20</option>
                <option value="DAYTIME_12_18">DAYTIME_12_18</option>
                <option value="LATE_NIGHT_23_06">LATE_NIGHT_23_06</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded font-medium bg-[#0066CC] text-white hover:bg-[#0052A3]"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              {submitting ? 'Adding...' : 'Add Creative'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
