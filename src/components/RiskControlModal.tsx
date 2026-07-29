import React, { useState } from 'react';
import { X, Sliders, ShieldAlert, Check } from 'lucide-react';
import { RiskLimitsConfig } from '../types.js';

interface RiskControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLimits: RiskLimitsConfig;
  onSaveLimits: (newLimits: Partial<RiskLimitsConfig>) => void;
}

export const RiskControlModal: React.FC<RiskControlModalProps> = ({
  isOpen,
  onClose,
  currentLimits,
  onSaveLimits,
}) => {
  const [maxSingleOrderValue, setMaxSingleOrderValue] = useState(currentLimits.maxSingleOrderValue);
  const [maxInstrumentExposurePct, setMaxInstrumentExposurePct] = useState(currentLimits.maxInstrumentExposurePct);
  const [maxDrawdownPct, setMaxDrawdownPct] = useState(currentLimits.maxDrawdownPct);
  const [restrictedSymbolsStr, setRestrictedSymbolsStr] = useState(currentLimits.restrictedSymbols.join(', '));

  if (!isOpen) return null;

  const handleSave = () => {
    const restrictedSymbols = restrictedSymbolsStr
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);

    onSaveLimits({
      maxSingleOrderValue: Number(maxSingleOrderValue),
      maxInstrumentExposurePct: Number(maxInstrumentExposurePct),
      maxDrawdownPct: Number(maxDrawdownPct),
      restrictedSymbols,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#14161B] border border-white/10 rounded-lg w-full max-w-lg p-5 shadow-2xl space-y-4 font-mono">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <div className="flex items-center space-x-2">
            <div className="bg-amber-500/10 p-2 rounded text-amber-400 border border-amber-500/20">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-widest">Risk Control Parameters</h2>
              <p className="text-[10px] text-slate-500">Configure Hardcoded Risk Limits &amp; Veto Rules</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs text-slate-300">
          {/* Preset Buttons for Demo */}
          <div className="bg-black/40 p-3 rounded border border-white/5 space-y-2">
            <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider block">
              ⚡ Hackathon Demo Presets
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setMaxSingleOrderValue(15000);
                  setMaxInstrumentExposurePct(10.0);
                }}
                className="bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 px-2.5 py-1 rounded text-[10px] font-bold"
              >
                Strict Limits (Force Vetos)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMaxSingleOrderValue(100000);
                  setMaxInstrumentExposurePct(25.0);
                }}
                className="bg-green-500/10 hover:bg-green-500/20 border border-green-500/30 text-green-300 px-2.5 py-1 rounded text-[10px] font-bold"
              >
                Relaxed Limits (Allow Trades)
              </button>
            </div>
          </div>

          {/* Max Single Order Value */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 text-[11px]">
              Max Single Order Value ($):
            </label>
            <input
              type="number"
              value={maxSingleOrderValue}
              onChange={(e) => setMaxSingleOrderValue(Number(e.target.value))}
              className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-3 py-2 focus:border-blue-500/50 focus:outline-none font-mono text-xs"
            />
            <span className="text-[9px] text-slate-500 mt-0.5 block">
              Orders exceeding this nominal size will be blocked by Risk Agent.
            </span>
          </div>

          {/* Max Instrument Exposure % */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 text-[11px]">
              Max Concentration Limit (% of NAV):
            </label>
            <input
              type="number"
              step="0.5"
              value={maxInstrumentExposurePct}
              onChange={(e) => setMaxInstrumentExposurePct(Number(e.target.value))}
              className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-3 py-2 focus:border-blue-500/50 focus:outline-none font-mono text-xs"
            />
          </div>

          {/* Max Drawdown % */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 text-[11px]">
              Max Drawdown Circuit Breaker (%):
            </label>
            <input
              type="number"
              step="0.5"
              value={maxDrawdownPct}
              onChange={(e) => setMaxDrawdownPct(Number(e.target.value))}
              className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-3 py-2 focus:border-blue-500/50 focus:outline-none font-mono text-xs"
            />
          </div>

          {/* Restricted Symbols */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1 text-[11px]">
              Compliance Restricted List (comma separated):
            </label>
            <input
              type="text"
              value={restrictedSymbolsStr}
              placeholder="e.g. NVDA, AAPL"
              onChange={(e) => setRestrictedSymbolsStr(e.target.value)}
              className="w-full bg-black/50 border border-white/10 text-slate-100 rounded px-3 py-2 focus:border-blue-500/50 focus:outline-none font-mono text-xs"
            />
            <span className="text-[9px] text-slate-500 mt-0.5 block">
              Any trade in restricted symbols will trigger an immediate VETO.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/5">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded text-slate-400 hover:text-slate-200 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-3 py-1.5 rounded text-xs flex items-center space-x-1.5 shadow-[0_0_10px_rgba(37,99,235,0.3)]"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Apply Rules</span>
          </button>
        </div>
      </div>
    </div>
  );
};
