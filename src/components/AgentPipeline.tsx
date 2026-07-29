import React from 'react';
import { Lightbulb, ShieldAlert, Zap, Database, AlertOctagon, CheckCircle2 } from 'lucide-react';
import { AgentStatus, AgentRole } from '../types.js';

interface AgentPipelineProps {
  agents: Record<AgentRole, AgentStatus>;
  lastVetoMessage: string | null;
}

export const AgentPipeline: React.FC<AgentPipelineProps> = ({ agents, lastVetoMessage }) => {
  const agentConfigs: { role: AgentRole; title: string; subtitle: string; icon: React.ReactNode; color: string; borderAccent: string }[] = [
    {
      role: 'strategist',
      title: 'Strategist Agent',
      subtitle: 'Gemma Market Reasoning',
      icon: <Lightbulb className="w-4 h-4 text-blue-400" />,
      color: 'bg-blue-500/5 border-blue-500/20 text-blue-300',
      borderAccent: 'border-l-2 border-l-blue-500',
    },
    {
      role: 'risk',
      title: 'Risk Agent',
      subtitle: 'CRO Limit Enforcement',
      icon: <ShieldAlert className="w-4 h-4 text-green-400" />,
      color: 'bg-green-500/5 border-green-500/20 text-green-300',
      borderAccent: 'border-l-2 border-l-green-500',
    },
    {
      role: 'execution',
      title: 'Execution Agent',
      subtitle: 'Price-Time Matching Engine',
      icon: <Zap className="w-4 h-4 text-purple-400" />,
      color: 'bg-purple-500/5 border-purple-500/20 text-purple-300',
      borderAccent: 'border-l-2 border-l-purple-500',
    },
    {
      role: 'memory',
      title: 'Memory Agent',
      subtitle: 'Semantic Vector Store',
      icon: <Database className="w-4 h-4 text-amber-400" />,
      color: 'bg-amber-500/5 border-amber-500/20 text-amber-300',
      borderAccent: 'border-l-2 border-l-amber-500',
    },
  ];

  return (
    <div className="flex flex-col space-y-3">
      {/* HIGHLIGHTED VETO ALERT BANNER */}
      {lastVetoMessage && (
        <div
          id="veto-alert-banner"
          className="bg-red-500/10 border-l-4 border-l-red-500 border-t border-r border-b border-red-500/30 ring-1 ring-red-500/20 text-red-100 p-3.5 rounded-lg shadow-xl flex items-start space-x-3 animate-pulse"
        >
          <div className="bg-red-600/20 p-2 rounded text-red-400 shrink-0">
            <AlertOctagon className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-center space-x-2">
              <span className="text-red-400 font-mono font-bold text-[10px] uppercase tracking-wider">
                RISK CONTROL VETO TRIGGERED
              </span>
            </div>
            <p className="text-xs font-mono mt-0.5 font-semibold text-red-200/90 leading-relaxed">{lastVetoMessage}</p>
          </div>
        </div>
      )}

      {/* 4 Agent Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {agentConfigs.map(({ role, title, subtitle, icon, color, borderAccent }) => {
          const agent = agents[role];
          const isWorking = agent?.status === 'working';
          const isVetoed = agent?.status === 'vetoed';

          return (
            <div
              key={role}
              className={`bg-[#14161B] rounded-lg border border-white/5 p-3.5 flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                borderAccent || ''
              } ${isWorking ? 'ring-1 ring-blue-500/60 shadow-[0_0_15px_rgba(59,130,246,0.15)]' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 rounded bg-black/40 border border-white/5">{icon}</div>
                    <div>
                      <h3 className="text-xs font-bold font-mono text-white leading-tight">{title}</h3>
                      <span className="text-[10px] font-mono text-slate-500 block uppercase tracking-wider">{subtitle}</span>
                    </div>
                  </div>

                  {/* Status Indicator Badge */}
                  <div className="flex items-center">
                    {isWorking && (
                      <span className="flex h-2.5 w-2.5 relative" title="Processing">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]"></span>
                      </span>
                    )}
                    {isVetoed && (
                      <span className="bg-red-500/20 text-red-400 border border-red-500/40 text-[9px] font-mono px-1.5 py-0.5 rounded uppercase font-bold">
                        VETO
                      </span>
                    )}
                    {!isWorking && !isVetoed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400/80" title="Ready" />
                    )}
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 font-mono bg-black/30 p-2 rounded border border-white/5 min-h-[3.25rem] line-clamp-3 leading-relaxed">
                  {agent?.lastMessage || 'Waiting for next step...'}
                </p>
              </div>

              <div className="mt-2 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-500 font-mono uppercase tracking-wider">
                <span>STATUS: <strong className="text-slate-300">{agent?.status?.toUpperCase() || 'IDLE'}</strong></span>
                <span>
                  {agent?.lastActiveTime
                    ? new Date(agent.lastActiveTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                    : '--'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
