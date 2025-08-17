export interface OHLCV {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FeatureData extends OHLCV {
  [key: string]: number | Date | undefined;
  target?: number;
}

export interface AssetData {
  symbol: string;
  data: FeatureData[];
}

export interface LedgerEntry {
  timestamp: Date;
  entry: number;
  exit: number;
  net: number;
  reward: number;
  equity: number;
}

export interface SimulationResult {
    ledger: LedgerEntry[];
    finalEquity: number;
    totalTrades: number;
    winRate: number;
    pnl: number;
}

export interface SimulationProgress {
    step: number;
    totalSteps: number;
    equity: number;
    lastMessage: string;
}

export interface AssetModelState {
    weights: number[];
    scaler: {
        mean: number[] | null;
        std: number[] | null;
    };
}
