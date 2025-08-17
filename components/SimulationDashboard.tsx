import React, { useState, useEffect, useCallback } from 'react';
import type { AssetData, SimulationResult, SimulationProgress, AssetModelState } from '../types';
import { runSimulation } from '../services/simulator';
import EquityChart from './EquityChart';
import TradeLog from './TradeLog';
import { PlayIcon, StopIcon, ChartPieIcon, CogIcon } from './icons';

interface SimulationDashboardProps {
  symbol: string;
  assetData: AssetData;
  onSimulationStart: () => void;
  onSimulationComplete: (result: SimulationResult) => void;
  onSimulationUpdate: (result: SimulationResult) => void;
  result: SimulationResult | null;
  isSimulating: boolean;
  metaModel: AssetModelState | null;
}

const SimulationDashboard: React.FC<SimulationDashboardProps> = ({
  symbol,
  assetData,
  onSimulationStart,
  onSimulationComplete,
  onSimulationUpdate,
  result,
  isSimulating,
  metaModel,
}) => {
  const [retrainEvery, setRetrainEvery] = useState(100);
  const [useWarmStart, setUseWarmStart] = useState(true);
  const [progress, setProgress] = useState<SimulationProgress | null>(null);

  const startSimulation = useCallback(async () => {
    onSimulationStart();
    setProgress({ step: 0, totalSteps: assetData.data.length, equity: 100000, lastMessage: 'Initializing...' });

    const simulator = runSimulation(symbol, assetData.data, retrainEvery, useWarmStart && !!metaModel, metaModel);

    for await (const update of simulator) {
        if (update.type === 'progress') {
            setProgress(update.payload);
        } else if (update.type === 'update') {
            onSimulationUpdate(update.payload);
        } else if (update.type === 'complete') {
            onSimulationComplete(update.payload);
            setProgress(null);
        }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, assetData, retrainEvery, useWarmStart, metaModel, onSimulationStart, onSimulationComplete, onSimulationUpdate]);
  
  const totalTrades = result?.ledger.length ?? 0;
  const wins = result?.ledger.filter(t => t.net > 0).length ?? 0;
  const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
  const pnl = result?.finalEquity ? result.finalEquity - 100000 : 0;

  return (
    <div className="bg-gray-800 rounded-lg p-4 sm:p-6 border border-gray-700 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-gray-700 pb-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
             <ChartPieIcon className="h-7 w-7 text-cyan-400" />
            Simulation: <span className="text-cyan-400">{symbol}</span>
          </h2>
          <p className="text-gray-400 text-sm">Online learning with reward feedback.</p>
        </div>
        <button
            onClick={startSimulation}
            disabled={isSimulating}
            className="flex items-center justify-center gap-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold py-2 px-4 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed h-10"
          >
            {isSimulating ? <StopIcon className="h-5 w-5 animate-pulse" /> : <PlayIcon className="h-5 w-5" />}
            {isSimulating ? 'Running...' : 'Start Simulation'}
        </button>
      </div>

       <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
          <h3 className="text-md font-semibold text-white flex items-center gap-2">
            <CogIcon className="h-5 w-5 text-gray-400"/>
            Configuration
          </h3>
          <div className="flex items-center gap-2">
            <label htmlFor="retrain-every" className="text-sm font-medium text-gray-300">Retrain every</label>
            <input
              type="number"
              id="retrain-every"
              value={retrainEvery}
              onChange={(e) => setRetrainEvery(Math.max(1, parseInt(e.target.value, 10)))}
              className="bg-gray-900 border border-gray-600 rounded-md w-20 text-center py-1 focus:ring-cyan-500 focus:border-cyan-500"
              disabled={isSimulating}
            />
            <span className="text-sm text-gray-400">steps</span>
          </div>

           <div className="flex items-center gap-2" title={!metaModel ? "Train a meta-model from at least 2 assets first" : ""}>
                <input
                    type="checkbox"
                    id="warm-start"
                    checked={useWarmStart}
                    onChange={(e) => setUseWarmStart(e.target.checked)}
                    disabled={isSimulating || !metaModel}
                    className="h-4 w-4 rounded border-gray-600 bg-gray-900 text-cyan-600 focus:ring-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed"
                />
                <label htmlFor="warm-start" className={`text-sm font-medium ${!metaModel ? 'text-gray-500' : 'text-gray-300'}`}>
                    Use Meta-Model Warm-Start
                </label>
            </div>
        </div>

      {isSimulating && progress && (
        <div className="w-full bg-gray-700 rounded-full h-4">
          <div
            className="bg-cyan-500 h-4 rounded-full transition-all duration-200 ease-linear"
            style={{ width: `${(progress.step / progress.totalSteps) * 100}%` }}
          ></div>
           <div className="text-center text-xs font-medium text-white -mt-4">{Math.round((progress.step / progress.totalSteps) * 100)}%</div>
        </div>
      )}

      {result ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="bg-gray-900/50 p-4 rounded-lg">
                  <p className="text-sm text-gray-400">Final Equity</p>
                  <p className="text-2xl font-semibold text-white">${result.finalEquity.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
              </div>
              <div className="bg-gray-900/50 p-4 rounded-lg">
                  <p className="text-sm text-gray-400">Net PnL</p>
                  <p className={`text-2xl font-semibold ${pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>${pnl.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
              </div>
              <div className="bg-gray-900/50 p-4 rounded-lg">
                  <p className="text-sm text-gray-400">Total Trades</p>
                  <p className="text-2xl font-semibold text-white">{totalTrades}</p>
              </div>
              <div className="bg-gray-900/50 p-4 rounded-lg">
                  <p className="text-sm text-gray-400">Win Rate</p>
                  <p className="text-2xl font-semibold text-white">{winRate.toFixed(2)}%</p>
              </div>
          </div>
          <div className="h-96 bg-gray-900/50 p-4 rounded-lg">
             <EquityChart data={result.ledger} />
          </div>
          <TradeLog data={result.ledger} />
        </div>
      ) : (
        <div className="text-center py-16 text-gray-500">
            {isSimulating ? 'Simulation in progress, results will appear here...' : 'Run a simulation to see results.'}
        </div>
      )}
    </div>
  );
};

export default SimulationDashboard;
