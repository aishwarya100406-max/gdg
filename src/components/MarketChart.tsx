import React, { useState } from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign, PieChart, Layers, AlertCircle } from 'lucide-react';
import { Instrument, Portfolio, MarketEvent } from '../types.js';

interface MarketChartProps {
  instruments: Record<string, Instrument>;
  portfolio: Portfolio;
  activeEvent: MarketEvent | null;
}

export const MarketChart: React.FC<MarketChartProps> = ({ instruments, portfolio, activeEvent }) => {
  const symbols = Object.keys(instruments);
  const [selectedSymbol, setSelectedSymbol] = useState<string>(symbols[0] || 'NVDA');

  const currentInstrument = instruments[selectedSymbol] || Object.values(instruments)[0];
  const isPositive = currentInstrument ? currentInstrument.change24h >= 0 : true;

  const currentPos = portfolio.positions[selectedSymbol];

  return (
    <div className="bg-[#14161B] border border-white/5 rounded-lg p-4 flex flex-col space-y-4 shadow-xl font-sans">
      {/* Symbol Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-3">
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
          {symbols.map((sym) => {
            const inst = instruments[sym];
            const isSelected = sym === selectedSymbol;
            return (
              <button
                key={sym}
                id={`symbol-tab-${sym}`}
                onClick={() => setSelectedSymbol(sym)}
                className={`px-3 py-1.5 rounded text-xs font-semibold font-mono flex items-center space-x-1.5 transition-all ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-[0_0_10px_rgba(37,99,235,0.3)]'
                    : 'bg-black/30 hover:bg-black/50 text-slate-400 border border-white/5'
                }`}
              >
                <span>{sym}</span>
                <span className={inst.change24h >= 0 ? 'text-green-400 text-[10px]' : 'text-red-400 text-[10px]'}>
                  ${inst.price}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Market Event Banner */}
        {activeEvent && (
          <div className="bg-amber-500/10 border border-amber-500/30 text-amber-300 px-2.5 py-1 rounded text-[11px] flex items-center space-x-1.5 font-mono">
            <AlertCircle className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
            <span className="font-semibold">{activeEvent.title}</span>
          </div>
        )}
      </div>

      {/* Selected Symbol Price Summary */}
      {currentInstrument && (
        <div className="flex items-end justify-between">
          <div>
            <div className="text-[10px] text-slate-500 font-mono tracking-wider uppercase">{currentInstrument.name} • Global Feed</div>
            <div className="flex items-baseline space-x-3 mt-0.5">
              <span className="text-2xl font-bold font-mono text-white">${currentInstrument.price.toLocaleString()}</span>
              <span
                className={`text-xs font-semibold font-mono px-2 py-0.5 rounded flex items-center space-x-1 ${
                  isPositive ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
                }`}
              >
                {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>
                  {isPositive ? '+' : ''}
                  {currentInstrument.change24h}%
                </span>
              </span>
            </div>
          </div>

          {/* Position Info if held */}
          {currentPos && (
            <div className="text-right bg-black/40 border border-white/5 px-3 py-1.5 rounded">
              <div className="text-[9px] text-slate-500 uppercase tracking-widest font-mono">Position</div>
              <div className="text-xs font-mono font-semibold text-slate-200">
                {currentPos.quantity} units @ ${currentPos.avgBuyPrice}
              </div>
              <div
                className={`text-[11px] font-mono font-semibold ${
                  currentPos.unrealizedPnL >= 0 ? 'text-green-400' : 'text-red-400'
                }`}
              >
                PnL: ${currentPos.unrealizedPnL >= 0 ? '+' : ''}
                {currentPos.unrealizedPnL.toLocaleString()} ({currentPos.unrealizedPnLPct}%)
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recharts Price Area Chart */}
      {currentInstrument && currentInstrument.history.length > 0 && (
        <div className="h-44 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={currentInstrument.history} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
              <defs>
                <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={isPositive ? '#22c55e' : '#ef4444'} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={isPositive ? '#22c55e' : '#ef4444'} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="time" stroke="#475569" fontSize={10} tickLine={false} />
              <YAxis
                domain={['dataMin - 1', 'dataMax + 1']}
                stroke="#475569"
                fontSize={10}
                tickLine={false}
                tickFormatter={(v) => `$${v}`}
              />
              <Tooltip
                contentStyle={{ backgroundColor: '#0F1115', borderColor: '#334155', borderRadius: '4px' }}
                labelStyle={{ color: '#94a3b8', fontSize: '11px' }}
                itemStyle={{ color: '#60a5fa', fontSize: '12px', fontWeight: 'bold' }}
                formatter={(val: any) => [`$${val}`, 'Price']}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke={isPositive ? '#22c55e' : '#ef4444'}
                strokeWidth={1.5}
                fillOpacity={1}
                fill="url(#colorPrice)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Order Book Depth & Portfolio Meters Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/5">
        {/* Order Book Depth */}
        <div className="bg-black/40 border border-white/5 p-3 rounded font-mono">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
              <Layers className="w-3 h-3 text-blue-400" /> Matching Engine Order Depth
            </span>
            <span className="text-[9px] text-slate-500">Price-Time Priority</span>
          </div>

          {currentInstrument && (
            <div className="grid grid-cols-2 gap-2 text-xs">
              {/* Bids */}
              <div>
                <div className="text-[9px] text-green-400 font-bold mb-1 flex justify-between border-b border-white/5 pb-0.5">
                  <span>BID (BUY)</span>
                  <span>QTY</span>
                </div>
                {currentInstrument.orderBook.bids.slice(0, 4).map(([price, qty], idx) => (
                  <div key={`bid-${selectedSymbol}-${price}-${idx}`} className="flex justify-between text-[11px] text-slate-300 py-0.5">
                    <span className="text-green-400 font-medium">${price}</span>
                    <span className="text-slate-500">{qty}</span>
                  </div>
                ))}
              </div>

              {/* Asks */}
              <div>
                <div className="text-[9px] text-red-400 font-bold mb-1 flex justify-between border-b border-white/5 pb-0.5">
                  <span>ASK (SELL)</span>
                  <span>QTY</span>
                </div>
                {currentInstrument.orderBook.asks.slice(0, 4).map(([price, qty], idx) => (
                  <div key={`ask-${selectedSymbol}-${price}-${idx}`} className="flex justify-between text-[11px] text-slate-300 py-0.5">
                    <span className="text-red-400 font-medium">${price}</span>
                    <span className="text-slate-500">{qty}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Portfolio Balance & Capital Allocation */}
        <div className="bg-black/40 border border-white/5 p-3 rounded flex flex-col justify-between font-mono">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
              <PieChart className="w-3 h-3 text-blue-400" /> Capital &amp; Portfolio State
            </span>
            <span className="text-[10px] text-green-400 font-bold">
              ${portfolio.totalPortfolioValue.toLocaleString()} NAV
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center text-slate-300">
              <span className="text-slate-500 flex items-center gap-1 text-[11px]">
                <DollarSign className="w-3 h-3 text-slate-500" /> Cash Balance
              </span>
              <span className="font-bold text-slate-100">${portfolio.cashBalance.toLocaleString()}</span>
            </div>

            {/* Cash vs Position Bar */}
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden flex">
              <div
                className="bg-blue-500 h-full"
                style={{
                  width: `${Math.min(100, Math.max(0, (portfolio.cashBalance / portfolio.totalPortfolioValue) * 100))}%`,
                }}
                title="Cash Balance"
              />
              <div
                className="bg-green-500 h-full"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, 100 - (portfolio.cashBalance / portfolio.totalPortfolioValue) * 100)
                  )}%`,
                }}
                title="Positions Value"
              />
            </div>

            <div className="flex justify-between text-[9px] text-slate-500 pt-1 uppercase">
              <span>Cash: {((portfolio.cashBalance / portfolio.totalPortfolioValue) * 100).toFixed(1)}%</span>
              <span>
                Invested:{' '}
                {(
                  ((portfolio.totalPortfolioValue - portfolio.cashBalance) / portfolio.totalPortfolioValue) *
                  100
                ).toFixed(1)}
                %
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
