import React, { useState, useMemo } from 'react';
import {
  Upload,
  FileText,
  FileSpreadsheet,
  Presentation,
  Check,
  Download,
  AlertCircle,
  FileType,
  CheckCircle,
  Eye,
  Copy,
  AlertTriangle,
  X,
  RefreshCw,
  Layers,
  Trash2,
} from 'lucide-react';
import { analyzeDocument } from '../services/geminiService';
import { blobToBase64 } from '../utils/audioUtils';
import {
  addHistoryItem,
  downloadBlobSafely,
  downloadTextFile,
  formatFileSize,
  htmlTableToCsv,
} from '../utils/historyUtils';
import { UILang, TRANSLATIONS } from '../types';

type TargetFormat = 'word' | 'excel' | 'ppt';
type BatchStatus = 'pending' | 'processing' | 'done' | 'error';

interface BatchItem {
  id: string;
  file: File;
  status: BatchStatus;
  result: string;
  error?: string;
}

interface Props {
  lang: UILang;
}

const MAX_DOC_BYTES = 20 * 1024 * 1024;
const CONCURRENCY = 2;

const COPY: Record<UILang, Record<string, string>> = {
  vi: {
    wordDesc: 'Giữ bố cục tiêu đề & bảng biểu',
    excelDesc: 'Trích xuất bảng dữ liệu (.xls / .csv)',
    pptDesc: 'Dàn ý slide Markdown (.md)',
    uploadMultiHint: 'Hỗ trợ chọn hoặc kéo thả nhiều file PDF / ảnh cùng lúc',
    selectedCount: 'Đã chọn',
    filesUnit: 'file',
    clearAll: 'Xóa danh sách',
    statusPending: 'Chờ xử lý',
    statusProcessing: 'Đang chuyển...',
    statusDone: 'Hoàn tất',
    statusError: 'Lỗi',
    convertAll: 'Bắt đầu chuyển đổi',
    convertingProgress: 'Đang xử lý',
    retryFailed: 'Thử lại file lỗi',
    retryOne: 'Thử lại',
    previewTitle: 'Xem trước kết quả',
    copyBtn: 'Sao chép',
    copied: 'Đã chép',
    downloadCsv: 'Tải .CSV (UTF-8)',
    downloadMd: 'Tải .MD',
    downloadMerged: 'Gộp tất cả 1 file',
    downloadEach: 'Tải từng file',
    largeWarn: 'File >20 MB',
    doneDesc: 'Chọn từng file để xem trước, tải riêng hoặc gộp chung thành một tài liệu.',
    errFail: 'Chuyển đổi thất bại.',
  },
  en: {
    wordDesc: 'Preserve layout & tables',
    excelDesc: 'Extract data tables (.xls / .csv)',
    pptDesc: 'Slide outline in Markdown (.md)',
    uploadMultiHint: 'Select or drag multiple PDF / image files at once',
    selectedCount: 'Selected',
    filesUnit: 'files',
    clearAll: 'Clear all',
    statusPending: 'Pending',
    statusProcessing: 'Converting...',
    statusDone: 'Done',
    statusError: 'Error',
    convertAll: 'Convert All',
    convertingProgress: 'Processing',
    retryFailed: 'Retry failed',
    retryOne: 'Retry',
    previewTitle: 'Result Preview',
    copyBtn: 'Copy',
    copied: 'Copied',
    downloadCsv: 'Download .CSV (UTF-8)',
    downloadMd: 'Download .MD',
    downloadMerged: 'Merge into 1 file',
    downloadEach: 'Download each',
    largeWarn: '>20 MB',
    doneDesc: 'Select any file to preview, download separately, or merge all results into one file.',
    errFail: 'Conversion failed.',
  },
  id: {
    wordDesc: 'Pertahankan tata letak & tabel',
    excelDesc: 'Ekstrak tabel data (.xls / .csv)',
    pptDesc: 'Kerangka slide Markdown (.md)',
    uploadMultiHint: 'Pilih atau seret beberapa file PDF / gambar sekaligus',
    selectedCount: 'Dipilih',
    filesUnit: 'file',
    clearAll: 'Hapus semua',
    statusPending: 'Menunggu',
    statusProcessing: 'Memproses...',
    statusDone: 'Selesai',
    statusError: 'Gagal',
    convertAll: 'Konversi Semua',
    convertingProgress: 'Memproses',
    retryFailed: 'Ulangi yang gagal',
    retryOne: 'Ulangi',
    previewTitle: 'Pratinjau Hasil',
    copyBtn: 'Salin',
    copied: 'Disalin',
    downloadCsv: 'Unduh .CSV (UTF-8)',
    downloadMd: 'Unduh .MD',
    downloadMerged: 'Gabung jadi 1 file',
    downloadEach: 'Unduh satu-satu',
    largeWarn: '>20 MB',
    doneDesc: 'Pilih file untuk pratinjau, unduh terpisah, atau gabungkan semuanya menjadi satu file.',
    errFail: 'Konversi gagal.',
  },
};

