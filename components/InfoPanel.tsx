
import React from 'react';
import { InfoIcon } from './icons';

const InfoPanel: React.FC = () => {
  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
        <InfoIcon className="h-6 w-6 text-cyan-400" />
        How To Use
      </h2>
      <div className="text-sm text-gray-400 space-y-4">
        <div>
          <h3 className="font-semibold text-gray-200">1. Ingest Historic Data</h3>
          <p>Click "Upload a CSV" and select a file with OHLCV data. The symbol is inferred from the filename (e.g., `BTCUSDT_1m.csv`).</p>
        </div>
        <div>
          <h3 className="font-semibold text-gray-200">2. Run Simulation</h3>
          <p>Select a registered asset. Adjust the "Retrain every" parameter if desired, then click "Start Simulation".</p>
        </div>
        <div>
          <h3 className="font-semibold text-gray-200">3. Inspect Results</h3>
          <p>The equity curve, performance metrics, and a detailed trade log will appear once the simulation is complete.</p>
        </div>
        <div>
            <h3 className="font-semibold text-gray-200 mt-4">Design Notes</h3>
            <ul className="list-disc list-inside space-y-2 mt-2">
                <li><span className="font-semibold text-cyan-400/80">Online Learning:</span> A simplified model for each asset learns from its mistakes and successes during the simulation.</li>
                <li><span className="font-semibold text-cyan-400/80">Reward Feedback:</span> Profitable trades reinforce the model's behavior, while losses diminish the influence of the feature set that led to them.</li>
                <li><span className="font-semibold text-cyan-400/80">Experience Buffer:</span> The model learns from a buffer of recent experiences to stabilize learning and prevent overfitting to the latest trades.</li>
            </ul>
        </div>
      </div>
    </div>
  );
};

export default InfoPanel;
