import React, { useState } from 'react';
import { ProposedOrder, RiskDecision, FillReport } from '../types.js';
import { CheckCircle2, ShieldX, ChevronDown, ChevronUp, Code, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface CycleItem {
  cycleNumber: number;
  timestamp: number;
  proposedOrder: ProposedOrder;
  riskDecision: RiskDecision;
  fillReport: FillReport | null;
}

interface LiveFeedProps {
  cycles: CycleItem[];
}

export const LiveFeed: React.FC<LiveFeedProps> = ({ cycles }) => {
  const [filter, setFilter] = useState<'ALL' | 'APPROVED' | 'VETOED'>('ALL');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const filteredCycles = cycles.filter((c) => {
    if (filter === 'APPROVED') return c.riskDecision.decision === 'APPROVED';
    if (filter === 'VETOED') return c.riskDecision.decision === 'VETOED';
    return true;
  });

  return (
    <div className="bg-[#14161B] border border-white/5 rounded-lg p-4 flex flex-col space-y-3 shadow-xl font-sans">
      <div className="flex items-center justify-between border-b border-white/5 pb-3">
        <div className="flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse shadow-[0_0_8px_rgba(59,130,246,0.6)]"></span>
          <h2 className="text-xs font-bold text-slate-300 font-mono uppercase tracking-widest">Autonomous Action Feed</h2>
          <span className="text-[9px] font-mono bg-black/40 text-slate-500 px-2 py-0.5 rounded border border-white/5">
            {cycles.length} Events
          </span>
        </div>

        {/* Filter Buttons */}
        <div className="flex items-center space-x-1 bg-black/40 p-1 rounded border border-white/5 text-[11px] font-mono">
          <button
            id="filter-all-btn"
            onClick={() => setFilter('ALL')}
            className={`px-2 py-0.5 rounded transition-all ${
              filter === 'ALL' ? 'bg-blue-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ALL
          </button>
          <button
            id="filter-approved-btn"
            onClick={() => setFilter('APPROVED')}
            className={`px-2 py-0.5 rounded transition-all ${
              filter === 'APPROVED' ? 'bg-green-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            APPROVED
          </button>
          <button
            id="filter-vetoed-btn"
            onClick={() => setFilter('VETOED')}
            className={`px-2 py-0.5 rounded transition-all ${
              filter === 'VETOED' ? 'bg-red-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            VETOED
          </button>
        </div>
      </div>

      {/* Cycle Cards Stream */}
      <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
        {filteredCycles.length === 0 ? (
          <div className="text-center py-8 text-slate-500 font-mono text-xs">
            No agent cycles recorded matching filter "{filter}". Click "STEP" or "AUTO RUN" to generate trading actions.
          </div>
        ) : (
          filteredCycles.map((item, idx) => {
            const isVetoed = item.riskDecision.decision === 'VETOED';
            const isExpanded = expandedId === item.cycleNumber;
            const isBuy = item.proposedOrder.side === 'BUY';

            return (
              <div
                key={`cycle-${item.cycleNumber}-${item.timestamp}-${idx}`}
                className={`border rounded transition-all font-mono text-xs ${
                  isVetoed
                    ? 'bg-red-500/10 border-l-2 border-l-red-500 border-t border-r border-b border-red-500/30'
                    : 'bg-black/30 border-l-2 border-l-blue-500 border-t border-r border-b border-white/5 hover:border-white/10'
                }`}
              >
                {/* Header Row */}
                <div
                  onClick={() => setExpandedId(isExpanded ? null : item.cycleNumber)}
                  className="p-2.5 flex items-center justify-between cursor-pointer"
                >
                  <div className="flex items-center space-x-2.5">
                    {/* Decision Badge Icon */}
                    <div className={isVetoed ? 'text-red-400' : 'text-green-400'}>
                      {isVetoed ? <ShieldX className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                    </div>

                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-xs text-white">CYCLE #{item.cycleNumber}</span>
                        <span
                          className={`font-bold text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 uppercase ${
                            isBuy ? 'bg-green-500/20 text-green-400' : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {isBuy ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                          {item.proposedOrder.side} {item.proposedOrder.quantity} {item.proposedOrder.symbol}
                        </span>
                        <span className="text-xs text-slate-300">@ ${item.proposedOrder.proposedPrice}</span>
                      </div>

                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {isVetoed ? `VETO: ${item.riskDecision.reason}` : `THESIS: ${item.proposedOrder.thesis}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2.5">
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${
                        isVetoed
                          ? 'bg-red-500/20 text-red-300 border-red-500/40'
                          : 'bg-green-500/20 text-green-300 border-green-500/40'
                      }`}
                    >
                      {item.riskDecision.decision}
                    </span>

                    <span className="text-slate-500">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </span>
                  </div>
                </div>

                {/* Expanded Details / Schemas */}
                {isExpanded && (
                  <div className="border-t border-white/5 p-3 bg-black/60 rounded-b space-y-3 font-mono text-[11px]">
                    {/* Strategist Thesis */}
                    <div className="bg-blue-500/5 border border-blue-500/20 p-2.5 rounded text-blue-200">
                      <div className="text-[9px] uppercase font-bold text-blue-400 mb-1">1. Strategist Thesis &amp; Rationale</div>
                      <p className="text-slate-300 leading-relaxed">{item.proposedOrder.thesis}</p>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[9px] text-blue-300/80 pt-1 border-t border-blue-500/20">
                        <span>Signal: {item.proposedOrder.rationaleDetails?.technicalSignal}</span>
                        <span>R:R: {item.proposedOrder.rationaleDetails?.riskRewardRatio}</span>
                        <span>Catalyst: {item.proposedOrder.rationaleDetails?.catalyst}</span>
                      </div>
                    </div>

                    {/* Risk Decision & Metrics */}
                    <div
                      className={`p-2.5 rounded border ${
                        isVetoed
                          ? 'bg-red-500/10 border-red-500/30 text-red-200'
                          : 'bg-green-500/10 border-green-500/20 text-green-200'
                      }`}
                    >
                      <div className="text-[9px] uppercase font-bold mb-1 flex justify-between">
                        <span>2. Risk Officer Evaluation</span>
                        {item.riskDecision.violatingRule && (
                          <span className="text-red-400 underline font-bold">{item.riskDecision.violatingRule}</span>
                        )}
                      </div>
                      <p className="leading-relaxed">{item.riskDecision.reason}</p>

                      {item.riskDecision.metricsChecked && (
                        <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[9px] bg-black/50 p-2 rounded border border-white/5">
                          <div>
                            <span className="text-slate-500 block">Trade Value:</span>
                            <span className="font-bold">${item.riskDecision.metricsChecked.proposedOrderValue.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Single Order Limit:</span>
                            <span className="font-bold">${item.riskDecision.metricsChecked.maxOrderValueLimit.toLocaleString()}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Post Exposure:</span>
                            <span className="font-bold">{item.riskDecision.metricsChecked.postTradeExposurePct}%</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Exposure Limit:</span>
                            <span className="font-bold">{item.riskDecision.metricsChecked.maxExposureLimitPct}%</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Fill Report */}
                    {item.fillReport && (
                      <div className="bg-purple-500/10 border border-purple-500/20 p-2.5 rounded text-purple-200">
                        <div className="text-[9px] uppercase font-bold text-purple-400 mb-1">3. Matching Engine Execution</div>
                        <p className="leading-relaxed">{item.fillReport.executionReasoning}</p>
                        <div className="mt-2 flex items-center justify-between text-[9px] text-purple-300/80">
                          <span>Filled: {item.fillReport.filledQty} shares</span>
                          <span>Avg Price: ${item.fillReport.avgFillPrice}</span>
                          <span>Slippage: {item.fillReport.slippagePct}%</span>
                          <span>Total Cost: ${item.fillReport.totalCost.toLocaleString()}</span>
                        </div>
                      </div>
                    )}

                    {/* View Raw Structured Tool Call Schema */}
                    <details className="text-[9px] text-slate-500 bg-black/60 p-2 rounded border border-white/5 cursor-pointer">
                      <summary className="font-bold flex items-center gap-1 text-slate-300">
                        <Code className="w-3 h-3 text-blue-400" /> View Structured Agent JSON Tool Payloads
                      </summary>
                      <pre className="mt-2 text-[9px] text-green-400 overflow-x-auto p-2 bg-black rounded">
                        {JSON.stringify(
                          {
                            ProposedOrder: item.proposedOrder,
                            RiskDecision: item.riskDecision,
                            FillReport: item.fillReport,
                          },
                          null,
                          2
                        )}
                      </pre>
                    </details>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
