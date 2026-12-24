import React from 'react';
import { AlertCircle, CheckCircle, Clock, Download, RotateCcw, X } from 'lucide-react';
import type { QueueItem } from '../utils/useFileQueue';
import { describeError } from '../utils/errors';

interface Props {
  items: QueueItem[];
  labels: Record<string, string>;
  selectedId?: number;
  onSelect?: (id: number) => void;
  onDownload?: (item: QueueItem) => void;
  onRetry: (id: number) => void;
  onRemove: (id: number) => void;
}

const QueueList: React.FC<Props> = ({ items, labels, selectedId, onSelect, onDownload, onRetry, onRemove }) => (
  <ul className="space-y-3 max-h-80 overflow-y-auto custom-scrollbar">
    {items.map(item => {
      const busy = !['waiting', 'done', 'error'].includes(item.status);
      return (
        <li
          key={item.id}
          onClick={() => onSelect?.(item.id)}
          className={`card-premium rounded-2xl px-4 py-3 flex items-center gap-3 ${onSelect ? 'cursor-pointer' : ''} ${selectedId === item.id ? 'ring-2 ring-primary-900' : ''}`}
        >
          {busy && <div className="w-5 h-5 shrink-0 border-2 border-primary-200 border-t-primary-900 rounded-full animate-spin" />}
          {item.status === 'waiting' && <Clock size={20} className="shrink-0 text-gray-400" />}
          {item.status === 'done' && <CheckCircle size={20} className="shrink-0 text-primary-900 dark:text-primary-400" />}
          {item.status === 'error' && <AlertCircle size={20} className="shrink-0 text-red-600" />}
          <div className="min-w-0 flex-grow">
            <p className="truncate text-sm font-bold text-gray-800 dark:text-gray-200">{item.file.name}</p>
            <p className={`text-xs ${item.status === 'error' ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'}`}>
              {(item.file.size / 1024 / 1024).toFixed(1)} MB · {item.status === 'error' ? describeError(item.error, labels) : labels[`stage_${item.status}`]}
            </p>
            {item.truncated && <p className="text-xs font-bold text-amber-600">{labels.truncatedNote}</p>}
          </div>
          {item.status === 'done' && onDownload && (
            <button title={labels.downloadBtn} onClick={e => { e.stopPropagation(); onDownload(item); }} className="p-2 text-primary-900 dark:text-primary-400">
              <Download size={18} />
            </button>
          )}
          {(item.status === 'done' || item.status === 'error') && (
            <button title={labels.retryBtn} onClick={e => { e.stopPropagation(); onRetry(item.id); }} className="p-2 text-gray-500">
              <RotateCcw size={18} />
            </button>
          )}
          <button title={labels.removeBtn} onClick={e => { e.stopPropagation(); onRemove(item.id); }} className="p-2 text-gray-400 hover:text-red-600">
            <X size={18} />
          </button>
        </li>
      );
    })}
  </ul>
);

export default QueueList;
