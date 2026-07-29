import React, { useState } from 'react';
import { X, AlertTriangle, Zap } from 'lucide-react';

interface EventInjectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInjectEvent: (title: string, impact: 'BULLISH' | 'BEARISH' | 'VOLATILE', symbol: string) => void;
  onClearEvent: () => void;
}

export const EventInjectorModal: React.FC<EventInjectorModalProps> = ({
  isOpen,
  onClose,
  onInjectEvent,
  onClearEvent,
}) => {
  const [eventTitle, setEventTitle] = useState('');
  const [impact, setImpact] = useState<'BULLISH' | 'BEARISH' | 'VOLATILE'>('VOLATILE');
  const [targetSymbol, setTargetSymbol] = useState('ALL');

  if (!isOpen) return null;

  const presets = [
    {
      title: 'GPU Lead-Times Jump 300% on AI Surge',
      impact: 'VOLATILE' as const,
      symbol: 'NVDA',
    },
    {
      title: 'Federal Reserve Unexpected Rate Hike',
      impact: 'BEARISH' as const,
      symbol: 'ALL',
    },
    {
      title: 'Record ETF Spot Inflows Drive Market Highs',
      impact: 'BULLISH' as const,
      symbol: 'BTC/USD',
    },
    {
      title: 'Supply Chain Bottleneck Delay Announced',
      impact: 'BEARISH' as const,
      symbol: 'AAPL',
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    onInjectEvent(eventTitle, impact, targetSymbol);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#14161B] border border-white/10 rounded-lg w-full max-w-md p-5 shadow-2xl space-y-4 font-mono text-xs">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center space-x-2">
            <div className="bg-amber-500/10 p-2 rounded text-amber-400 border border-amber-500/20">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-widest">Inject Market Event</h2>
              <p className="text-[10px] text-slate-500">Simulate Market News &amp; Volatility Catalysts</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Presets */}
        <div className="space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Select Catalyst Preset:
          </span>
          <div className="space-y-1.5">
            {presets.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  onInjectEvent(p.title, p.impact, p.symbol);
                  onClose();
                }}
                className="w-full text-left bg-black/40 hover:bg-black/70 border border-white/5 hover:border-blue-500/30 p-2 rounded text-slate-300 transition-all flex items-center justify-between"
              >
                <span className="text-[11px] truncate pr-2">{p.title}</span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                    p.impact === 'BULLISH'
                      ? 'bg-green-500/20 text-green-400'
                      : p.impact === 'BEARISH'
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-amber-500/20 text-amber-400'
                  }`}
                >
                  {p.impact}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Form */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-white/5">
          <div>
            <label className="block text-slate-300 font-semibold mb-1 text-[11px]">Custom Headline Title:</label>
            <input
              type="text"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              placeholder="e.g. Breaking: Regulatory Approval Granted..."
              className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-3 py-2 focus:border-blue-500/50 focus:outline-none text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-slate-300 font-semibold mb-1 text-[11px]">Impact:</label>
              <select
                value={impact}
                onChange={(e) => setImpact(e.target.value as any)}
                className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-2.5 py-2 focus:border-blue-500/50 focus:outline-none text-xs"
              >
                <option value="BULLISH">BULLISH</option>
                <option value="BEARISH">BEARISH</option>
                <option value="VOLATILE">VOLATILE</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-semibold mb-1 text-[11px]">Symbol:</label>
              <select
                value={targetSymbol}
                onChange={(e) => setTargetSymbol(e.target.value)}
                className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-2.5 py-2 focus:border-blue-500/50 focus:outline-none text-xs"
              >
                <option value="ALL">ALL INSTRUMENTS</option>
                <option value="NVDA">NVDA</option>
                <option value="AAPL">AAPL</option>
                <option value="BTC/USD">BTC/USD</option>
                <option value="AEGIS">AEGIS</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <button
              type="button"
              onClick={() => {
                onClearEvent();
                onClose();
              }}
              className="text-slate-400 hover:text-slate-200 text-xs font-semibold"
            >
              Clear News
            </button>
            <button
              type="submit"
              disabled={!eventTitle.trim()}
              className="bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-black font-bold px-3 py-1.5 rounded text-xs flex items-center space-x-1"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Inject Event</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
