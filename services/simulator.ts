import type { FeatureData, LedgerEntry, SimulationProgress, SimulationResult, AssetModelState } from '../types';
import { FEATURE_COLS, HOLD_BARS, ALLOC_FRAC, TAKER_FEE, SLIPPAGE_PCT } from '../constants';
import { AssetModel } from './onlineLearner';

const computeReward = (netPnl: number, allocation: number): number => {
    if (allocation === 0) return 0.0;
    return netPnl / (allocation + 1e-9);
};

export async function* runSimulation(
    symbol: string, 
    data: FeatureData[], 
    retrainEvery: number,
    useWarmStart: boolean,
    metaModelState: AssetModelState | null
): AsyncGenerator<{ type: string; payload: any }> {

    const assetModel = new AssetModel(symbol);
    const ledger: LedgerEntry[] = [];
    let equity = 100000.0;
    const initialEquity = equity;

    if (useWarmStart && metaModelState) {
        console.log(`Warm-starting model for ${symbol} with meta-model state.`);
        assetModel.loadState(metaModelState);
    }

    const cleanData = data.filter(row => 
        FEATURE_COLS.every(col => row[col] !== undefined && row[col] !== null && !isNaN(row[col] as number))
        && row.target !== undefined
    );

    if (cleanData.length < 200) {
        yield { type: 'complete', payload: { ledger: [], finalEquity: equity, totalTrades: 0, winRate: 0, pnl: 0 }};
        return;
    }

    const initChunk = cleanData.slice(0, 2000);
    const X_init = initChunk.map(row => FEATURE_COLS.map(col => row[col] as number));
    const y_init = initChunk.map(row => row.target as number);
    assetModel.initialTrain(X_init, y_init);

    const startIndex = assetModel.ready && useWarmStart && metaModelState ? 0 : 2000;
    const totalSteps = cleanData.length - HOLD_BARS - 1;

    for (let i = startIndex; i < totalSteps; i++) {
        const row = cleanData[i];
        const x = FEATURE_COLS.map(col => row[col] as number);

        if (!assetModel.ready) continue;

        const pred = assetModel.predict(x);

        if (pred === 1) { // Only simulate long positions
            const entryPrice = cleanData[i + 1].open;
            const exitPrice = cleanData[i + 1 + HOLD_BARS].open;
            const allocation = ALLOC_FRAC * equity;
            const qty = allocation / entryPrice;

            const grossPnl = qty * (exitPrice - entryPrice);
            const fee = TAKER_FEE * (entryPrice * qty + exitPrice * qty);
            const slippage = SLIPPAGE_PCT * (entryPrice + exitPrice) / 2.0 * qty;
            const net = grossPnl - fee - slippage;

            equity += net;
            const reward = computeReward(net, allocation);
            
            assetModel.addExperience(x, pred, reward);
            
            ledger.push({
                timestamp: cleanData[i].timestamp,
                entry: entryPrice,
                exit: exitPrice,
                net: net,
                reward: reward,
                equity: equity,
            });
        }
        
        if ((i + 1) % retrainEvery === 0) {
            assetModel.updateWithExperience(512, 10.0);
        }

        if ((i + 1) % 50 === 0 || i === totalSteps - 1) {
            yield { 
                type: 'progress', 
                payload: { 
                    step: i + 1, 
                    totalSteps: totalSteps, 
                    equity: equity, 
                    lastMessage: 'Simulating...' 
                } as SimulationProgress
            };
            const result: SimulationResult = {
                ledger: [...ledger],
                finalEquity: equity,
                totalTrades: ledger.length,
                winRate: ledger.length > 0 ? (ledger.filter(t => t.net > 0).length / ledger.length) * 100 : 0,
                pnl: equity - initialEquity
            };
            yield { type: 'update', payload: result };
            await new Promise(resolve => setTimeout(resolve, 0)); 
        }
    }
    
    const finalResult: SimulationResult = {
        ledger,
        finalEquity: equity,
        totalTrades: ledger.length,
        winRate: ledger.length > 0 ? (ledger.filter(t => t.net > 0).length / ledger.length) * 100 : 0,
        pnl: equity - initialEquity
    };

    yield { type: 'complete', payload: finalResult };
}
