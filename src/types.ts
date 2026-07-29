export type AgentRole = 'strategist' | 'risk' | 'execution' | 'memory';

export interface Instrument {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  high: number;
  low: number;
  volume: number;
  history: { time: string; price: number; volume: number }[];
  orderBook: {
    bids: [number, number][]; // [price, qty]
    asks: [number, number][]; // [price, qty]
  };
}

export interface Position {
  symbol: string;
  quantity: number;
  avgBuyPrice: number;
  currentPrice: number;
  currentValue: number;
  unrealizedPnL: number;
  unrealizedPnLPct: number;
}

export interface Portfolio {
  cashBalance: number;
  startingCash: number;
  totalPortfolioValue: number;
  realizedPnL: number;
  positions: Record<string, Position>;
}

export interface MarketEvent {
  id: string;
  timestamp: number;
  title: string;
  description: string;
  impact: 'BULLISH' | 'BEARISH' | 'VOLATILE';
  symbol: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface RiskLimitsConfig {
  maxSingleOrderValue: number; // e.g. $50,000
  maxInstrumentExposurePct: number; // e.g. 15% of portfolio
  maxDrawdownPct: number; // e.g. 5%
  maxLeverage: number; // e.g. 1.0x
  restrictedSymbols: string[];
  maxPositionQty: Record<string, number>;
}

export interface ProposedOrder {
  orderId: string;
  timestamp: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  quantity: number;
  proposedPrice: number;
  orderType: 'LIMIT' | 'MARKET';
  thesis: string;
  rationaleDetails: {
    technicalSignal: string;
    riskRewardRatio: string;
    catalyst: string;
  };
}

export interface MetricsChecked {
  proposedOrderValue: number;
  maxOrderValueLimit: number;
  currentExposurePct: number;
  postTradeExposurePct: number;
  maxExposureLimitPct: number;
  portfolioDrawdownPct: number;
  availableCash: number;
}

export interface RiskDecision {
  decisionId: string;
  orderId: string;
  timestamp: number;
  decision: 'APPROVED' | 'VETOED';
  reason: string;
  violatingRule: string | null;
  metricsChecked: MetricsChecked;
  riskModelReasoning: string;
}

export interface FillReport {
  orderId: string;
  timestamp: number;
  symbol: string;
  side: 'BUY' | 'SELL';
  requestedQty: number;
  filledQty: number;
  avgFillPrice: number;
  status: 'FILLED' | 'PARTIALLY_FILLED' | 'REJECTED_NO_LIQUIDITY' | 'CANCELLED';
  slippagePct: number;
  totalCost: number;
  executionReasoning: string;
  matchingLevelsMatched: number;
}

export interface MemoryEntry {
  id: string;
  cycleNumber: number;
  timestamp: number;
  symbol: string;
  summaryText: string;
  proposedOrder: ProposedOrder;
  riskDecision: RiskDecision;
  fillReport: FillReport | null;
  marketSnapshot: {
    price: number;
    portfolioValue: number;
    cashBalance: number;
    event: string | null;
  };
  embedding?: number[];
  tags: string[];
}

export interface AgentStatus {
  role: AgentRole;
  name: string;
  status: 'idle' | 'working' | 'success' | 'vetoed' | 'error';
  lastMessage: string;
  lastActiveTime: number;
}

export interface SimulationState {
  isAutoRunning: boolean;
  stepIntervalMs: number;
  cycleNumber: number;
  marketEvents: MarketEvent[];
  activeEvent: MarketEvent | null;
  instruments: Record<string, Instrument>;
  portfolio: Portfolio;
  riskLimits: RiskLimitsConfig;
  agents: Record<AgentRole, AgentStatus>;
  memories: MemoryEntry[];
  recentCycles: {
    cycleNumber: number;
    timestamp: number;
    proposedOrder: ProposedOrder;
    riskDecision: RiskDecision;
    fillReport: FillReport | null;
  }[];
  stats: {
    totalTradesProposed: number;
    tradesApproved: number;
    tradesVetoed: number;
    tradesExecuted: number;
    totalSlippageCost: number;
  };
}

export interface QAResponse {
  question: string;
  answer: string;
  retrievedMemories: {
    cycleNumber: number;
    timestamp: number;
    summary: string;
    score: number;
    decision: 'APPROVED' | 'VETOED';
    symbol: string;
  }[];
  generatedAt: number;
}

export interface AuditReportData {
  generatedAt: number;
  cycleCount: number;
  timeRange: { start: number; end: number };
  portfolioSummary: {
    startingCash: number;
    endingCash: number;
    endingPortfolioValue: number;
    netPnL: number;
    pnlPct: number;
  };
  tradeStats: {
    totalProposed: number;
    approvedCount: number;
    vetoedCount: number;
    vetoRatePct: number;
    executedCount: number;
  };
  riskViolationsBreakdown: Record<string, number>;
  keyDecisions: MemoryEntry[];
  executiveSummary: string;
}
