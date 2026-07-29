import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  SimulationState,
  Instrument,
  Portfolio,
  RiskLimitsConfig,
  MarketEvent,
  AgentStatus,
  ProposedOrder,
  RiskDecision,
  FillReport,
} from './src/types.js';
import { OrderMatchingEngine } from './src/server/matchingEngine.js';
import { VectorMemoryStore } from './src/server/vectorMemory.js';
import { AgentOrchestrator } from './src/server/agents.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

// Initialize Vector Memory and Agent Orchestrator
const memoryStore = new VectorMemoryStore();
const agentOrchestrator = new AgentOrchestrator(memoryStore);

// Default Risk Limits Config
let riskLimits: RiskLimitsConfig = {
  maxSingleOrderValue: 50000, // $50,000 limit
  maxInstrumentExposurePct: 15.0, // 15% single name exposure limit
  maxDrawdownPct: 5.0, // 5% portfolio drawdown threshold
  maxLeverage: 1.0,
  restrictedSymbols: [],
  maxPositionQty: {
    NVDA: 1000,
    AAPL: 1000,
    'BTC/USD': 5,
    'ETH/USD': 50,
    AEGIS: 1000,
  },
};

// Initial Market Instruments
const initialInstruments: Record<string, Instrument> = {
  NVDA: {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    price: 135.5,
    change24h: 2.45,
    high: 138.2,
    low: 132.8,
    volume: 1850000,
    history: generateInitialHistory(135.5),
    orderBook: OrderMatchingEngine.generateOrderBook(135.5),
  },
  AAPL: {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    price: 225.1,
    change24h: -0.85,
    high: 228.0,
    low: 223.5,
    volume: 1240000,
    history: generateInitialHistory(225.1),
    orderBook: OrderMatchingEngine.generateOrderBook(225.1),
  },
  'BTC/USD': {
    symbol: 'BTC/USD',
    name: 'Bitcoin / USD',
    price: 64200.0,
    change24h: 3.82,
    high: 65800.0,
    low: 62100.0,
    volume: 45000,
    history: generateInitialHistory(64200.0),
    orderBook: OrderMatchingEngine.generateOrderBook(64200.0),
  },
  AEGIS: {
    symbol: 'AEGIS',
    name: 'Aegis AI Hardware Index',
    price: 480.0,
    change24h: 1.12,
    high: 492.0,
    low: 472.0,
    volume: 850000,
    history: generateInitialHistory(480.0),
    orderBook: OrderMatchingEngine.generateOrderBook(480.0),
  },
};

