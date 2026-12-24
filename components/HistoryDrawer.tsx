import React, { useState, useEffect } from 'react';
import { History, X, Trash2, Copy, Check, Download, Mic, MonitorPlay, FileInput } from 'lucide-react';
import { getHistory, removeHistoryItem, clearHistory, downloadTextFile, HistoryItem } from '../utils/historyUtils';
import { UILang } from '../types';

interface Props {
  open: boolean;
  onClose: () => void;
  lang: UILang;
}

const COPY: Record<UILang, Record<string, string>> = {
  vi: {
    title: 'Lịch sử làm việc',
    subtitle: 'Lưu cục bộ trên trình duyệt (tối đa 15 mục gần nhất)',
    empty: 'Chưa có dữ liệu nào được lưu. Kết quả chuyển âm thanh, biên bản họp và chuyển đổi file sẽ xuất hiện tại đây.',
    clearAll: 'Xóa tất cả',
    copied: 'Đã chép',
    copy: 'Sao chép',
    download: 'Tải về',
  },
  en: {
    title: 'Work History',
    subtitle: 'Stored locally in your browser (latest 15 items)',
    empty: 'No saved items yet. Transcriptions, meeting minutes, and document conversions will appear here.',
    clearAll: 'Clear all',
    copied: 'Copied',
    copy: 'Copy',
    download: 'Download',
  },
  id: {
    title: 'Riwayat Kerja',
    subtitle: 'Tersimpan lokal di browser (15 item terbaru)',
    empty: 'Belum ada item tersimpan. Transkripsi, risalah rapat, dan hasil konversi akan muncul di sini.',
    clearAll: 'Hapus semua',
    copied: 'Disalin',
    copy: 'Salin',
    download: 'Unduh',
  },
};

const HistoryDrawer: React.FC<Props> = ({ open, onClose, lang }) => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = COPY[lang];

  useEffect(() => {
    const sync = () => setItems(getHistory());
    sync();
    window.addEventListener('vptx-history-updated', sync);
    return () => window.removeEventListener('vptx-history-updated', sync);
  }, []);

  if (!open) return null;

  const getIcon = (type: HistoryItem['type']) => {
    if (type === 'stt') return <Mic size={14} />;
    if (type === 'screen') return <MonitorPlay size={14} />;
    return <FileInput size={14} />;
  };

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div className="fixed inset-0 bg-black/30 backdrop-blur-xs" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white dark:bg-gray-900 h-full shadow-2xl border-l border-gray-200 dark:border-gray-800 flex flex-col animate-fade-in">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
              <History size={18} className="text-primary-900 dark:text-primary-400" />
              {copy.title}
            </h3>
            <p className="text-[11px] text-gray-400 mt-0.5">{copy.subtitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-grow overflow-y-auto p-5 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-20 px-6 text-sm text-gray-400 leading-relaxed">{copy.empty}</div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl border border-gray-100 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="p-1.5 rounded-lg bg-primary-50 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300 shrink-0">
                      {getIcon(item.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-gray-800 dark:text-gray-100 truncate">{item.title}</p>
                      <p className="text-[10px] text-gray-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeHistoryItem(item.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg transition-colors"
                    aria-label="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3 whitespace-pre-wrap leading-relaxed">
                  {item.content}
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(item.content);
                      setCopiedId(item.id);
                      window.setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 flex items-center gap-1"
                  >
                    {copiedId === item.id ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === item.id ? copy.copied : copy.copy}</span>
                  </button>
                  <button
                    onClick={() => {
                      const ext = item.format === 'ppt' ? 'md' : 'txt';
                      downloadTextFile(item.content, `VPTX_${item.type}_${item.id}.${ext}`);
                    }}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 flex items-center gap-1"
                  >
                    <Download size={12} />
                    <span>{copy.download}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-4 border-t border-gray-100 dark:border-gray-800">
            <button
              onClick={clearHistory}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex items-center justify-center gap-2"
            >
              <Trash2 size={14} />
              <span>{copy.clearAll}</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};

export default HistoryDrawer;
