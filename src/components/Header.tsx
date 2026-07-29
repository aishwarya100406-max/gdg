import React from 'react';
import { Shield, Play, Pause, FastForward, RotateCcw, AlertTriangle, Sliders, FileText, Cpu } from 'lucide-react';
import { SimulationState } from '../types.js';

interface HeaderProps {
  state: SimulationState;
  onToggleAuto: () => void;
  onStep: () => void;
  onSetSpeed: (ms: number) => void;
  onReset: () => void;
  onOpenRiskModal: () => void;
  onOpenEventModal: () => void;
  onOpenAuditModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  state,
  onToggleAuto,
  onStep,
  onSetSpeed,
  onReset,
  onOpenRiskModal,
  onOpenEventModal,
  onOpenAuditModal,
}) => {
  return (
    <header className="h-16 border-b border-white/10 bg-[#0F1115] text-slate-300 px-4 md:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30 font-sans">
      {/* Logo & Title */}
      <div className="flex items-center space-x-3">
        <div className="w-8 h-8 bg-blue-500 rounded-sm flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(59,130,246,0.4)]">
          <div className="w-4 h-4 border-2 border-white rotate-45"></div>
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tighter text-white font-sans leading-none flex items-center gap-1.5">
            AEGIS<span className="text-blue-400 italic">DESK</span>
            <span className="hidden sm:inline-flex text-[9px] font-mono uppercase tracking-widest text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded ml-1">
              GEMMA 4-AGENT
            </span>
          </h1>
          <div className="text-[10px] uppercase tracking-widest text-blue-400/60 leading-none mt-1 font-mono">
            Multi-Agent Trading Floor
          </div>
        </div>
      </div>

      {/* Center Status Indicators */}
      <div className="hidden lg:flex items-center space-x-5 text-xs font-mono">
        <div className="flex flex-col items-end">
          <span className="text-slate-500 uppercase text-[9px] tracking-wider">System Latency</span>
          <span className="text-green-400 font-bold">14.2ms</span>
        </div>
        <div className="flex flex-col items-end border-l border-white/10 pl-4">
          <span className="text-slate-500 uppercase text-[9px] tracking-wider">Gemma-9B Engine</span>
          <span className="text-blue-400 font-bold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse"></span>
            Inference Active
          </span>
        </div>
        <div className="flex flex-col items-end border-l border-white/10 pl-4">
          <span className="text-slate-500 uppercase text-[9px] tracking-wider">Cycle Count</span>
          <span className="text-emerald-400 font-bold text-sm">#{state.cycleNumber}</span>
        </div>
      </div>

      {/* Right Controls & Actions */}
      <div className="flex items-center space-x-2">
        {/* Speed Selector */}
        <select
          id="speed-select"
          value={state.stepIntervalMs}
          onChange={(e) => onSetSpeed(Number(e.target.value))}
          className="bg-black/40 border border-white/10 text-slate-300 text-xs rounded px-2 py-1.5 focus:outline-none focus:border-blue-500 font-mono"
        >
          <option value={1000}>1.0s / step</option>
          <option value={2000}>2.0s / step</option>
          <option value={5000}>5.0s / step</option>
        </select>

        {/* Step 1 Tick Button */}
        <button
          id="step-tick-btn"
          onClick={onStep}
          disabled={state.isAutoRunning}
          className="bg-white/5 hover:bg-white/10 disabled:opacity-40 border border-white/10 text-white px-3 py-1.5 rounded text-xs font-semibold flex items-center space-x-1 transition-all font-mono"
        >
          <FastForward className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden sm:inline">STEP</span>
        </button>

        {/* Auto Run Toggle */}
        <button
          id="toggle-auto-btn"
          onClick={onToggleAuto}
          className={`px-3 py-1.5 rounded text-xs font-bold font-mono flex items-center space-x-1.5 transition-all shadow-sm ${
            state.isAutoRunning
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.3)]'
              : 'bg-blue-600 hover:bg-blue-500 text-white shadow-[0_0_10px_rgba(37,99,235,0.3)]'
          }`}
        >
          {state.isAutoRunning ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>PAUSE</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>AUTO RUN</span>
            </>
          )}
        </button>

        {/* Reset */}
        <button
          id="reset-btn"
          onClick={onReset}
          title="Reset Simulation"
          className="p-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white rounded transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {/* Action Modals */}
        <div className="hidden xl:flex items-center space-x-1.5 pl-2 border-l border-white/10">
          <button
            id="inject-event-btn"
            onClick={onOpenEventModal}
            className="bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 px-2.5 py-1.5 rounded text-xs font-semibold flex items-center space-x-1 transition-all font-mono"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>NEWS</span>
          </button>

          <button
            id="risk-config-btn"
            onClick={onOpenRiskModal}
            className="bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 px-2.5 py-1.5 rounded text-xs font-semibold flex items-center space-x-1 transition-all font-mono"
          >
            <Sliders className="w-3.5 h-3.5 text-blue-400" />
            <span>RISK</span>
          </button>
        </div>

        <button
          id="audit-report-btn"
          onClick={onOpenAuditModal}
          className="px-3.5 py-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/40 rounded text-xs font-semibold text-blue-300 transition-all font-mono tracking-wider flex items-center gap-1.5"
        >
          <FileText className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden md:inline">GENERATE AUDIT REPORT</span>
          <span className="md:hidden">AUDIT</span>
        </button>
      </div>
    </header>
  );
};
