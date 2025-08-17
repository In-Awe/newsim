
import React, { useState } from 'react';
import type { LedgerEntry } from '../types';
import { TableIcon } from './icons';

interface TradeLogProps {
  data: LedgerEntry[];
}

const ROWS_PER_PAGE = 10;

const TradeLog: React.FC<TradeLogProps> = ({ data }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(data.length / ROWS_PER_PAGE);
  const startIndex = (currentPage - 1) * ROWS_PER_PAGE;
  const paginatedData = data.slice(startIndex, startIndex + ROWS_PER_PAGE);

  const goToPage = (page: number) => {
      setCurrentPage(Math.max(1, Math.min(totalPages, page)));
  }

  if (data.length === 0) return null;

  return (
    <div className="bg-gray-900/50 p-4 rounded-lg">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <TableIcon className="h-6 w-6 text-cyan-400" />
        Trade Log
      </h3>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-700">
          <thead className="bg-gray-800">
            <tr>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Trade #</th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">Timestamp</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">Entry Price</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">Exit Price</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">Net PnL</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-300 uppercase tracking-wider">Reward</th>
            </tr>
          </thead>
          <tbody className="bg-gray-900 divide-y divide-gray-700">
            {paginatedData.map((trade, index) => (
              <tr key={startIndex + index} className="hover:bg-gray-800/50">
                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400">{startIndex + index + 1}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400">{new Date(trade.timestamp).toLocaleString()}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-300">${trade.entry.toFixed(4)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-300">${trade.exit.toFixed(4)}</td>
                <td className={`px-4 py-3 whitespace-nowrap text-sm text-right font-medium ${trade.net >= 0 ? 'text-green-400' : 'text-red-400'}`}>${trade.net.toFixed(4)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-sm text-right text-gray-300">{trade.reward.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <nav className="flex items-center justify-between border-t border-gray-700 px-4 py-3 mt-4" aria-label="Pagination">
            <div className="text-sm text-gray-400">
                Showing <span className="font-medium">{startIndex + 1}</span> to <span className="font-medium">{Math.min(startIndex + ROWS_PER_PAGE, data.length)}</span> of <span className="font-medium">{data.length}</span> results
            </div>
            <div className="flex-1 flex justify-end">
                <button onClick={() => goToPage(currentPage - 1)} disabled={currentPage === 1} className="relative inline-flex items-center px-4 py-2 border border-gray-600 text-sm font-medium rounded-md text-gray-300 bg-gray-800 hover:bg-gray-700 disabled:opacity-50">
                Previous
                </button>
                <button onClick={() => goToPage(currentPage + 1)} disabled={currentPage === totalPages} className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-600 text-sm font-medium rounded-md text-gray-300 bg-gray-800 hover:bg-gray-700 disabled:opacity-50">
                Next
                </button>
            </div>
        </nav>
      )}
    </div>
  );
};

export default TradeLog;
