import React, { useState, useCallback } from 'react';
import type { AssetData, FeatureData, OHLCV } from '../types';
import { buildFeaturesFromOhlcv } from '../services/featureBuilder';
import { UploadIcon, FolderIcon, BrainIcon } from './icons';

interface AssetManagerProps {
  onAssetRegistered: (symbol: string, data: AssetData) => void;
  assets: Map<string, AssetData>;
  selectedSymbol: string | null;
  setSelectedSymbol: (symbol: string) => void;
  isSimulating: boolean;
  onTrainMetaModel: () => void;
  isTrainingMetaModel: boolean;
  metaModelReady: boolean;
}

const AssetManager: React.FC<AssetManagerProps> = ({ 
    onAssetRegistered, 
    assets, 
    selectedSymbol, 
    setSelectedSymbol,
    isSimulating,
    onTrainMetaModel,
    isTrainingMetaModel,
    metaModelReady
}) => {
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    setError(null);
    try {
      const text = await file.text();
      const lines = text.split('\n').filter(line => line.trim() !== '');
      const header = lines[0].split(',').map(h => h.trim().toLowerCase());
      
      const requiredCols = ['open', 'high', 'low', 'close', 'volume'];
      const tsCol = header.find(h => h.includes('time') || h.includes('date'));

      if (!tsCol || !requiredCols.every(col => header.includes(col))) {
          throw new Error('CSV must contain timestamp, open, high, low, close, volume columns.');
      }
      
      const ohlcvData: OHLCV[] = lines.slice(1).map(line => {
          const values = line.split(',');
          const row: any = {};
          header.forEach((h, i) => row[h] = values[i]);
          return {
              timestamp: new Date(row[tsCol]),
              open: parseFloat(row.open),
              high: parseFloat(row.high),
              low: parseFloat(row.low),
              close: parseFloat(row.close),
              volume: parseFloat(row.volume),
          };
      }).filter(d => !isNaN(d.timestamp.getTime()));

      ohlcvData.sort((a,b) => a.timestamp.getTime() - b.timestamp.getTime());

      const symbol = file.name.split(/[_.]/)[0].toUpperCase();
      const featureData: FeatureData[] = buildFeaturesFromOhlcv(ohlcvData);
      
      onAssetRegistered(symbol, { symbol, data: featureData });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsParsing(false);
      event.target.value = '';
    }
  }, [onAssetRegistered]);

  const isLoading = isParsing || isTrainingMetaModel;

  return (
    <div className="bg-gray-800 rounded-lg p-4 border border-gray-700">
      <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
        <FolderIcon className="h-6 w-6 text-cyan-400" />
        Asset Manager
      </h2>
      <div className="mb-4">
        <label htmlFor="file-upload" className={`relative cursor-pointer rounded-md font-medium text-cyan-400 hover:text-cyan-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-cyan-500 focus-within:ring-offset-gray-900 ${isSimulating || isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}>
          <div className="flex items-center justify-center w-full px-3 py-4 border-2 border-gray-600 border-dashed rounded-md">
            <div className="space-y-1 text-center">
              <UploadIcon className="mx-auto h-10 w-10 text-gray-500" />
              <div className="flex text-sm text-gray-400">
                <span>{isParsing ? 'Parsing...' : 'Upload a CSV'}</span>
                <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept=".csv" disabled={isLoading || isSimulating}/>
              </div>
              <p className="text-xs text-gray-500">OHLCV data</p>
            </div>
          </div>
        </label>
      </div>

      {error && <p className="text-red-400 text-sm mb-2">{error}</p>}
      
      {assets.size > 0 && (
          <div>
            <h3 className="text-md font-medium text-gray-300 mb-2">Registered Assets:</h3>
            <div className="space-y-2">
              {Array.from(assets.keys()).map(symbol => (
                  <button 
                    key={symbol}
                    onClick={() => setSelectedSymbol(symbol)}
                    disabled={isSimulating}
                    className={`w-full text-left px-3 py-2 rounded-md transition-colors text-sm font-medium ${selectedSymbol === symbol ? 'bg-cyan-500 text-white' : 'bg-gray-700 hover:bg-gray-600'} ${isSimulating ? 'cursor-not-allowed' : ''}`}
                  >
                    {symbol} ({assets.get(symbol)?.data.length} rows)
                  </button>
              ))}
            </div>
          </div>
      )}

      <div className="mt-4 pt-4 border-t border-gray-700">
        <button
            onClick={onTrainMetaModel}
            disabled={isSimulating || isTrainingMetaModel || assets.size < 2}
            className="w-full text-center px-3 py-2 rounded-md transition-colors text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white flex items-center justify-center gap-2"
        >
            <BrainIcon className="h-5 w-5" />
            {isTrainingMetaModel ? 'Training...' : 'Train Global Meta-Model'}
        </button>
        <p className={`text-xs text-center mt-2 ${assets.size < 2 ? 'text-gray-500' : 'text-gray-400'}`}>
            {metaModelReady 
                ? <span className="text-green-400">Meta-model is ready.</span>
                : 'Requires at least 2 assets.'
            }
        </p>
      </div>
    </div>
  );
};

export default AssetManager;
