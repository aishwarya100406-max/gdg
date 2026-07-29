import React from 'react';
import { X, Printer, ShieldCheck, TrendingUp, AlertTriangle, FileText, CheckCircle2 } from 'lucide-react';
import { AuditReportData } from '../types.js';

interface AuditReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditData: AuditReportData | null;
}

export const AuditReportModal: React.FC<AuditReportModalProps> = ({ isOpen, onClose, auditData }) => {
  if (!isOpen || !auditData) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#14161B] border border-white/10 rounded-lg w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-6 font-mono text-slate-100 print:bg-white print:text-black print:max-h-none print:shadow-none">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/5 print:border-slate-300 pb-4">
          <div className="flex items-center space-x-3">
            <div className="bg-blue-500/10 border border-blue-500/20 p-2.5 rounded text-blue-400 print:hidden">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-wider text-white print:text-black font-mono uppercase">
                AEGIS DESK — AUTONOMOUS TRADING AUDIT REPORT
              </h1>
              <p className="text-[10px] text-slate-500 print:text-slate-600">
                Generated at {new Date(auditData.generatedAt).toLocaleString()} | Total Cycles: #{auditData.cycleCount}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 print:hidden">
            <button
              onClick={handlePrint}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-3 py-1.5 rounded text-xs flex items-center space-x-1.5 shadow-[0_0_10px_rgba(37,99,235,0.3)]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>PRINT / SAVE PDF</span>
            </button>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-200 p-1.5">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Executive Summary Box */}
        <div className="bg-blue-500/5 border border-blue-500/20 p-4 rounded print:bg-slate-100 print:border-slate-300 print:text-black">
          <h2 className="text-[10px] font-bold text-blue-400 print:text-blue-900 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" /> Executive Governance Summary
          </h2>
          <p className="text-xs leading-relaxed text-slate-200 print:text-slate-800">
            {auditData.executiveSummary}
          </p>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-black/40 border border-white/5 p-3 rounded print:bg-slate-50 print:border-slate-300">
            <span className="text-[9px] text-slate-500 print:text-slate-600 uppercase block font-semibold">
              Ending NAV
            </span>
            <span className="text-base font-bold text-green-400 print:text-green-800">
              ${auditData.portfolioSummary.endingPortfolioValue.toLocaleString()}
            </span>
          </div>

          <div className="bg-black/40 border border-white/5 p-3 rounded print:bg-slate-50 print:border-slate-300">
            <span className="text-[9px] text-slate-500 print:text-slate-600 uppercase block font-semibold">
              Net Portfolio Return
            </span>
            <span
              className={`text-base font-bold ${
                auditData.portfolioSummary.netPnL >= 0 ? 'text-green-400 print:text-green-800' : 'text-red-400 print:text-red-800'
              }`}
            >
              ${auditData.portfolioSummary.netPnL >= 0 ? '+' : ''}
              {auditData.portfolioSummary.netPnL.toLocaleString()} ({auditData.portfolioSummary.pnlPct}%)
            </span>
          </div>

          <div className="bg-black/40 border border-white/5 p-3 rounded print:bg-slate-50 print:border-slate-300">
            <span className="text-[9px] text-slate-500 print:text-slate-600 uppercase block font-semibold">
              Risk Veto Rate
            </span>
            <span className="text-base font-bold text-amber-400 print:text-amber-800">
              {auditData.tradeStats.vetoRatePct}% ({auditData.tradeStats.vetoedCount} VETOES)
            </span>
          </div>

          <div className="bg-black/40 border border-white/5 p-3 rounded print:bg-slate-50 print:border-slate-300">
            <span className="text-[9px] text-slate-500 print:text-slate-600 uppercase block font-semibold">
              Trades Executed
            </span>
            <span className="text-base font-bold text-purple-400 print:text-purple-800">
              {auditData.tradeStats.executedCount} / {auditData.tradeStats.totalProposed} Proposed
            </span>
          </div>
        </div>

        {/* Risk Violations Breakdown */}
        <div className="space-y-2">
          <h3 className="text-[10px] font-bold text-slate-400 print:text-black uppercase tracking-widest flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Risk Limit Violations Breakdown
          </h3>
          <div className="bg-black/40 border border-white/5 rounded p-3 print:bg-slate-50 print:border-slate-300 text-xs">
            {Object.keys(auditData.riskViolationsBreakdown).length === 0 ? (
              <p className="text-slate-500">No risk limit violations triggered during this audit window.</p>
            ) : (
              <table className="w-full text-left font-mono border-collapse">
                <thead>
                  <tr className="border-b border-white/5 print:border-slate-300 text-slate-500 text-[9px] uppercase">
                    <th className="py-1">Risk Limit Rule</th>
                    <th className="py-1 text-right">Violation Count</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(auditData.riskViolationsBreakdown).map(([rule, count], idx) => (
                    <tr key={`rule-${rule}-${idx}`} className="border-b border-white/5 print:border-slate-200 text-slate-200 print:text-slate-800">
                      <td className="py-1.5 font-bold text-red-400 print:text-red-800">{rule}</td>
                      <td className="py-1.5 text-right font-bold">{count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="space-y-2">
          <h3 className="text-[10px] font-bold text-slate-400 print:text-black uppercase tracking-widest flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> Recent Agent Decisions Log
          </h3>
          <div className="border border-white/5 rounded overflow-hidden text-xs print:border-slate-300">
            <table className="w-full text-left border-collapse">
              <thead className="bg-black/50 print:bg-slate-200 text-slate-500 print:text-black text-[9px] uppercase">
                <tr>
                  <th className="p-2">Cycle</th>
                  <th className="p-2">Symbol</th>
                  <th className="p-2">Proposed Trade</th>
                  <th className="p-2">Risk Decision</th>
                  <th className="p-2">Strategist Reasoning / Thesis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 print:divide-slate-200">
                {auditData.keyDecisions.map((entry) => {
                  const isVeto = entry.riskDecision.decision === 'VETOED';
                  return (
                    <tr key={entry.id} className="hover:bg-white/5">
                      <td className="p-2 font-bold text-slate-300">#{entry.cycleNumber}</td>
                      <td className="p-2 font-bold text-slate-200">{entry.symbol}</td>
                      <td className="p-2 font-mono">
                        {entry.proposedOrder.side} {entry.proposedOrder.quantity} @ ${entry.proposedOrder.proposedPrice}
                      </td>
                      <td className="p-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            isVeto
                              ? 'bg-red-500/20 text-red-300 border border-red-500/40 print:text-red-800'
                              : 'bg-green-500/20 text-green-300 border border-green-500/40 print:text-green-800'
                          }`}
                        >
                          {entry.riskDecision.decision}
                        </span>
                      </td>
                      <td className="p-2 text-[11px] text-slate-300 print:text-slate-800 max-w-xs truncate">
                        {isVeto ? entry.riskDecision.reason : entry.proposedOrder.thesis}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-white/5 print:border-slate-300 text-center text-[10px] text-slate-500">
          Aegis Desk Autonomous Floor Audit • Powered by Gemma Reasoning &amp; Vector Store Memory
        </div>
      </div>
    </div>
  );
};
