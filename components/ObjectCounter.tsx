
import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, RotateCcw, ScanLine, Square } from 'lucide-react';
import FileDrop from './FileDrop';
import QueueList from './QueueList';
import CameraButton from './CameraButton';
import { countObjects } from '../services/geminiService';
import { useFileQueue, QueueItem } from '../utils/useFileQueue';
import { downloadMarkedImage, parsePoints, Point, prepareImage } from '../utils/counting';
import { downloadExcel } from '../utils/documentBlocks';
import { UILang, TRANSLATIONS } from '../types';

const ACCEPT = 'image/png,image/jpeg,image/webp';

const ObjectCounter: React.FC<{ lang: UILang }> = ({ lang }) => {
  const t = TRANSLATIONS[lang];
  const [target, setTarget] = useState('');
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [previewUrl, setPreviewUrl] = useState('');
  // Dots corrected by hand, per file; files without an entry show the AI answer
  const [edited, setEdited] = useState<Record<number, Point[]>>({});

  const queue = useFileQueue(async (file, options) =>
    countObjects(await prepareImage(file), target.trim() || t.labels.countDefault, options));

  const selected =
    queue.items.find(i => i.id === selectedId) ??
    queue.items.find(i => i.status === 'uploading' || i.status === 'processing') ??
    queue.items[queue.items.length - 1];
  const scanning = !!selected && ['uploading', 'processing', 'retrying'].includes(selected.status);
  const pointsOf = (item: QueueItem) => edited[item.id] ?? parsePoints(item.text);
  const points = selected ? pointsOf(selected) : [];
  const done = queue.items.filter(i => i.status === 'done');
  const file = selected?.file;

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const forget = (id: number) => setEdited(({ [id]: _removed, ...rest }) => rest);

  const addAndCount = (files: File[]) => {
    setSelectedId(undefined);
    queue.add(files);
    queue.run();
  };

  const addPoint = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!selected || scanning) return;
    const box = event.currentTarget.getBoundingClientRect();
    const point = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height };
    setEdited(all => ({ ...all, [selected.id]: [...pointsOf(selected), point] }));
  };

  const removePoint = (index: number) =>
    setEdited(all => ({ ...all, [selected!.id]: points.filter((_, i) => i !== index) }));

  const exportExcel = () =>
    downloadExcel('dem-hang', [{
      name: t.labels.modeCount,
      blocks: [{ type: 'table', rows: [['File', t.labels.countTotal], ...done.map(i => [i.file.name, String(pointsOf(i).length)])] }],
    }]);

  const button = 'w-full h-12 rounded-xl text-sm font-black flex items-center justify-center gap-2';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-8 relative min-h-[24rem] rounded-3xl bg-slate-950 overflow-hidden border border-emerald-500/30 shadow-2xl shadow-emerald-900/30 flex items-center justify-center p-4">
        <div className="absolute inset-0 scan-grid" />
        {previewUrl ? (
          <div className="relative w-fit cursor-crosshair select-none" onClick={addPoint}>
            <img src={previewUrl} alt={file?.name} className="block max-w-full max-h-[75vh] rounded-lg" draggable={false} />
            {points.map((p, i) => (
              <button
                key={`${i}-${p.x}-${p.y}`}
                onClick={e => { e.stopPropagation(); removePoint(i); }}
                style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
                aria-label={`${t.labels.removeBtn} ${i + 1}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center group"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-green-500 ring-1 ring-white group-hover:bg-red-600" />
                <span className="absolute left-4 -top-1 text-[11px] font-black text-red-600 [text-shadow:0_0_3px_#fff,0_0_3px_#fff]">{i + 1}</span>
              </button>
            ))}
          </div>
        ) : (
          <FileDrop accept={ACCEPT} onFiles={addAndCount} className="absolute inset-0">
            <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-10">
              <ScanLine size={64} className="text-emerald-400" />
              <span className="text-emerald-100 font-black uppercase tracking-widest text-sm">{t.labels.countDrop}</span>
            </div>
          </FileDrop>
        )}
        {scanning && <div className="scan-beam" />}
        {selected && (
          <div className="absolute top-3 left-3 px-4 py-1.5 rounded-xl bg-slate-900/90 border border-emerald-500/40 text-emerald-300 font-mono font-black pointer-events-none">
            {scanning ? t.labels[`stage_${selected.status}`] : `${t.labels.countTotal}: ${points.length}`}
          </div>
        )}
      </div>

      <div className="lg:col-span-4 space-y-3">
        <CameraButton label={t.labels.takePhoto} onFiles={addAndCount} />

        <div className="card-premium rounded-2xl p-4 space-y-2">
          <label htmlFor="count-target" className="block text-xs font-black uppercase tracking-widest text-gray-500">{t.labels.countWhat}</label>
          <input
            id="count-target"
            value={target}
            onChange={e => setTarget(e.target.value)}
            placeholder={t.labels.countDefault}
            className="w-full h-11 px-3 rounded-xl border bg-white dark:bg-gray-800 text-sm dark:text-white"
          />
          <p className="text-xs text-gray-500">{t.labels.countHint}</p>
        </div>

        {queue.items.length > 0 && (
          <>
            <FileDrop accept={ACCEPT} onFiles={addAndCount} className="card-premium rounded-2xl py-3 text-center text-xs font-black uppercase tracking-widest">
              + {t.labels.multiHint}
            </FileDrop>
            <QueueList
              items={queue.items}
              labels={t.labels}
              selectedId={selected?.id}
              onSelect={setSelectedId}
              onDownload={item => downloadMarkedImage(item.file, pointsOf(item))}
              onRetry={id => { forget(id); setSelectedId(id); queue.retry(id); }}
              onRemove={id => { forget(id); queue.remove(id); }}
            />
          </>
        )}

        {queue.isRunning ? (
          <button onClick={queue.cancel} className={`${button} bg-red-700 hover:bg-red-800 text-white`}>
            <Square size={16} /> {t.labels.cancelBtn}
          </button>
        ) : queue.items.some(i => i.status === 'waiting') && (
          <button onClick={() => { setSelectedId(undefined); queue.run(); }} className={`${button} bg-primary-900 hover:bg-primary-800 text-white`}>
            <ScanLine size={18} /> {t.labels.startBtn.toUpperCase()}
          </button>
        )}
        {selected?.status === 'done' && (
          <button onClick={() => downloadMarkedImage(selected.file, points)} className={`${button} bg-primary-900 hover:bg-primary-800 text-white`}>
            <Download size={18} /> {t.labels.countSaveImage}
          </button>
        )}
        {selected && edited[selected.id] && (
          <button onClick={() => forget(selected.id)} className={`${button} card-premium`}>
            <RotateCcw size={16} /> {t.labels.countReset}
          </button>
        )}
        {done.length > 0 && (
          <button onClick={exportExcel} className={`${button} card-premium`}>
            <FileSpreadsheet size={18} /> {t.labels.countExcel}
          </button>
        )}
      </div>
    </div>
  );
};

export default ObjectCounter;
