import React from 'react';
import { Block, parseNumber } from '../utils/documentBlocks';

/** Shows recognized text with real tables. */
const DocumentView: React.FC<{ blocks: Block[] }> = ({ blocks }) => (
  <div className="flex-grow overflow-auto p-5 space-y-4 text-sm leading-relaxed text-gray-800 dark:text-gray-200 custom-scrollbar">
    {blocks.map((block, index) =>
      block.type === 'text' ? (
        <p key={index} className="whitespace-pre-wrap">{block.text}</p>
      ) : (
        <div key={index} className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className={r === 0 ? 'bg-primary-100 dark:bg-gray-700 font-bold' : 'odd:bg-white/60 dark:odd:bg-gray-800/40'}>
                  {row.map((cell, c) => (
                    <td key={c} className={`border border-gray-300 dark:border-gray-600 px-2 py-1.5 align-top ${r > 0 && parseNumber(cell) !== null ? 'text-right tabular-nums' : ''}`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ),
    )}
  </div>
);

export default DocumentView;
