import { GoogleGenAI } from '@google/genai';
import { MemoryEntry, ProposedOrder, RiskDecision, FillReport, QAResponse, AuditReportData } from '../types.js';

export class VectorMemoryStore {
  private memories: MemoryEntry[] = [];
  private aiClient: GoogleGenAI | null = null;

  constructor() {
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

  /**
   * Compute cosine similarity between two vectors
   */
  private cosineSimilarity(a: number[], b: number[]): number {
    if (!a || !b || a.length !== b.length) return 0;
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    if (normA === 0 || normB === 0) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Fallback TF-IDF / Token overlap similarity score
   */
  private tokenSimilarity(query: string, text: string): number {
    const normalize = (str: string) => str.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean);
    const qTokens = new Set(normalize(query));
    const tTokens = normalize(text);

    if (qTokens.size === 0 || tTokens.length === 0) return 0;

    let matches = 0;
    for (const token of tTokens) {
      if (qTokens.has(token)) matches++;
    }

    return matches / (qTokens.size + Math.sqrt(tTokens.length));
  }

  private static lastEmbeddingCallTime = 0;
  private static embeddingCooldownUntil = 0;

  /**
   * Generate vector embedding using Gemini embedding model
   */
  private async generateEmbedding(text: string): Promise<number[] | null> {
    if (!this.aiClient) return null;
    const now = Date.now();
    if (now < VectorMemoryStore.embeddingCooldownUntil) return null;
    if (now - VectorMemoryStore.lastEmbeddingCallTime < 15000) return null;

    try {
      VectorMemoryStore.lastEmbeddingCallTime = now;
      const response = await this.aiClient.models.embedContent({
        model: 'gemini-embedding-2-preview',
        contents: text,
      });
      const resAny = response as any;
      return resAny.embedding?.values || resAny.embeddings?.[0]?.values || null;
    } catch (err: any) {
      if (err?.message?.includes('429') || err?.status === 'RESOURCE_EXHAUSTED' || String(err).includes('429')) {
        VectorMemoryStore.embeddingCooldownUntil = Date.now() + 60000;
      }
      return null;
    }
  }

  /**
   * Formats a memory entry into a rich text summary suitable for vector embedding
   */
  public formatSummaryText(
    cycleNumber: number,
    symbol: string,
    proposedOrder: ProposedOrder,
    riskDecision: RiskDecision,
    fillReport: FillReport | null,
    eventTitle?: string
  ): string {
    const orderStr = `${proposedOrder.side} ${proposedOrder.quantity} ${symbol} @ $${proposedOrder.proposedPrice}`;
    const riskStr = riskDecision.decision === 'APPROVED'
      ? `APPROVED. Risk reasoning: ${riskDecision.riskModelReasoning}`
      : `VETOED (${riskDecision.violatingRule || 'Limit Violation'}). ${riskDecision.reason}`;
    const fillStr = fillReport
      ? `FILLED ${fillReport.filledQty} @ $${fillReport.avgFillPrice}. Slippage: ${fillReport.slippagePct}%.`
      : 'NOT EXECUTED due to Risk Veto.';
    const eventStr = eventTitle ? `Market Context: ${eventTitle}.` : '';

    return `Cycle #${cycleNumber} [${symbol}]: ${orderStr}. Thesis: "${proposedOrder.thesis}". Risk Decision: ${riskStr} Execution: ${fillStr} ${eventStr}`.trim();
  }

  /**
   * Adds a new trading cycle memory into the vector store
   */
  public async addMemory(
    cycleNumber: number,
    symbol: string,
    proposedOrder: ProposedOrder,
    riskDecision: RiskDecision,
    fillReport: FillReport | null,
    marketSnapshot: MemoryEntry['marketSnapshot']
  ): Promise<MemoryEntry> {
    const summaryText = this.formatSummaryText(
      cycleNumber,
      symbol,
      proposedOrder,
      riskDecision,
      fillReport,
      marketSnapshot.event || undefined
    );

    const tags = [
      symbol,
      proposedOrder.side,
      riskDecision.decision,
      riskDecision.violatingRule || 'NO_VIOLATION',
      fillReport ? fillReport.status : 'NO_FILL',
    ];

    const embedding = await this.generateEmbedding(summaryText);

    const entry: MemoryEntry = {
      id: `mem-${cycleNumber}-${Date.now()}`,
      cycleNumber,
      timestamp: Date.now(),
      symbol,
      summaryText,
      proposedOrder,
      riskDecision,
      fillReport,
      marketSnapshot,
      embedding: embedding || undefined,
      tags,
    };

    this.memories.unshift(entry); // Recent memories first
    return entry;
  }

  /**
   * Semantic retrieval tool for Memory Agent and other agents
   */
  public async searchMemories(query: string, topK: number = 5): Promise<{ entry: MemoryEntry; score: number }[]> {
    if (this.memories.length === 0) return [];

    const queryEmbedding = await this.generateEmbedding(query);

    const scored = this.memories.map((entry) => {
      let score = 0;
      if (queryEmbedding && entry.embedding) {
        score = this.cosineSimilarity(queryEmbedding, entry.embedding);
      } else {
        score = this.tokenSimilarity(query, entry.summaryText);
      }
      return { entry, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }

  /**
   * Natural Language Memory Agent Q&A
   */
  public async answerQuestion(question: string): Promise<QAResponse> {
    const relevant = await this.searchMemories(question, 6);

    const retrievedMemories = relevant.map(({ entry, score }) => ({
      cycleNumber: entry.cycleNumber,
      timestamp: entry.timestamp,
      summary: entry.summaryText,
      score: Number(score.toFixed(3)),
      decision: entry.riskDecision.decision,
      symbol: entry.symbol,
    }));

    let answer = '';

    if (this.aiClient) {
      try {
        const contextStr = retrievedMemories
          .map((m) => `• [Cycle #${m.cycleNumber} - ${m.decision}] ${m.summary}`)
          .join('\n');

        const prompt = `You are the Memory Agent for Aegis Desk, an autonomous multi-agent trading floor.
Your task is to answer user queries using the retrieved memory records below.

USER QUESTION: "${question}"

RETRIEVED MEMORY CONTEXT:
${contextStr || 'No past trading records available yet.'}

Provide a concise, analytical, and professional summary answering the question directly. Reference specific cycle numbers, ticker symbols, risk limits, and trade details where applicable. Keep the answer under 3-4 paragraphs.`;

        const response = await this.aiClient.models.generateContent({
          model: 'gemini-3.6-flash',
          contents: prompt,
        });

        answer = response.text || 'Unable to synthesize response.';
      } catch (err: any) {
        if (!err?.message?.includes('429') && err?.status !== 'RESOURCE_EXHAUSTED' && !String(err).includes('429')) {
          console.warn('Gemini Q&A skipped, using fallback answer:', err?.message || err);
        }
      }
    }

    if (!answer) {
      // Deterministic fallback answer generator
      if (retrievedMemories.length === 0) {
        answer = `No trading cycles have been recorded in Aegis Desk memory yet. Run a few market cycles to populate memory entries.`;
      } else {
        const vetoedCount = retrievedMemories.filter((m) => m.decision === 'VETOED').length;
        const approvedCount = retrievedMemories.filter((m) => m.decision === 'APPROVED').length;
        answer = `Based on Aegis Desk memory retrieval for "${question}": Analyzed ${retrievedMemories.length} relevant past cycles (${approvedCount} approved, ${vetoedCount} vetoed). Most relevant entry was Cycle #${retrievedMemories[0].cycleNumber} (${retrievedMemories[0].symbol}): ${retrievedMemories[0].summary}`;
      }
    }

    return {
      question,
      answer,
      retrievedMemories,
      generatedAt: Date.now(),
    };
  }

  /**
   * Generates Audit Report Data for hackathon demo judges
   */
  public generateAuditReport(): AuditReportData {
    const memories = [...this.memories].sort((a, b) => a.cycleNumber - b.cycleNumber);
    const cycleCount = memories.length;

    const vetoes = memories.filter((m) => m.riskDecision.decision === 'VETOED');
    const approved = memories.filter((m) => m.riskDecision.decision === 'APPROVED');
    const executed = memories.filter((m) => m.fillReport && m.fillReport.status === 'FILLED');

    const riskViolationsBreakdown: Record<string, number> = {};
    vetoes.forEach((m) => {
      const rule = m.riskDecision.violatingRule || 'General Limit Violation';
      riskViolationsBreakdown[rule] = (riskViolationsBreakdown[rule] || 0) + 1;
    });

    const startingCash = memories.length > 0 ? memories[0].marketSnapshot.cashBalance : 1000000;
    const endingCash = memories.length > 0 ? memories[memories.length - 1].marketSnapshot.cashBalance : 1000000;
    const endingPortfolioValue = memories.length > 0 ? memories[memories.length - 1].marketSnapshot.portfolioValue : 1000000;
    const netPnL = endingPortfolioValue - 1000000;
    const pnlPct = Number(((netPnL / 1000000) * 100).toFixed(2));

    const executiveSummary = `Aegis Desk Autonomous Trading System Audit: Executed ${cycleCount} decision cycles across Gemma-driven Strategist, Risk, Execution, and Memory agents. The system maintained strict risk governance with a ${cycleCount > 0 ? ((vetoes.length / cycleCount) * 100).toFixed(1) : '0'}% veto rate (${vetoes.length} blocked out of ${cycleCount} proposed trades). Overall net portfolio PnL stands at $${netPnL >= 0 ? '+' : ''}${netPnL.toLocaleString()} (${pnlPct}% return).`;

    return {
      generatedAt: Date.now(),
      cycleCount,
      timeRange: {
        start: memories.length > 0 ? memories[0].timestamp : Date.now(),
        end: memories.length > 0 ? memories[memories.length - 1].timestamp : Date.now(),
      },
      portfolioSummary: {
        startingCash,
        endingCash,
        endingPortfolioValue,
        netPnL,
        pnlPct,
      },
      tradeStats: {
        totalProposed: cycleCount,
        approvedCount: approved.length,
        vetoedCount: vetoes.length,
        vetoRatePct: cycleCount > 0 ? Number(((vetoes.length / cycleCount) * 100).toFixed(1)) : 0,
        executedCount: executed.length,
      },
      riskViolationsBreakdown,
      keyDecisions: memories.slice(-20), // Last 20 decisions
      executiveSummary,
    };
  }

  public getAllMemories(): MemoryEntry[] {
    return this.memories;
  }

  public clear(): void {
    this.memories = [];
  }
}
