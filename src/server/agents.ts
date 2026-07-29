import { GoogleGenAI, Type } from '@google/genai';
import {
  Instrument,
  Portfolio,
  RiskLimitsConfig,
  ProposedOrder,
  RiskDecision,
  FillReport,
  MarketEvent,
  AgentStatus,
  MetricsChecked,
} from '../types.js';
import { OrderMatchingEngine } from './matchingEngine.js';
import { VectorMemoryStore } from './vectorMemory.js';

export class AgentOrchestrator {
  private aiClient: GoogleGenAI | null = null;
  private memoryStore: VectorMemoryStore;

  private static lastGeminiCallTime = 0;
  private static cooldownUntil = 0;

  constructor(memoryStore: VectorMemoryStore) {
    this.memoryStore = memoryStore;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      this.aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });
    }
  }

  private canCallGemini(): boolean {
    if (!this.aiClient) return false;
    const now = Date.now();
    if (now < AgentOrchestrator.cooldownUntil) return false;
    // Free tier rate limit is 5 requests per minute. Enforce min 15s between automated LLM calls.
    if (now - AgentOrchestrator.lastGeminiCallTime < 15000) {
      return false;
    }
    return true;
  }

  private recordGeminiCallSuccess() {
    AgentOrchestrator.lastGeminiCallTime = Date.now();
  }

  private recordGeminiQuotaExceeded() {
    AgentOrchestrator.cooldownUntil = Date.now() + 60000;
    console.log('[Aegis Agent Engine] Gemini rate limit reached (429). Using deterministic reasoning engine for 60s.');
  }

  // ==========================================
  // 1. STRATEGIST AGENT
  // ==========================================
  public async runStrategist(
    cycleNumber: number,
    instruments: Record<string, Instrument>,
    portfolio: Portfolio,
    activeEvent: MarketEvent | null
  ): Promise<ProposedOrder> {
    const symbolList = Object.keys(instruments);
    const chosenSymbol = symbolList[Math.floor(Math.random() * symbolList.length)];
    const instrument = instruments[chosenSymbol];

    // Default quantitative decision heuristic
    const defaultSide: 'BUY' | 'SELL' =
      activeEvent?.impact === 'BEARISH'
        ? 'SELL'
        : activeEvent?.impact === 'BULLISH'
        ? 'BUY'
        : Math.random() > 0.4
        ? 'BUY'
        : 'SELL';

    // Quantity range between 100 and 400 shares (or crypto equivalent)
    const baseQty = chosenSymbol.includes('BTC') ? 0.8 : chosenSymbol.includes('ETH') ? 5 : 200;
    const scale = activeEvent?.severity === 'HIGH' ? 2.5 : 1.2;
    const qty = Number((baseQty * scale * (0.8 + Math.random() * 0.5)).toFixed(chosenSymbol.includes('/') ? 2 : 0));
    const proposedPrice = instrument.price;

    let order: ProposedOrder = {
      orderId: `ord-${cycleNumber}-${Date.now()}`,
      timestamp: Date.now(),
      symbol: chosenSymbol,
      side: defaultSide,
      quantity: qty,
      proposedPrice,
      orderType: 'LIMIT',
      thesis: `Quantitative momentum signal triggered on ${chosenSymbol} following ${
        activeEvent ? activeEvent.title : 'price action consolidation'
      }.`,
      rationaleDetails: {
        technicalSignal: `${instrument.change24h >= 0 ? '+' : ''}${instrument.change24h}% 24h momentum crossover`,
        riskRewardRatio: '1:2.8',
        catalyst: activeEvent ? activeEvent.title : 'Technical breakout',
      },
    };

    // If Gemini client available and not rate-limited, enhance thesis with Gemma model
    if (this.canCallGemini()) {
      try {
        this.recordGeminiCallSuccess();
        const prompt = `You are the Strategist Agent for Aegis Desk, a Gemma-powered autonomous trading bot.
Current Market Context:
- Target Symbol: ${chosenSymbol} @ $${instrument.price} (24h Change: ${instrument.change24h}%)
- Active Market News/Event: ${activeEvent ? `${activeEvent.title} (${activeEvent.impact} impact)` : 'Normal market conditions'}
- Proposed Direction: ${defaultSide} ${qty} units @ $${proposedPrice}

Generate a concise 1-2 sentence thesis explaining why Aegis Desk should issue this ${defaultSide} order on ${chosenSymbol}.
Return response as JSON:
{
  "thesis": "1-2 sentence market thesis",
  "technicalSignal": "technical indicator note",
  "riskRewardRatio": "1:X.X ratio",
  "catalyst": "key driving catalyst"
}`;

        const response = await this.aiClient!.models.generateContent({
          model: 'gemini-3.6-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                thesis: { type: Type.STRING },
                technicalSignal: { type: Type.STRING },
                riskRewardRatio: { type: Type.STRING },
                catalyst: { type: Type.STRING },
              },
              required: ['thesis', 'technicalSignal', 'riskRewardRatio', 'catalyst'],
            },
          },
        });

        if (response.text) {
          const parsed = JSON.parse(response.text);
          order.thesis = parsed.thesis || order.thesis;
          order.rationaleDetails.technicalSignal = parsed.technicalSignal || order.rationaleDetails.technicalSignal;
          order.rationaleDetails.riskRewardRatio = parsed.riskRewardRatio || order.rationaleDetails.riskRewardRatio;
          order.rationaleDetails.catalyst = parsed.catalyst || order.rationaleDetails.catalyst;
        }
      } catch (err: any) {
        if (err?.message?.includes('429') || err?.status === 'RESOURCE_EXHAUSTED' || String(err).includes('429')) {
          this.recordGeminiQuotaExceeded();
        }
      }
    }

    return order;
  }

  // ==========================================
  // 2. RISK AGENT
  // ==========================================
  public async runRisk(
    order: ProposedOrder,
    portfolio: Portfolio,
    limits: RiskLimitsConfig,
    instrument: Instrument
  ): Promise<RiskDecision> {
    const orderValue = order.quantity * order.proposedPrice;
    const currentPosition = portfolio.positions[order.symbol]?.currentValue || 0;
    const totalPortfolio = Math.max(portfolio.totalPortfolioValue, 1);
    const postTradePosition = order.side === 'BUY' ? currentPosition + orderValue : currentPosition - orderValue;
    const currentExposurePct = Number(((currentPosition / totalPortfolio) * 100).toFixed(2));
    const postTradeExposurePct = Number(((postTradePosition / totalPortfolio) * 100).toFixed(2));
    const drawdownPct = Number((((portfolio.startingCash - portfolio.totalPortfolioValue) / portfolio.startingCash) * 100).toFixed(2));

    const metricsChecked: MetricsChecked = {
      proposedOrderValue: Number(orderValue.toFixed(2)),
      maxOrderValueLimit: limits.maxSingleOrderValue,
      currentExposurePct,
      postTradeExposurePct,
      maxExposureLimitPct: limits.maxInstrumentExposurePct,
      portfolioDrawdownPct: drawdownPct,
      availableCash: Number(portfolio.cashBalance.toFixed(2)),
    };

    let decision: 'APPROVED' | 'VETOED' = 'APPROVED';
    let reason = 'Order satisfies all position size, single-trade value, and exposure limit constraints.';
    let violatingRule: string | null = null;

    // Strict Numeric Checks (Hardcoded Risk Limit Rules)
    if (limits.restrictedSymbols.includes(order.symbol)) {
      decision = 'VETOED';
      violatingRule = 'Restricted Asset Policy';
      reason = `Symbol ${order.symbol} is currently on the desk's Compliance Restricted List. Trading blocked.`;
    } else if (orderValue > limits.maxSingleOrderValue) {
      decision = 'VETOED';
      violatingRule = 'Single Order Value Limit';
      reason = `Proposed trade value $${orderValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} exceeds max single-order limit of $${limits.maxSingleOrderValue.toLocaleString('en-US')}.`;
    } else if (order.side === 'BUY' && postTradeExposurePct > limits.maxInstrumentExposurePct) {
      decision = 'VETOED';
      violatingRule = 'Single-Name Exposure Limit';
      reason = `Post-trade position exposure of ${postTradeExposurePct}% exceeds maximum single-name concentration limit of ${limits.maxInstrumentExposurePct}%.`;
    } else if (order.side === 'BUY' && orderValue > portfolio.cashBalance) {
      decision = 'VETOED';
      violatingRule = 'Insufficient Liquidity / Cash Balance';
      reason = `Order value $${orderValue.toLocaleString('en-US', { maximumFractionDigits: 0 })} exceeds available unallocated cash balance $${portfolio.cashBalance.toLocaleString('en-US', { maximumFractionDigits: 0 })}.`;
    } else if (drawdownPct > limits.maxDrawdownPct) {
      decision = 'VETOED';
      violatingRule = 'Max Portfolio Drawdown Circuit Breaker';
      reason = `Current portfolio drawdown (${drawdownPct}%) breaches max drawdown threshold (${limits.maxDrawdownPct}%). All new position acquisition suspended.`;
    }

    let riskModelReasoning = decision === 'APPROVED'
      ? `Risk model verified 5 risk metrics. Single trade value ($${orderValue.toFixed(0)}) < limit ($${limits.maxSingleOrderValue}). Concentration (${postTradeExposurePct}%) < limit (${limits.maxInstrumentExposurePct}%). Approved for matching.`
      : `VETO TRIGGERED: ${violatingRule}. ${reason}`;

    // Optional LLM enrichment for CRO style explanation
    if (this.canCallGemini()) {
      try {
        this.recordGeminiCallSuccess();
        const prompt = `You are Chief Risk Officer (CRO) of Aegis Desk.
Review this trade:
- Order: ${order.side} ${order.quantity} ${order.symbol} @ $${order.proposedPrice} (Total Value: $${orderValue.toFixed(0)})
- Decision: ${decision}
- Rule Violated: ${violatingRule || 'None'}
- Metrics: Order Value = $${orderValue.toFixed(0)} (Max: $${limits.maxSingleOrderValue}), Exposure = ${postTradeExposurePct}% (Max: ${limits.maxInstrumentExposurePct}%)

Provide a 1-sentence CRO risk evaluation statement matching this decision.
Return JSON: { "croStatement": "1 sentence statement" }`;

        const response = await this.aiClient!.models.generateContent({
          model: 'gemini-3.6-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                croStatement: { type: Type.STRING },
              },
              required: ['croStatement'],
            },
          },
        });

        if (response.text) {
          const parsed = JSON.parse(response.text);
          if (parsed.croStatement) {
            riskModelReasoning = `${parsed.croStatement} Metrics: Order $${orderValue.toFixed(0)} / $${limits.maxSingleOrderValue}, Exposure ${postTradeExposurePct}% / ${limits.maxInstrumentExposurePct}%.`;
          }
        }
      } catch (err: any) {
        if (err?.message?.includes('429') || err?.status === 'RESOURCE_EXHAUSTED' || String(err).includes('429')) {
          this.recordGeminiQuotaExceeded();
        }
      }
    }

    return {
      decisionId: `risk-${Date.now()}`,
      orderId: order.orderId,
      timestamp: Date.now(),
      decision,
      reason,
      violatingRule,
      metricsChecked,
      riskModelReasoning,
    };
  }

  // ==========================================
  // 3. EXECUTION AGENT
  // ==========================================
  public async runExecution(
    order: ProposedOrder,
    instrument: Instrument
  ): Promise<{ fillReport: FillReport; updatedOrderBook: Instrument['orderBook'] }> {
    const { fillReport, updatedOrderBook } = OrderMatchingEngine.executeOrder(order, instrument);
    return { fillReport, updatedOrderBook };
  }

  // ==========================================
  // 4. MEMORY AGENT
  // ==========================================
  public async runMemory(
    cycleNumber: number,
    symbol: string,
    proposedOrder: ProposedOrder,
    riskDecision: RiskDecision,
    fillReport: FillReport | null,
    marketSnapshot: { price: number; portfolioValue: number; cashBalance: number; event: string | null }
  ) {
    return await this.memoryStore.addMemory(
      cycleNumber,
      symbol,
      proposedOrder,
      riskDecision,
      fillReport,
      marketSnapshot
    );
  }
}