function generateInitialHistory(basePrice: number) {
  const history: { time: string; price: number; volume: number }[] = [];
  let price = basePrice * 0.95;
  const now = Date.now();

  for (let i = 20; i >= 0; i--) {
    const timeStr = new Date(now - i * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const delta = (Math.random() - 0.48) * (basePrice * 0.008);
    price = Number(Math.max(1, price + delta).toFixed(2));
    history.push({
      time: timeStr,
      price,
      volume: Math.floor(5000 + Math.random() * 20000),
    });
  }
  history[history.length - 1].price = basePrice;
  return history;
}

// Initial Portfolio
let portfolio: Portfolio = {
  cashBalance: 847000,
  startingCash: 1000000,
  totalPortfolioValue: 1000000,
  realizedPnL: 0,
  positions: {
    NVDA: {
      symbol: 'NVDA',
      quantity: 500,
      avgBuyPrice: 130.0,
      currentPrice: 135.5,
      currentValue: 67750,
      unrealizedPnL: 2750,
      unrealizedPnLPct: 4.23,
    },
    AAPL: {
      symbol: 'AAPL',
      quantity: 380,
      avgBuyPrice: 220.0,
      currentPrice: 225.1,
      currentValue: 85538,
      unrealizedPnL: 1938,
      unrealizedPnLPct: 2.32,
    },
  },
};

// Simulation State Variables
let cycleNumber = 0;
let isAutoRunning = false;
let stepIntervalMs = 2000;
let autoTimer: NodeJS.Timeout | null = null;
let activeEvent: MarketEvent | null = null;

const agentStatuses: Record<string, AgentStatus> = {
  strategist: {
    role: 'strategist',
    name: 'Strategist Agent (Gemma)',
    status: 'idle',
    lastMessage: 'Standing by for market tick analysis.',
    lastActiveTime: Date.now(),
  },
  risk: {
    role: 'risk',
    name: 'Risk Control Agent (CRO)',
    status: 'idle',
    lastMessage: 'Risk tables loaded. Limits active ($50k max order, 15% concentration).',
    lastActiveTime: Date.now(),
  },
  execution: {
    role: 'execution',
    name: 'Execution Agent (Matching Engine)',
    status: 'idle',
    lastMessage: 'Order matching engine connected to venue depth.',
    lastActiveTime: Date.now(),
  },
  memory: {
    role: 'memory',
    name: 'Memory Agent (Vector Database)',
    status: 'idle',
    lastMessage: 'Semantic vector store initialized.',
    lastActiveTime: Date.now(),
  },
};

let recentCycles: {
  cycleNumber: number;
  timestamp: number;
  proposedOrder: ProposedOrder;
  riskDecision: RiskDecision;
  fillReport: FillReport | null;
}[] = [];

let stats = {
  totalTradesProposed: 0,
  tradesApproved: 0,
  tradesVetoed: 0,
  tradesExecuted: 0,
  totalSlippageCost: 0,
};

// Function to update market ticks
function tickMarketPrices() {
  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  Object.keys(initialInstruments).forEach((sym) => {
    const inst = initialInstruments[sym];
    let volatility = 0.004;

    // Apply event impact if event matches symbol or market-wide
    if (activeEvent && (activeEvent.symbol === 'ALL' || activeEvent.symbol === sym)) {
      if (activeEvent.impact === 'VOLATILE') volatility = 0.025;
      else if (activeEvent.impact === 'BULLISH') {
        inst.price = Number((inst.price * (1 + 0.008 + Math.random() * 0.012)).toFixed(2));
      } else if (activeEvent.impact === 'BEARISH') {
        inst.price = Number((inst.price * (1 - 0.008 - Math.random() * 0.012)).toFixed(2));
      }
    } else {
      const deltaPct = (Math.random() - 0.49) * volatility;
      inst.price = Number(Math.max(0.5, inst.price * (1 + deltaPct)).toFixed(2));
    }

    // High / Low / History update
    inst.high = Math.max(inst.high, inst.price);
    inst.low = Math.min(inst.low, inst.price);
    inst.history.push({
      time: nowStr,
      price: inst.price,
      volume: Math.floor(1000 + Math.random() * 8000),
    });
    if (inst.history.length > 30) inst.history.shift();

    // Regenerate depth
    inst.orderBook = OrderMatchingEngine.generateOrderBook(inst.price);

    // Update position mark-to-market in portfolio
    if (portfolio.positions[sym]) {
      const pos = portfolio.positions[sym];
      pos.currentPrice = inst.price;
      pos.currentValue = Number((pos.quantity * inst.price).toFixed(2));
      pos.unrealizedPnL = Number((pos.currentValue - pos.quantity * pos.avgBuyPrice).toFixed(2));
      pos.unrealizedPnLPct = Number(((pos.unrealizedPnL / (pos.quantity * pos.avgBuyPrice || 1)) * 100).toFixed(2));
    }
  });

  // Calculate total portfolio value
  let positionsTotal = 0;
  Object.values(portfolio.positions).forEach((pos) => {
    positionsTotal += pos.currentValue;
  });
  portfolio.totalPortfolioValue = Number((portfolio.cashBalance + positionsTotal).toFixed(2));
}

// Perform 1 Step Cycle
async function executeStepCycle() {
  cycleNumber++;
  tickMarketPrices();

  // 1. STRATEGIST
  agentStatuses.strategist.status = 'working';
  agentStatuses.strategist.lastMessage = `Analyzing live order book and signals for cycle #${cycleNumber}...`;
  agentStatuses.strategist.lastActiveTime = Date.now();

  const proposedOrder = await agentOrchestrator.runStrategist(
    cycleNumber,
    initialInstruments,
    portfolio,
    activeEvent
  );
  stats.totalTradesProposed++;

  agentStatuses.strategist.status = 'success';
  agentStatuses.strategist.lastMessage = `Proposed ${proposedOrder.side} ${proposedOrder.quantity} ${proposedOrder.symbol} @ $${proposedOrder.proposedPrice}. Thesis: ${proposedOrder.thesis}`;

  // 2. RISK
  agentStatuses.risk.status = 'working';
  agentStatuses.risk.lastMessage = `Evaluating ${proposedOrder.symbol} order against risk table limits...`;
  agentStatuses.risk.lastActiveTime = Date.now();

  const riskDecision = await agentOrchestrator.runRisk(
    proposedOrder,
    portfolio,
    riskLimits,
    initialInstruments[proposedOrder.symbol]
  );

  let fillReport: FillReport | null = null;

  if (riskDecision.decision === 'VETOED') {
    stats.tradesVetoed++;
    agentStatuses.risk.status = 'vetoed';
    agentStatuses.risk.lastMessage = `VETO TRIGGERED: ${riskDecision.violatingRule} - ${riskDecision.reason}`;

    agentStatuses.execution.status = 'idle';
    agentStatuses.execution.lastMessage = `Trade blocked by Risk Control. Execution bypassed.`;
  } else {
    stats.tradesApproved++;
    agentStatuses.risk.status = 'success';
    agentStatuses.risk.lastMessage = `APPROVED: Order value $${riskDecision.metricsChecked.proposedOrderValue.toLocaleString()} within $${riskLimits.maxSingleOrderValue.toLocaleString()} limit.`;

    // 3. EXECUTION
    agentStatuses.execution.status = 'working';
    agentStatuses.execution.lastMessage = `Submitting order to Matching Engine venue depth...`;
    agentStatuses.execution.lastActiveTime = Date.now();

    const inst = initialInstruments[proposedOrder.symbol];
    const execResult = await agentOrchestrator.runExecution(proposedOrder, inst);
    fillReport = execResult.fillReport;
    inst.orderBook = execResult.updatedOrderBook;

    stats.tradesExecuted++;

    // Update Portfolio Holdings
    if (fillReport.status === 'FILLED' || fillReport.status === 'PARTIALLY_FILLED') {
      const sym = proposedOrder.symbol;
      const fillQty = fillReport.filledQty;
      const fillPrice = fillReport.avgFillPrice;
      const totalCost = fillReport.totalCost;

      if (proposedOrder.side === 'BUY') {
        portfolio.cashBalance -= totalCost;
        if (!portfolio.positions[sym]) {
          portfolio.positions[sym] = {
            symbol: sym,
            quantity: fillQty,
            avgBuyPrice: fillPrice,
            currentPrice: fillPrice,
            currentValue: totalCost,
            unrealizedPnL: 0,
            unrealizedPnLPct: 0,
          };
        } else {
          const pos = portfolio.positions[sym];
          const newQty = pos.quantity + fillQty;
          const newAvgPrice = (pos.quantity * pos.avgBuyPrice + totalCost) / newQty;
          pos.quantity = newQty;
          pos.avgBuyPrice = Number(newAvgPrice.toFixed(2));
          pos.currentPrice = fillPrice;
          pos.currentValue = Number((newQty * fillPrice).toFixed(2));
        }
      } else if (proposedOrder.side === 'SELL') {
        portfolio.cashBalance += totalCost;
        if (portfolio.positions[sym]) {
          const pos = portfolio.positions[sym];
          const soldQty = Math.min(pos.quantity, fillQty);
          pos.quantity -= soldQty;
          if (pos.quantity <= 0) {
            delete portfolio.positions[sym];
          }
        }
      }
    }

    agentStatuses.execution.status = 'success';
    agentStatuses.execution.lastMessage = fillReport.executionReasoning;
  }

  // 4. MEMORY AGENT
  agentStatuses.memory.status = 'working';
  agentStatuses.memory.lastMessage = `Generating embedding and indexing cycle #${cycleNumber} in vector database...`;
  agentStatuses.memory.lastActiveTime = Date.now();

  const memEntry = await agentOrchestrator.runMemory(
    cycleNumber,
    proposedOrder.symbol,
    proposedOrder,
    riskDecision,
    fillReport,
    {
      price: initialInstruments[proposedOrder.symbol].price,
      portfolioValue: portfolio.totalPortfolioValue,
      cashBalance: portfolio.cashBalance,
      event: activeEvent ? activeEvent.title : null,
    }
  );

  agentStatuses.memory.status = 'success';
  agentStatuses.memory.lastMessage = `Indexed memory vector #${memEntry.id}. Total memories stored: ${memoryStore.getAllMemories().length}`;

  // Store in recent cycles history
  recentCycles.unshift({
    cycleNumber,
    timestamp: Date.now(),
    proposedOrder,
    riskDecision,
    fillReport,
  });
  if (recentCycles.length > 50) recentCycles.pop();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Routes
  app.get('/api/state', (req, res) => {
    const state: SimulationState = {
      isAutoRunning,
      stepIntervalMs,
      cycleNumber,
      marketEvents: [
        {
          id: 'ev-1',
          timestamp: Date.now(),
          title: 'NVIDIA AI Chip Supply Shortage',
          description: 'High demand causes GPU lead times to stretch, driving volatility.',
          impact: 'VOLATILE',
          symbol: 'NVDA',
          severity: 'HIGH',
        },
        {
          id: 'ev-2',
          timestamp: Date.now(),
          title: 'Federal Reserve Rate Surprise',
          description: 'Unexpected rate adjustments shift treasury yields and equity valuations.',
          impact: 'BEARISH',
          symbol: 'ALL',
          severity: 'HIGH',
        },
        {
          id: 'ev-3',
          timestamp: Date.now(),
          title: 'Crypto Institutional ETF Inflow Record',
          description: 'Record spot inflows trigger bullish sentiment across digital assets.',
          impact: 'BULLISH',
          symbol: 'BTC/USD',
          severity: 'MEDIUM',
        },
      ],
      activeEvent,
      instruments: initialInstruments,
      portfolio,
      riskLimits,
      agents: agentStatuses as SimulationState['agents'],
      memories: memoryStore.getAllMemories(),
      recentCycles,
      stats,
    };
    res.json(state);
  });

  app.post('/api/step', async (req, res) => {
    try {
      await executeStepCycle();
      res.json({ success: true, cycleNumber });
    } catch (err: any) {
      console.error('Step execution error:', err);
      res.status(500).json({ error: err?.message || 'Step execution failed' });
    }
  });

  app.post('/api/toggle-auto', (req, res) => {
    isAutoRunning = !isAutoRunning;
    if (isAutoRunning) {
      if (autoTimer) clearInterval(autoTimer);
      autoTimer = setInterval(async () => {
        try {
          await executeStepCycle();
        } catch (err) {
          console.error('Auto step error:', err);
        }
      }, stepIntervalMs);
    } else {
      if (autoTimer) clearInterval(autoTimer);
      autoTimer = null;
    }
    res.json({ isAutoRunning });
  });

  app.post('/api/speed', (req, res) => {
    const { intervalMs } = req.body;
    if (intervalMs && intervalMs >= 500) {
      stepIntervalMs = intervalMs;
      if (isAutoRunning) {
        if (autoTimer) clearInterval(autoTimer);
        autoTimer = setInterval(async () => {
          try {
            await executeStepCycle();
          } catch (err) {
            console.error('Auto step error:', err);
          }
        }, stepIntervalMs);
      }
    }
    res.json({ stepIntervalMs });
  });

  app.post('/api/config/risk', (req, res) => {
    const { maxSingleOrderValue, maxInstrumentExposurePct, maxDrawdownPct, restrictedSymbols } = req.body;
    if (typeof maxSingleOrderValue === 'number') riskLimits.maxSingleOrderValue = maxSingleOrderValue;
    if (typeof maxInstrumentExposurePct === 'number') riskLimits.maxInstrumentExposurePct = maxInstrumentExposurePct;
    if (typeof maxDrawdownPct === 'number') riskLimits.maxDrawdownPct = maxDrawdownPct;
    if (Array.isArray(restrictedSymbols)) riskLimits.restrictedSymbols = restrictedSymbols;

    res.json({ success: true, riskLimits });
  });

  app.post('/api/inject-event', (req, res) => {
    const { title, impact, symbol, severity } = req.body;
    if (title) {
      activeEvent = {
        id: `ev-custom-${Date.now()}`,
        timestamp: Date.now(),
        title,
        description: `User-injected hackathon event: ${title}`,
        impact: impact || 'VOLATILE',
        symbol: symbol || 'ALL',
        severity: severity || 'HIGH',
      };
    } else {
      activeEvent = null; // Clear event
    }
    res.json({ success: true, activeEvent });
  });

  app.post('/api/memory/query', async (req, res) => {
    const { query, topK } = req.body;
    const results = await memoryStore.searchMemories(query || '', topK || 5);
    res.json({ results });
  });

  app.post('/api/memory/qa', async (req, res) => {
    const { question } = req.body;
    if (!question) return res.status(400).json({ error: 'Question parameter is required' });
    const qaResult = await memoryStore.answerQuestion(question);
    res.json(qaResult);
  });

  app.get('/api/memory/audit-report', (req, res) => {
    const reportData = memoryStore.generateAuditReport();
    res.json(reportData);
  });

  app.post('/api/reset', (req, res) => {
    if (autoTimer) clearInterval(autoTimer);
    isAutoRunning = false;
    autoTimer = null;
    cycleNumber = 0;
    activeEvent = null;
    recentCycles = [];
    memoryStore.clear();
    stats = {
      totalTradesProposed: 0,
      tradesApproved: 0,
      tradesVetoed: 0,
      tradesExecuted: 0,
      totalSlippageCost: 0,
    };
    portfolio = {
      cashBalance: 847000,
      startingCash: 1000000,
      totalPortfolioValue: 1000000,
      realizedPnL: 0,
      positions: {
        NVDA: {
          symbol: 'NVDA',
          quantity: 500,
          avgBuyPrice: 130.0,
          currentPrice: 135.5,
          currentValue: 67750,
          unrealizedPnL: 2750,
          unrealizedPnLPct: 4.23,
        },
        AAPL: {
          symbol: 'AAPL',
          quantity: 380,
          avgBuyPrice: 220.0,
          currentPrice: 225.1,
          currentValue: 85538,
          unrealizedPnL: 1938,
          unrealizedPnLPct: 2.32,
        },
      },
    };
    res.json({ success: true });
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aegis Desk Trading Floor server running on http://localhost:${PORT}`);
  });
}

startServer();
