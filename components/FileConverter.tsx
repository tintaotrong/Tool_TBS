
import React, { useState } from 'react';
import { Upload, FileText, FileSpreadsheet, Presentation, Check, Download, FileType, Square } from 'lucide-react';
import FileDrop from './FileDrop';
import QueueList from './QueueList';
import { analyzeDocument } from '../services/geminiService';
import { useFileQueue, QueueItem } from '../utils/useFileQueue';
import { baseName, downloadFile, wrapOfficeHtml } from '../utils/download';
import { UILang, TRANSLATIONS } from '../types';

type TargetFormat = 'word' | 'excel' | 'ppt';
interface Props { lang: UILang }

const FileConverter: React.FC<Props> = ({ lang }) => {
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('word');
  const queue = useFileQueue((file, options) => analyzeDocument(file, targetFormat, options), targetFormat);

  const t = TRANSLATIONS[lang];
  const done = queue.items.filter(i => i.status === 'done');
  const hasWaiting = queue.items.some(i => i.status === 'waiting');

  const handleDownload = (item: QueueItem) => {
    const name = baseName(item.file.name);
    if (item.tag === 'excel') downloadFile(`${name}.xls`, wrapOfficeHtml(item.text), 'application/vnd.ms-excel');
    else if (item.tag === 'word') downloadFile(`${name}.doc`, wrapOfficeHtml(item.text), 'application/msword');
    else downloadFile(`${name}.txt`, item.text, 'text/plain');
  };

  // Browsers drop downloads fired in the same instant, so space them out
  const downloadAll = () => done.forEach((item, index) => setTimeout(() => handleDownload(item), index * 400));

  return (
    <div className="max-w-screen-xl mx-auto space-y-12 animate-fade-in px-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        <div className="card-premium p-10 rounded-[2.5rem] flex flex-col">
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-10 flex items-center gap-4 uppercase tracking-tighter">
            <div className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm border border-primary-100 dark:border-primary-800">
              <Upload size={24} />
            </div>
            {t.labels.convStep1}
          </h3>
          <FileDrop
            accept="image/*,application/pdf,.pdf"
            onFiles={queue.add}
            className="border-2 border-dashed rounded-[2rem] border-gray-200 dark:border-gray-700 hover:border-primary-200 hover:bg-primary-50/10 transition-all"
          >
            <div className="p-10 text-center flex flex-col items-center justify-center min-h-[220px] space-y-4">
              <Upload size={32} className="text-gray-400 dark:text-gray-600" />
              <p className="text-sm text-gray-500 font-bold uppercase tracking-widest">{t.labels.multiHint}</p>
            </div>
          </FileDrop>
          <div className="mt-6">
            <QueueList items={queue.items} labels={t.labels} onDownload={handleDownload} onRetry={queue.retry} onRemove={queue.remove} />
          </div>
        </div>

        <div className="card-premium p-10 rounded-[2.5rem] flex flex-col">
          <h3 className="text-lg font-black text-gray-900 dark:text-white mb-10 flex items-center gap-4 uppercase tracking-tighter">
            <div className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm border border-primary-100 dark:border-primary-800">
              <FileType size={24} />
            </div>
            {t.labels.convStep2}
          </h3>
          <div className="space-y-5 flex-grow">
            {[
              { id: 'word', icon: <FileText />, label: 'Microsoft Word', desc: 'Preserve tables & layout' },
              { id: 'excel', icon: <FileSpreadsheet />, label: 'Microsoft Excel', desc: 'Extract data grid' },
              { id: 'ppt', icon: <Presentation />, label: 'PowerPoint Outline', desc: 'Generate slide deck ideas' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setTargetFormat(f.id as TargetFormat)}
                className={`w-full p-6 rounded-3xl border-2 flex items-center gap-6 transition-all duration-300 ${
                  targetFormat === f.id ? 'border-primary-900 bg-primary-50 dark:bg-primary-900/20 shadow-md scale-105' : 'border-gray-50 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                }`}
              >
                <div className="p-4 rounded-2xl bg-white dark:bg-gray-900 shadow-sm border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400">{f.icon}</div>
                <div className="text-left">
                  <div className="font-black text-gray-800 dark:text-gray-200 text-lg">{f.label}</div>
                  <div className="text-[11px] text-gray-400 dark:text-gray-500 font-bold uppercase tracking-widest">{f.desc}</div>
                </div>
                {targetFormat === f.id && <Check size={24} className="ml-auto text-primary-900 dark:text-primary-400" />}
              </button>
            ))}
          </div>

          {queue.isRunning ? (
            <button onClick={queue.cancel} className="mt-10 h-16 w-full rounded-2xl font-black text-base bg-red-700 hover:bg-red-800 text-white flex items-center justify-center gap-3">
              <Square size={20} />
              <span>{t.labels.cancelBtn.toUpperCase()} ({done.length}/{queue.items.length})</span>
            </button>
          ) : (
            <button
              onClick={queue.run}
              disabled={!hasWaiting}
              className={`mt-10 h-16 w-full rounded-2xl font-black text-base shadow-xl transition-all flex items-center justify-center gap-3 ${
                !hasWaiting ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600' : 'bg-primary-900 text-white hover:bg-primary-800 shadow-primary-900/10'
              }`}
            >
              <span>{t.labels.startBtn.toUpperCase()}</span>
            </button>
          )}
          {done.length > 1 && (
            <button onClick={downloadAll} className="mt-4 h-12 w-full rounded-2xl card-premium font-black text-xs uppercase flex items-center justify-center gap-2">
              <Download size={16} /> {t.labels.downloadAll}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FileConverter;