const stripExtension = (filename: string) => filename.replace(/\.[^/.]+$/, '');

const escapeHtml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const buildPreviewDocument = (htmlBody: string) => `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; padding: 20px; line-height: 1.55; margin: 0; font-size: 14px; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
  th { background: #f1f5f9; font-weight: 700; }
  h1, h2, h3 { color: #0f172a; }
</style>
</head>
<body>${htmlBody}</body>
</html>`;

const isSupportedFile = (file: File) =>
  file.type.startsWith('image/') ||
  file.type === 'application/pdf' ||
  /\.pdf$/i.test(file.name);

const FileConverter: React.FC<Props> = ({ lang }) => {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [targetFormat, setTargetFormat] = useState<TargetFormat>('word');
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeResultId, setActiveResultId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const t = TRANSLATIONS[lang];
  const copy = COPY[lang];

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).filter(isSupportedFile);
    if (incoming.length === 0) return;

    setItems((prev) => {
      const existingKeys = new Set(prev.map((p) => `${p.file.name}_${p.file.size}_${p.file.lastModified}`));
      const next: BatchItem[] = [...prev];
      for (const file of incoming) {
        const key = `${file.name}_${file.size}_${file.lastModified}`;
        if (!existingKeys.has(key)) {
          existingKeys.add(key);
          next.push({
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            file,
            status: 'pending',
            result: '',
          });
        }
      }
      return next;
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (activeResultId === id) setActiveResultId(null);
  };

  const clearAll = () => {
    setItems([]);
    setActiveResultId(null);
  };

  const processBatch = async (targets: BatchItem[]) => {
    if (targets.length === 0) return;
    setIsLoading(true);

    let cursor = 0;
    const worker = async () => {
      while (cursor < targets.length) {
        const current = targets[cursor++];
        setItems((prev) =>
          prev.map((item) =>
            item.id === current.id ? { ...item, status: 'processing', error: undefined } : item
          )
        );

        try {
          const base64 = await blobToBase64(current.file);
          const mimeType = current.file.type || (/\.pdf$/i.test(current.file.name) ? 'application/pdf' : 'image/png');
          const convertedText = await analyzeDocument(base64, mimeType, targetFormat, lang);

          setItems((prev) =>
            prev.map((item) =>
              item.id === current.id ? { ...item, status: 'done', result: convertedText, error: undefined } : item
            )
          );
          setActiveResultId((prevId) => prevId || current.id);
          addHistoryItem({
            type: 'converter',
            title: `${current.file.name} → ${targetFormat.toUpperCase()}`,
            content: convertedText,
            format: targetFormat,
          });
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : copy.errFail;
          setItems((prev) =>
            prev.map((item) =>
              item.id === current.id ? { ...item, status: 'error', error: message } : item
            )
          );
        }
      }
    };

    const workerCount = Math.min(CONCURRENCY, targets.length);
    await Promise.all(Array.from({ length: workerCount }, () => worker()));
    setIsLoading(false);
  };

  const handleConvertAll = async () => {
    const toProcess = items.filter((item) => item.status === 'pending' || item.status === 'error');
    const targets = toProcess.length > 0 ? toProcess : items;
    await processBatch(targets);
  };

  const handleRetryFailed = async () => {
    const failed = items.filter((item) => item.status === 'error');
    await processBatch(failed);
  };

  const doneItems = useMemo(() => items.filter((i) => i.status === 'done' && i.result), [items]);
  const failedCount = useMemo(() => items.filter((i) => i.status === 'error').length, [items]);
  const completedCount = useMemo(
    () => items.filter((i) => i.status === 'done' || i.status === 'error').length,
    [items]
  );

  const activeItem = useMemo(() => {
    return doneItems.find((i) => i.id === activeResultId) || doneItems[0] || null;
  }, [doneItems, activeResultId]);

  const activeCsv = useMemo(() => {
    if (targetFormat !== 'excel' || !activeItem?.result) return '';
    return htmlTableToCsv(activeItem.result);
  }, [targetFormat, activeItem]);

  const downloadSingleItem = (item: BatchItem) => {
    const baseName = stripExtension(item.file.name) || `VPTX_${Date.now()}`;
    if (targetFormat === 'excel') {
      const content = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"></head><body>${item.result}</body></html>`;
      downloadBlobSafely(new Blob([content], { type: 'application/vnd.ms-excel' }), `${baseName}.xls`);
    } else if (targetFormat === 'word') {
      const content = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'></head><body>${item.result}</body></html>`;
      downloadBlobSafely(new Blob([content], { type: 'application/msword' }), `${baseName}.doc`);
    } else {
      downloadTextFile(item.result, `${baseName}.md`, 'text/markdown;charset=utf-8');
    }
  };

  const downloadSingleCsv = (item: BatchItem) => {
    const csv = htmlTableToCsv(item.result);
    if (!csv) return;
    const baseName = stripExtension(item.file.name) || `VPTX_${Date.now()}`;
    downloadBlobSafely(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }), `${baseName}.csv`);
  };

  const handleDownloadMerged = () => {
    if (doneItems.length === 0) return;
    const stamp = Date.now();
    if (targetFormat === 'ppt') {
      const merged = doneItems
        .map((item) => `# ${item.file.name}\n\n${item.result.trim()}`)
        .join('\n\n---\n\n');
      downloadTextFile(merged, `VPTX_Merged_Slides_${stamp}.md`, 'text/markdown;charset=utf-8');
      return;
    }

    const sections = doneItems
      .map(
        (item) =>
          `<section style="margin-bottom:28px;"><h2>${escapeHtml(item.file.name)}</h2>${item.result}</section>`
      )
      .join('<hr/>');

    if (targetFormat === 'excel') {
      const content = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv="Content-Type" content="text/html; charset=utf-8"></head><body>${sections}</body></html>`;
      downloadBlobSafely(new Blob([content], { type: 'application/vnd.ms-excel' }), `VPTX_Merged_${stamp}.xls`);
    } else {
      const content = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'></head><body>${sections}</body></html>`;
      downloadBlobSafely(new Blob([content], { type: 'application/msword' }), `VPTX_Merged_${stamp}.doc`);
    }
  };

  const handleDownloadAllIndividually = () => {
    doneItems.forEach((item, idx) => {
      window.setTimeout(() => downloadSingleItem(item), idx * 250);
    });
  };

  const handleFormatChange = (nextFormat: TargetFormat) => {
    if (nextFormat === targetFormat || isLoading) return;
    setTargetFormat(nextFormat);
    setItems((prev) => prev.map((item) => ({ ...item, status: 'pending', result: '', error: undefined })));
    setActiveResultId(null);
  };

  const statusBadge = (item: BatchItem) => {
    if (item.status === 'processing') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300">
          <span className="w-2.5 h-2.5 border-2 border-primary-300 border-t-primary-900 dark:border-t-primary-300 rounded-full animate-spin" />
          {copy.statusProcessing}
        </span>
      );
    }
    if (item.status === 'done') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400">
          <Check size={11} />
          {copy.statusDone}
        </span>
      );
    }
    if (item.status === 'error') {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400">
          <AlertCircle size={11} />
          {copy.statusError}
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400">
        {copy.statusPending}
      </span>
    );
  };

  return (
    <div className="max-w-screen-xl mx-auto space-y-10 animate-fade-in px-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="card-premium p-8 md:p-10 rounded-[2.5rem] flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-6">
            <h3 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-3 uppercase tracking-tight">
              <div className="w-11 h-11 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm border border-primary-100 dark:border-primary-800">
                <Upload size={22} />
              </div>
              {t.labels.convStep1}
            </h3>
            {items.length > 0 && !isLoading && (
              <button
                onClick={clearAll}
                className="text-[11px] font-bold text-gray-400 hover:text-red-600 flex items-center gap-1 transition-colors"
              >
                <Trash2 size={13} />
                <span>{copy.clearAll}</span>
              </button>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`relative border-2 border-dashed rounded-[2rem] p-6 text-center transition-all flex flex-col items-center justify-center ${
              items.length > 0 ? 'min-h-[120px]' : 'min-h-[260px]'
            } ${
              isDragging
                ? 'border-primary-900 bg-primary-50/40 dark:bg-primary-900/20 scale-[1.01]'
                : 'border-gray-200 dark:border-gray-700 hover:border-primary-300 hover:bg-primary-50/10 dark:hover:bg-primary-900/5'
            }`}
          >
            <input
              type="file"
              accept="image/*,application/pdf"
              multiple
              onChange={handleFileChange}
              disabled={isLoading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
            />
            <div className="w-12 h-12 bg-gray-50 dark:bg-gray-800 rounded-full flex items-center justify-center mb-3 border border-gray-100 dark:border-gray-700">
              <Upload size={20} className="text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-xs font-black text-gray-600 dark:text-gray-300 uppercase tracking-wider">
              {t.labels.uploadArea}
            </p>
            <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">{copy.uploadMultiHint}</p>
          </div>

          {items.length > 0 && (
            <div className="mt-5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 dark:text-gray-400 px-1">
                <span>
                  {copy.selectedCount}: {items.length} {copy.filesUnit}
                </span>
                {doneItems.length > 0 && (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {doneItems.length}/{items.length} {copy.statusDone}
                  </span>
                )}
              </div>

              <div className="max-h-[240px] overflow-y-auto space-y-2 pr-1">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border transition-all flex items-center gap-3 ${
                      activeItem?.id === item.id
                        ? 'border-primary-700 bg-primary-50/40 dark:bg-primary-900/20'
                        : 'border-gray-100 dark:border-gray-800 bg-white/70 dark:bg-gray-900/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => item.status === 'done' && setActiveResultId(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-grow text-left"
                    >
                      <FileType size={20} className="text-primary-900 dark:text-primary-400 shrink-0" />
                      <div className="min-w-0 flex-grow">
                        <p className="text-xs font-bold text-gray-800 dark:text-gray-100 truncate">
                          {item.file.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-400 font-semibold">
                            {formatFileSize(item.file.size)}
                          </span>
                          {item.file.size > MAX_DOC_BYTES && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              <AlertTriangle size={10} /> {copy.largeWarn}
                            </span>
                          )}
                          {statusBadge(item)}
                        </div>
                        {item.error && (
                          <p className="text-[10px] text-red-600 dark:text-red-400 mt-1 line-clamp-2">{item.error}</p>
                        )}
                      </div>
                    </button>

                    {item.status === 'error' && !isLoading && (
                      <button
                        onClick={() => processBatch([item])}
                        className="p-1.5 rounded-lg text-primary-900 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/30 shrink-0"
                        title={copy.retryOne}
                      >
                        <RefreshCw size={14} />
                      </button>
                    )}

                    {!isLoading && (
                      <button
                        onClick={() => removeItem(item.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 shrink-0"
                        aria-label="Remove"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="card-premium p-8 md:p-10 rounded-[2.5rem] flex flex-col">
          <h3 className="text-base font-black text-gray-900 dark:text-white mb-8 flex items-center gap-4 uppercase tracking-tight">
            <div className="w-11 h-11 rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center text-primary-900 dark:text-primary-400 shadow-sm border border-primary-100 dark:border-primary-800">
              <FileType size={22} />
            </div>
            {t.labels.convStep2}
          </h3>

          <div className="space-y-4 flex-grow">
            {[
              { id: 'word' as TargetFormat, icon: <FileText />, label: 'Microsoft Word', desc: copy.wordDesc },
              { id: 'excel' as TargetFormat, icon: <FileSpreadsheet />, label: 'Microsoft Excel / CSV', desc: copy.excelDesc },
              { id: 'ppt' as TargetFormat, icon: <Presentation />, label: 'PowerPoint Outline', desc: copy.pptDesc },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => handleFormatChange(f.id)}
                disabled={isLoading}
                className={`w-full p-5 rounded-3xl border-2 flex items-center gap-5 transition-all duration-300 disabled:opacity-60 ${
                  targetFormat === f.id
                    ? 'border-primary-900 bg-primary-50 dark:bg-primary-900/20 shadow-md'
                    : 'border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                }`}
              >
                <div className="p-3.5 rounded-2xl bg-white dark:bg-gray-900 shadow-sm border border-gray-100 dark:border-gray-700 text-primary-900 dark:text-primary-400">
                  {f.icon}
                </div>
                <div className="text-left">
                  <div className="font-black text-gray-800 dark:text-gray-200 text-base">{f.label}</div>
                  <div className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold">{f.desc}</div>
                </div>
                {targetFormat === f.id && <Check size={22} className="ml-auto text-primary-900 dark:text-primary-400" />}
              </button>
            ))}
          </div>

          <div className="mt-8 space-y-3">
            {isLoading && items.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-bold text-primary-900 dark:text-primary-300">
                  <span>{copy.convertingProgress}...</span>
                  <span>
                    {completedCount} / {items.length}
                  </span>
                </div>
                <div className="w-full h-2 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-900 transition-all duration-300"
                    style={{ width: `${Math.round((completedCount / items.length) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleConvertAll}
              disabled={items.length === 0 || isLoading}
              className={`h-15 w-full rounded-2xl font-black text-sm shadow-xl transition-all flex items-center justify-center gap-3 ${
                items.length === 0 || isLoading
                  ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                  : 'bg-primary-900 text-white hover:bg-primary-800 shadow-primary-900/10'
              }`}
            >
              {isLoading && <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>}
              <span>
                {items.length > 1
                  ? `${copy.convertAll.toUpperCase()} (${items.length})`
                  : t.labels.startBtn.toUpperCase()}
              </span>
            </button>

            {failedCount > 0 && !isLoading && (
              <button
                onClick={handleRetryFailed}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/40 hover:bg-red-100 flex items-center justify-center gap-2 transition-colors"
              >
                <RefreshCw size={14} />
                <span>
                  {copy.retryFailed} ({failedCount})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {doneItems.length > 0 && activeItem && (
        <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl border border-primary-100 dark:border-primary-800 overflow-hidden animate-slide-up">
          <div className="px-6 md:px-8 py-5 bg-gray-50/70 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle size={22} className="text-primary-900 dark:text-primary-400 shrink-0" />
              <div>
                <h3 className="text-sm font-black text-gray-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <span>
                    {t.labels.complete} ({doneItems.length})
                  </span>
                  <span className="text-gray-400 font-bold text-[11px] flex items-center gap-1">
                    <Eye size={13} /> {copy.previewTitle}
                  </span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">{copy.doneDesc}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {doneItems.length > 1 && (
                <>
                  <button
                    onClick={handleDownloadMerged}
                    className="px-4 py-2.5 rounded-xl text-xs font-black bg-primary-900 text-white hover:bg-primary-800 flex items-center gap-1.5 shadow-md"
                  >
                    <Layers size={14} />
                    <span>{copy.downloadMerged}</span>
                  </button>
                  <button
                    onClick={handleDownloadAllIndividually}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-gray-800 text-primary-900 dark:text-primary-300 border border-primary-200 dark:border-primary-800 hover:bg-primary-50 flex items-center gap-1.5"
                  >
                    <Download size={14} />
                    <span>{copy.downloadEach}</span>
                  </button>
                </>
              )}
              <button
                onClick={() => {
                  navigator.clipboard.writeText(activeItem.result);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 flex items-center gap-1.5"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? copy.copied : copy.copyBtn}</span>
              </button>
              {targetFormat === 'excel' && activeCsv && (
                <button
                  onClick={() => downloadSingleCsv(activeItem)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-800 flex items-center gap-1.5 shadow-sm"
                >
                  <Download size={14} />
                  <span>{copy.downloadCsv}</span>
                </button>
              )}
              <button
                onClick={() => downloadSingleItem(activeItem)}
                className="px-4 py-2.5 bg-gray-900 dark:bg-gray-700 text-white rounded-xl text-xs font-black hover:bg-black flex items-center gap-1.5 shadow-sm"
              >
                <Download size={14} />
                <span>{targetFormat === 'ppt' ? copy.downloadMd : t.labels.downloadBtn.toUpperCase()}</span>
              </button>
            </div>
          </div>

          {doneItems.length > 1 && (
            <div className="px-6 md:px-8 pt-4 pb-2 border-b border-gray-100 dark:border-gray-800 flex gap-2 overflow-x-auto">
              {doneItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setActiveResultId(item.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                    activeItem.id === item.id
                      ? 'bg-primary-900 text-white border-primary-900'
                      : 'bg-gray-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-primary-300'
                  }`}
                >
                  {item.file.name}
                </button>
              ))}
            </div>
          )}

          <div className="p-6 md:p-8">
            {targetFormat === 'ppt' ? (
              <pre className="whitespace-pre-wrap font-sans text-sm md:text-base text-gray-800 dark:text-gray-200 leading-relaxed max-h-[460px] overflow-y-auto">
                {activeItem.result}
              </pre>
            ) : (
              <iframe
                title={copy.previewTitle}
                sandbox=""
                srcDoc={buildPreviewDocument(activeItem.result)}
                className="w-full h-[420px] rounded-2xl border border-gray-200 dark:border-gray-700 bg-white"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FileConverter;
