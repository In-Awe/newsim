
import type { OHLCV, FeatureData } from '../types';

// Helper functions for technical indicators
const sma = (data: number[], period: number): (number | undefined)[] => {
    const result: (number | undefined)[] = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            result.push(undefined);
        } else {
            const sum = data.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0);
            result.push(sum / period);
        }
    }
    return result;
};

const ema = (data: number[], period: number): (number | undefined)[] => {
    const result: (number | undefined)[] = [];
    const k = 2 / (period + 1);
    let currentEma: number | undefined = undefined;
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            result.push(undefined);
        } else if (i === period - 1) {
            const sum = data.slice(0, period).reduce((a, b) => a + b, 0);
            currentEma = sum / period;
            result.push(currentEma);
        } else {
            currentEma = (data[i] * k) + (currentEma! * (1 - k));
            result.push(currentEma);
        }
    }
    return result;
};

export const buildFeaturesFromOhlcv = (ohlcv: OHLCV[]): FeatureData[] => {
    const df: FeatureData[] = ohlcv as FeatureData[];
    const closes = df.map(d => d.close);

    // SMAs and EMAs
    const sma3 = sma(closes, 3);
    const sma9 = sma(closes, 9);
    const sma21 = sma(closes, 21);
    const ema3 = ema(closes, 3);
    const ema9 = ema(closes, 9);
    const ema21 = ema(closes, 21);
    const ema12 = ema(closes, 12);
    const ema26 = ema(closes, 26);
    
    // MACD
    const macd_line: (number | undefined)[] = [];
    const macd_signal: (number | undefined)[] = [];
    const macd_hist: (number | undefined)[] = [];
    if (ema12 && ema26) {
        for(let i=0; i < df.length; i++) {
            if (ema12[i] !== undefined && ema26[i] !== undefined) {
                macd_line.push(ema12[i]! - ema26[i]!);
            } else {
                macd_line.push(undefined);
            }
        }
        const macd_ema9 = ema(macd_line.filter(v => v !== undefined) as number[], 9);
        // align macd_ema9 with original length
        let macd_ema9_idx = 0;
        for(let i=0; i < df.length; i++) {
             if (macd_line[i] !== undefined) {
                 if (macd_ema9_idx < macd_ema9.length) {
                    macd_signal.push(macd_ema9[macd_ema9_idx++]);
                 } else {
                    macd_signal.push(undefined);
                 }
             } else {
                 macd_signal.push(undefined);
             }
        }

        for (let i = 0; i < df.length; i++) {
            if (macd_line[i] !== undefined && macd_signal[i] !== undefined) {
                macd_hist.push(macd_line[i]! - macd_signal[i]!);
            } else {
                macd_hist.push(undefined);
            }
        }
    }
    
    // RSI
    const rsi14: (number | undefined)[] = [];
    for (let i = 0; i < df.length; i++) {
        if (i < 14) {
            rsi14.push(undefined);
            continue;
        }
        let gains = 0, losses = 0;
        for(let j=i-13; j<=i; j++) {
            const diff = df[j].close - df[j-1].close;
            if (diff > 0) gains += diff;
            else losses -= diff;
        }
        const avgGain = gains/14;
        const avgLoss = losses/14;
        if (avgLoss === 0) {
            rsi14.push(100);
        } else {
            const rs = avgGain / avgLoss;
            rsi14.push(100 - (100 / (1 + rs)));
        }
    }

    // ATR
    const atr14: (number | undefined)[] = [];
    const trs: (number | undefined)[] = [];
    for(let i=0; i<df.length; i++) {
        if (i===0) { trs.push(undefined); continue; }
        const tr = Math.max(df[i].high - df[i].low, Math.abs(df[i].high - df[i-1].close), Math.abs(df[i].low - df[i-1].close));
        trs.push(tr);
    }
    const sma_trs = sma(trs.filter(v=>v!==undefined) as number[], 14);
    let sma_trs_idx = 0;
    for (let i=0; i<df.length; i++) {
        if (trs[i] !== undefined) {
            atr14.push(sma_trs[sma_trs_idx++]);
        } else {
            atr14.push(undefined);
        }
    }


    // Bollinger Bands
    const bb_mid = sma(closes, 20);
    const bb_std: (number|undefined)[] = [];
    for(let i=0; i<df.length; i++) {
        if (i < 19) {
            bb_std.push(undefined);
        } else {
            const slice = closes.slice(i-19, i+1);
            const mean = bb_mid[i]!;
            const std = Math.sqrt(slice.map(x => Math.pow(x-mean, 2)).reduce((a,b)=>a+b, 0) / 20);
            bb_std.push(std);
        }
    }

    // Target
    for (let i = 0; i < df.length - 5; i++) {
        const logRet = Math.log(df[i+5].close) - Math.log(df[i].close);
        // Simple thresholding for target
        const thr = 0.001; // Example threshold
        if (logRet > thr) df[i].target = 1;
        else if (logRet < -thr) df[i].target = -1;
        else df[i].target = 0;
    }


    for (let i = 0; i < df.length; i++) {
        df[i].sma_3 = sma3[i];
        df[i].sma_9 = sma9[i];
        df[i].sma_21 = sma21[i];
        df[i].ema_3 = ema3[i];
        df[i].ema_9 = ema9[i];
        df[i].ema_21 = ema21[i];
        df[i].macd = macd_line[i];
        df[i].macd_signal = macd_signal[i];
        df[i].macd_hist = macd_hist[i];
        df[i].rsi_14 = rsi14[i];
        df[i].atr_14 = atr14[i];
        df[i].bb_mid = bb_mid[i];
        if (bb_mid[i] !== undefined && bb_std[i] !== undefined) {
            df[i].bb_upper = bb_mid[i]! + 2 * bb_std[i]!;
            df[i].bb_lower = bb_mid[i]! - 2 * bb_std[i]!;
        }

        const candle_body = Math.abs(df[i].close - df[i].open);
        const candle_size = df[i].high - df[i].low;
        const upper_wick = df[i].high - Math.max(df[i].close, df[i].open);
        const lower_wick = Math.min(df[i].close, df[i].open) - df[i].low;

        df[i].candle_body = candle_body;
        df[i].candle_size = candle_size;
        df[i].upper_wick = upper_wick;
        df[i].lower_wick = lower_wick;
        
        df[i].body_to_range = candle_size > 0 ? candle_body / candle_size : 0;
        df[i].wick_imbalance = candle_size > 0 ? (upper_wick - lower_wick) / candle_size : 0;
    }

    return df;
};
