import React, { useEffect, useState, useCallback } from 'react';
import { SimulationState, RiskLimitsConfig, QAResponse, AuditReportData } from './types.js';
import { Header } from './components/Header.tsx';
import { MarketChart } from './components/MarketChart.tsx';
import { AgentPipeline } from './components/AgentPipeline.tsx';
import { LiveFeed } from './components/LiveFeed.tsx';
import { MemoryChat } from './components/MemoryChat.tsx';
import { RiskControlModal } from './components/RiskControlModal.tsx';
import { EventInjectorModal } from './components/EventInjectorModal.tsx';
import { AuditReportModal } from './components/AuditReportModal.tsx';

export default function App() {
  const [state, setState] = useState<SimulationState | null>(null);
  const [isRiskModalOpen, setIsRiskModalOpen] = useState(false);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [auditData, setAuditData] = useState<AuditReportData | null>(null);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const data: SimulationState = await res.json();
        setState(data);
      }
    } catch (err) {
      console.error('Failed to fetch state:', err);
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  // Polling loop when auto-running or to keep market feed responsive
  useEffect(() => {
    const interval = setInterval(() => {
      fetchState();
    }, state?.isAutoRunning ? Math.min(state.stepIntervalMs, 1000) : 2000);
    return () => clearInterval(interval);
  }, [fetchState, state?.isAutoRunning, state?.stepIntervalMs]);

  const handleToggleAuto = async () => {
    try {
      const res = await fetch('/api/toggle-auto', { method: 'POST' });
      if (res.ok) fetchState();
    } catch (err) {
      console.error('Toggle auto error:', err);
    }
  };

  const handleStep = async () => {
    try {
      const res = await fetch('/api/step', { method: 'POST' });
      if (res.ok) fetchState();
    } catch (err) {
      console.error('Step error:', err);
    }
  };

  const handleSetSpeed = async (intervalMs: number) => {
    try {
      await fetch('/api/speed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intervalMs }),
      });
      fetchState();
    } catch (err) {
      console.error('Set speed error:', err);
    }
  };

  const handleReset = async () => {
    try {
      await fetch('/api/reset', { method: 'POST' });
      fetchState();
    } catch (err) {
      console.error('Reset error:', err);
    }
  };

  const handleSaveLimits = async (newLimits: Partial<RiskLimitsConfig>) => {
    try {
      await fetch('/api/config/risk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLimits),
      });
      fetchState();
    } catch (err) {
      console.error('Save limits error:', err);
    }
  };

  const handleInjectEvent = async (title: string, impact: string, symbol: string) => {
    try {
      await fetch('/api/inject-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, impact, symbol, severity: 'HIGH' }),
      });
      fetchState();
    } catch (err) {
      console.error('Inject event error:', err);
    }
  };

  const handleClearEvent = async () => {
    try {
      await fetch('/api/inject-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '' }),
      });
      fetchState();
    } catch (err) {
      console.error('Clear event error:', err);
    }
  };

  const handleAskQuestion = async (question: string): Promise<QAResponse> => {
    const res = await fetch('/api/memory/qa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    return await res.json();
  };

  const handleOpenAuditModal = async () => {
    try {
      const res = await fetch('/api/memory/audit-report');
      if (res.ok) {
        const data = await res.json();
        setAuditData(data);
        setIsAuditModalOpen(true);
      }
    } catch (err) {
      console.error('Fetch audit report error:', err);
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen bg-[#0A0B0E] text-slate-100 flex items-center justify-center font-mono text-xs">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span>Initializing Aegis Desk Multi-Agent Trading Floor...</span>
        </div>
      </div>
    );
  }

  // Derive last veto message if any recent cycle was vetoed
  const lastVetoCycle = state.recentCycles.find((c) => c.riskDecision.decision === 'VETOED');
  const lastVetoMessage = lastVetoCycle ? lastVetoCycle.riskDecision.reason : null;

  return (
    <div className="min-h-screen bg-[#0A0B0E] text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white antialiased">
      {/* Top Navigation & Controls Header */}
      <Header
        state={state}
        onToggleAuto={handleToggleAuto}
        onStep={handleStep}
        onSetSpeed={handleSetSpeed}
        onReset={handleReset}
        onOpenRiskModal={() => setIsRiskModalOpen(true)}
        onOpenEventModal={() => setIsEventModalOpen(true)}
        onOpenAuditModal={handleOpenAuditModal}
      />

      {/* Main Dashboard Layout */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto p-3 md:p-4 space-y-4">
        {/* 4 Agent Pipeline Overview & Veto Banner */}
        <AgentPipeline agents={state.agents} lastVetoMessage={lastVetoMessage} />

        {/* 2-Column Hero Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: Live Market & Order Depth (5 Cols) */}
          <div className="lg:col-span-5 space-y-4">
            <MarketChart
              instruments={state.instruments}
              portfolio={state.portfolio}
              activeEvent={state.activeEvent}
            />
          </div>

          {/* Right Column: Live Feed & Memory Agent Chat (7 Cols) */}
          <div className="lg:col-span-7 space-y-4">
            <LiveFeed cycles={state.recentCycles} />
            <MemoryChat onAskQuestion={handleAskQuestion} />
          </div>
        </div>
      </main>

      {/* Bottom Status Bar */}
      <footer className="h-8 bg-[#0F1115] border-t border-white/5 flex items-center px-4 justify-between text-[11px] font-mono text-slate-500 shrink-0">
        <div className="flex items-center space-x-3">
          <span className="flex items-center gap-1.5 text-green-400">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping"></span>
            SYSTEM ONLINE
          </span>
          <span className="text-slate-600">•</span>
          <span>LATENCY: 12ms</span>
          <span className="text-slate-600">•</span>
          <span>AGENT LOOP: GEMMA-2B</span>
        </div>
        <div className="hidden sm:block text-slate-500">
          Aegis Desk • Multi-Agent Trading Floor
        </div>
      </footer>

      {/* Modals */}
      <RiskControlModal
        isOpen={isRiskModalOpen}
        onClose={() => setIsRiskModalOpen(false)}
        currentLimits={state.riskLimits}
        onSaveLimits={handleSaveLimits}
      />

      <EventInjectorModal
        isOpen={isEventModalOpen}
        onClose={() => setIsEventModalOpen(false)}
        onInjectEvent={handleInjectEvent}
        onClearEvent={handleClearEvent}
      />

      <AuditReportModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        auditData={auditData}
      />
    </div>
  );
}
