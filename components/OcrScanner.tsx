
import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FileSpreadsheet, FileText, ScanLine, Square } from 'lucide-react';
import FileDrop from './FileDrop';
import QueueList from './QueueList';
import CameraButton from './CameraButton';
import DocumentView from './DocumentView';
import { downloadExcel, parseBlocks, toHtml, toPlainText } from '../utils/documentBlocks';
import { extractText } from '../services/geminiService';
import { useFileQueue, QueueItem } from '../utils/useFileQueue';
import { baseName, downloadFile, escapeHtml, wrapOfficeHtml } from '../utils/download';
import { UILang, TRANSLATIONS } from '../types';

interface Props { lang: UILang; active: boolean }

const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf,.pdf';
const CORNERS = [
  'top-3 left-3 border-t-4 border-l-4 rounded-tl-xl',
  'top-3 right-3 border-t-4 border-r-4 rounded-tr-xl',
  'bottom-3 left-3 border-b-4 border-l-4 rounded-bl-xl',
  'bottom-3 right-3 border-b-4 border-r-4 rounded-br-xl',
];

const OcrScanner: React.FC<Props> = ({ lang, active }) => {
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<'layout' | 'text'>('layout');
  const queue = useFileQueue(extractText);

  const t = TRANSLATIONS[lang];
  const selected =
    queue.items.find(i => i.id === selectedId) ??
    queue.items.find(i => i.status === 'uploading' || i.status === 'processing') ??
    queue.items[queue.items.length - 1];
  const scanning = !!selected && ['uploading', 'processing', 'retrying'].includes(selected.status);
  const text = selected?.text ?? '';
  const blocks = useMemo(() => parseBlocks(text), [text]);
  const done = queue.items.filter(i => i.status === 'done');
  const hasWaiting = queue.items.some(i => i.status === 'waiting');
  const file = selected?.file;
  const isPdf = !!file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Scanning starts as soon as files arrive
  const addAndScan = (files: File[]) => {
    setSelectedId(undefined);
    queue.add(files);
    queue.run();
  };

  // Ctrl+V pastes a screenshot straight into the scanner
  useEffect(() => {
    if (!active) return;
    const onPaste = (event: ClipboardEvent) => {
      const files = Array.from((event.clipboardData?.files ?? []) as ArrayLike<File>)
        .filter(f => ACCEPT.split(',').includes(f.type));
      if (files.length) { event.preventDefault(); addAndScan(files); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  // Both formats on the clipboard, so pasting into Excel or Word keeps the table
  const copy = async () => {
    const plain = toPlainText(blocks);
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([plain], { type: 'text/plain' }),
        'text/html': new Blob([toHtml(blocks)], { type: 'text/html' }),
      })]);
    } catch {
      await navigator.clipboard.writeText(plain);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toWord = (name: string, list: QueueItem[]) =>
    downloadFile(
      `${name}.doc`,
      wrapOfficeHtml(list.map(i => `<h2>${escapeHtml(i.file.name)}</h2>${toHtml(parseBlocks(i.text))}`).join('')),
      'application/msword',
    );

  const toExcel = (name: string, list: QueueItem[]) =>
    downloadExcel(name, list.map(i => ({ name: baseName(i.file.name), blocks: parseBlocks(i.text) })));

  return (
    <div className="max-w-screen-xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 items-start animate-fade-in">
      <div className="space-y-4">
        <div className="relative h-[26rem] lg:h-[calc(100vh-13rem)] lg:min-h-[26rem] rounded-3xl bg-slate-950 overflow-hidden shadow-2xl shadow-emerald-900/30 border border-emerald-500/30">
          <div className="absolute inset-0 scan-grid" />

          {previewUrl ? (
            <div className="absolute inset-6 flex items-center justify-center">
              {isPdf ? (
                <object data={previewUrl} type="application/pdf" className="w-full h-full rounded-lg bg-white">
                  <div className="h-full flex flex-col items-center justify-center text-emerald-300 gap-3">
                    <FileText size={64} />
                    <span className="text-sm font-bold break-all px-6 text-center">{file?.name}</span>
                  </div>
                </object>
              ) : (
                <img src={previewUrl} alt={file?.name} className="max-w-full max-h-full object-contain rounded-lg" />
              )}
            </div>
          ) : (
            <FileDrop accept={ACCEPT} onFiles={addAndScan} className="absolute inset-0">
              <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-5">
                <ScanLine size={64} className="text-emerald-400" />
                <span className="text-emerald-100 font-black uppercase tracking-widest text-sm">{t.labels.ocrDrop}</span>
                <span className="text-emerald-400/70 text-xs">{t.labels.ocrPaste}</span>
              </div>
            </FileDrop>
          )}

          {scanning && <div className="scan-beam" />}
          {CORNERS.map(c => <span key={c} className={`absolute w-10 h-10 border-emerald-400 pointer-events-none ${c}`} />)}
          {selected && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full bg-slate-900/90 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono font-bold uppercase tracking-widest whitespace-nowrap pointer-events-none">
              {t.labels[`stage_${selected.status}`]}
            </div>
          )}
        </div>

        <CameraButton label={t.labels.takePhoto} onFiles={addAndScan} />

        {queue.items.length > 0 && (
          <>
            <FileDrop accept={ACCEPT} onFiles={addAndScan} className="card-premium rounded-2xl py-3 text-center text-xs font-black uppercase tracking-widest">
              + {t.labels.multiHint}
            </FileDrop>
            <QueueList
              items={queue.items}
              labels={t.labels}
              selectedId={selected?.id}
              onSelect={setSelectedId}
              onDownload={item => toExcel(baseName(item.file.name), [item])}
              onRetry={id => { setSelectedId(id); queue.retry(id); }}
              onRemove={queue.remove}
            />
          </>
        )}

        {queue.isRunning ? (
          <button onClick={queue.cancel} className="w-full h-14 rounded-2xl font-black bg-red-700 hover:bg-red-800 text-white flex items-center justify-center gap-3">
            <Square size={18} /> {t.labels.cancelBtn.toUpperCase()} ({done.length}/{queue.items.length})
          </button>
        ) : hasWaiting && (
          <button onClick={queue.run} className="w-full h-14 rounded-2xl font-black bg-primary-900 hover:bg-primary-800 text-white flex items-center justify-center gap-3">
            <ScanLine size={20} /> {t.labels.startBtn.toUpperCase()}
          </button>
        )}
      </div>

      <div className="card-premium rounded-3xl overflow-hidden flex flex-col h-[26rem] lg:h-[calc(100vh-13rem)] lg:min-h-[26rem]">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap justify-between items-center gap-3">
          <h3 className="font-black uppercase tracking-widest text-xs text-gray-900 dark:text-white">{t.labels.ocrResult}</h3>
          {text && selected && (
            <div className="flex flex-wrap gap-2 text-xs font-black text-primary-900 dark:text-primary-400">
              <button onClick={copy} className="px-3 py-2 rounded-xl border border-primary-200 dark:border-primary-800 flex items-center gap-2">
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'COPIED' : t.labels.copyBtn.toUpperCase()}
              </button>
              <button onClick={() => toExcel(baseName(selected.file.name), [selected])} className="px-3 py-2 rounded-xl border border-primary-200 dark:border-primary-800 flex items-center gap-2 bg-primary-900 text-white dark:text-white">
                <FileSpreadsheet size={14} /> EXCEL
              </button>
              <button onClick={() => toWord(baseName(selected.file.name), [selected])} className="px-3 py-2 rounded-xl border border-primary-200 dark:border-primary-800 flex items-center gap-2">
                <Download size={14} /> WORD
              </button>
            </div>
          )}
        </div>
        <div className="px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold border-b border-gray-100 dark:border-gray-800">
          <div className="flex p-1 rounded-xl bg-gray-100 dark:bg-gray-800">
            {(['layout', 'text'] as const).map(mode => (
              <button key={mode} onClick={() => setView(mode)} className={`px-3 py-1.5 rounded-lg ${view === mode ? 'bg-white dark:bg-gray-700 shadow-sm text-primary-900 dark:text-white' : 'text-gray-500'}`}>
                {mode === 'layout' ? t.labels.viewTable : t.labels.viewText}
              </button>
            ))}
          </div>
          {done.length > 1 && (
            <div className="flex gap-3 text-primary-900 dark:text-primary-400">
              <span className="text-gray-500">{t.labels.downloadAll}:</span>
              <button onClick={() => toExcel('ocr-tat-ca', done)} className="underline">Excel</button>
              <button onClick={() => toWord('ocr-tat-ca', done)} className="underline">Word</button>
            </div>
          )}
        </div>
        {view === 'layout' && text ? (
          <DocumentView blocks={blocks} />
        ) : (
          <textarea
            readOnly
            value={text ? toPlainText(blocks) : ''}
            placeholder={t.labels.ocrPlaceholder}
            className="flex-grow w-full p-5 border-0 focus:ring-0 resize-none bg-transparent font-mono text-sm leading-relaxed text-gray-800 dark:text-gray-200 custom-scrollbar"
          />
        )}
      </div>
    </div>
  );
};

export default OcrScanner;
