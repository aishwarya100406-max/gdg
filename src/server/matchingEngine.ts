import { Instrument, ProposedOrder, FillReport } from '../types.js';

export class OrderMatchingEngine {
  /**
   * Generates a initial balanced synthetic order book around current instrument price
   */
  public static generateOrderBook(currentPrice: number): { bids: [number, number][]; asks: [number, number][] } {
    const bids: [number, number][] = [];
    const asks: [number, number][] = [];

    // 5 levels of depth
    for (let i = 1; i <= 6; i++) {
      const spreadStep = currentPrice * 0.001 * i;
      const bidPrice = Number((currentPrice - spreadStep).toFixed(2));
      const askPrice = Number((currentPrice + spreadStep).toFixed(2));

      // Random sizes between 50 and 500 shares
      const bidQty = Math.floor(80 + Math.random() * 400);
      const askQty = Math.floor(80 + Math.random() * 400);

      bids.push([bidPrice, bidQty]);
      asks.push([askPrice, askQty]);
    }

    // Bids descending, asks ascending
    bids.sort((a, b) => b[0] - a[0]);
    asks.sort((a, b) => a[0] - b[0]);

    return { bids, asks };
  }

  /**
   * Executes an order against the matching engine's order book.
   */
  public static executeOrder(
    order: ProposedOrder,
    instrument: Instrument
  ): { fillReport: FillReport; updatedOrderBook: { bids: [number, number][]; asks: [number, number][] } } {
    const isBuy = order.side === 'BUY';
    const reqQty = order.quantity;
    const orderBook = {
      bids: instrument.orderBook.bids.map(([p, q]) => [p, q] as [number, number]),
      asks: instrument.orderBook.asks.map(([p, q]) => [p, q] as [number, number]),
    };

    let remainingQty = reqQty;
    let totalFilledValue = 0;
    let filledQty = 0;
    let levelsMatched = 0;

    const matchingBook = isBuy ? orderBook.asks : orderBook.bids; // Buy order matches asks, Sell matches bids

    for (let i = 0; i < matchingBook.length; i++) {
      if (remainingQty <= 0) break;

      const [levelPrice, levelQty] = matchingBook[i];

      // Limit price check
      if (order.orderType === 'LIMIT') {
        if (isBuy && levelPrice > order.proposedPrice) break;
        if (!isBuy && levelPrice < order.proposedPrice) break;
      }

      levelsMatched++;
      const fillable = Math.min(remainingQty, levelQty);

      filledQty += fillable;
      totalFilledValue += fillable * levelPrice;
      remainingQty -= fillable;

      // Reduce level quantity
      matchingBook[i][1] -= fillable;
    }

    // Clean up empty levels
    const updatedBids = orderBook.bids.filter(([, q]) => q > 0);
    const updatedAsks = orderBook.asks.filter(([, q]) => q > 0);

    // If order needed more liquidity than available in top levels, simulate dynamic market liquidity fill
    if (remainingQty > 0) {
      const basePrice = instrument.price;
      // Slight slippage for dynamic liquidity fill
      const slippageFactor = isBuy ? 1.002 : 0.998;
      const dynamicPrice = Number((basePrice * slippageFactor).toFixed(2));

      filledQty += remainingQty;
      totalFilledValue += remainingQty * dynamicPrice;
      levelsMatched++;
      remainingQty = 0;
    }

    const avgFillPrice = filledQty > 0 ? Number((totalFilledValue / filledQty).toFixed(2)) : instrument.price;
    const expectedPrice = order.proposedPrice || instrument.price;
    const slippagePct = expectedPrice > 0 ? Number((((avgFillPrice - expectedPrice) / expectedPrice) * 100).toFixed(3)) : 0;

    const fillStatus: FillReport['status'] =
      filledQty === reqQty ? 'FILLED' : filledQty > 0 ? 'PARTIALLY_FILLED' : 'REJECTED_NO_LIQUIDITY';

    const reasoning = isBuy
      ? `Matched ${filledQty} shares against ask liquidity across ${levelsMatched} order book levels. Avg price $${avgFillPrice} (Slippage: ${slippagePct > 0 ? '+' : ''}${slippagePct}%).`
      : `Matched ${filledQty} shares against bid liquidity across ${levelsMatched} order book levels. Avg price $${avgFillPrice} (Slippage: ${slippagePct > 0 ? '+' : ''}${slippagePct}%).`;

    const fillReport: FillReport = {
      orderId: order.orderId,
      timestamp: Date.now(),
      symbol: order.symbol,
      side: order.side,
      requestedQty: reqQty,
      filledQty,
      avgFillPrice,
      status: fillStatus,
      slippagePct,
      totalCost: Number(totalFilledValue.toFixed(2)),
      executionReasoning: reasoning,
      matchingLevelsMatched: levelsMatched,
    };

    // Regenerate depth so orderbook stays deep
    const freshBook = this.generateOrderBook(instrument.price);

    return {
      fillReport,
      updatedOrderBook: freshBook,
    };
  }
}
