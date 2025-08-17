import React, { useState, useCallback } from 'react';
import type { AssetData, SimulationResult, AssetModelState, FeatureData } from './types';
import AssetManager from './components/AssetManager';
import SimulationDashboard from './components/SimulationDashboard';
import InfoPanel from './components/InfoPanel';
import { BrainIcon, ChartBarIcon } from './components/icons';
import { AssetModel } from './services/onlineLearner';
import { FEATURE_COLS } from './constants';

export default function App(): React.ReactNode {
  const [assets, setAssets] = useState<Map<string, AssetData>>(new Map());
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [metaModel, setMetaModel] = useState<AssetModelState | null>(null);
  const [isTrainingMeta, setIsTrainingMeta] = useState(false);

  const handleAssetRegistered = (symbol: string, data: AssetData) => {
    const newAssets = new Map(assets);
    newAssets.set(symbol, data);
    setAssets(newAssets);
    if (!selectedSymbol) {
      setSelectedSymbol(symbol);
    }
  };

  const handleSimulationStart = () => {
    setIsSimulating(true);
    setSimulationResult(null);
  };

  const handleSimulationComplete = (result: SimulationResult) => {
    setSimulationResult(result);
    setIsSimulating(false);
  };

  const handleSimulationUpdate = (result: SimulationResult) => {
    setSimulationResult(result);
  }

  const handleTrainMetaModel = useCallback(async () => {
    if (assets.size < 2) return;
    setIsTrainingMeta(true);
    
    // Use a timeout to allow the UI to update to the "Training..." state
    await new Promise(resolve => setTimeout(resolve, 50));

    try {
        const allData: FeatureData[] = Array.from(assets.values()).flatMap(asset => asset.data);
        const cleanData = allData.filter(row => 
            FEATURE_COLS.every(col => row[col] !== undefined && row[col] !== null && !isNaN(row[col] as number))
            && row.target !== undefined
        );

        if (cleanData.length > 100) {
            const metaModelTrainer = new AssetModel('META');
            const X = cleanData.map(row => FEATURE_COLS.map(col => row[col] as number));
            const y = cleanData.map(row => row.target as number);
            metaModelTrainer.initialTrain(X, y);
            setMetaModel(metaModelTrainer.getState());
        } else {
            console.warn("Not enough clean data across all assets to train a meta-model.");
        }
    } catch (error) {
        console.error("Failed to train meta model:", error);
    } finally {
        setIsTrainingMeta(false);
    }
  }, [assets]);


  return (
    <div className="min-h-screen bg-gray-900 text-gray-200 font-sans">
      <header className="bg-gray-800/50 backdrop-blur-sm border-b border-gray-700 p-4 sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrainIcon className="h-8 w-8 text-cyan-400" />
            <h1 className="text-2xl font-bold tracking-tight text-white">
              HFT Online Learning Simulator
            </h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 space-y-6">
          <AssetManager 
            onAssetRegistered={handleAssetRegistered} 
            assets={assets} 
            selectedSymbol={selectedSymbol}
            setSelectedSymbol={setSelectedSymbol}
            isSimulating={isSimulating}
            onTrainMetaModel={handleTrainMetaModel}
            isTrainingMetaModel={isTrainingMeta}
            metaModelReady={!!metaModel}
          />
          <InfoPanel />
        </aside>

        <div className="lg:col-span-9">
          {assets.size > 0 && selectedSymbol ? (
            <SimulationDashboard
              key={selectedSymbol}
              symbol={selectedSymbol}
              assetData={assets.get(selectedSymbol)!}
              onSimulationStart={handleSimulationStart}
              onSimulationComplete={handleSimulationComplete}
              onSimulationUpdate={handleSimulationUpdate}
              result={simulationResult}
              isSimulating={isSimulating}
              metaModel={metaModel}
            />
          ) : (
            <div className="bg-gray-800 rounded-lg p-8 flex flex-col items-center justify-center h-full text-center border-2 border-dashed border-gray-700">
                <ChartBarIcon className="h-16 w-16 text-gray-600 mb-4" />
                <h2 className="text-xl font-semibold text-white">No Assets Loaded</h2>
                <p className="text-gray-400 mt-2">
                    Please upload a CSV file using the Asset Manager to begin a simulation.
                </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
