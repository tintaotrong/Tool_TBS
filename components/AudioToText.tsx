import React, { useState } from 'react';
import {
  Upload,
  FileAudio,
  Copy,
  Check,
  AlertCircle,
  Mic2,
  Sparkles,
  Wand2,
  Download,
  Clock,
  ListChecks,
  FileText,
  Info,
} from 'lucide-react';
import AudioRecorder from './AudioRecorder';
import { transcribeAudio, summarizeText, TranscribeMode } from '../services/geminiService';
import { blobToBase64 } from '../utils/audioUtils';
import {
  prepareAudioChunks,
  DIRECT_UPLOAD_LIMIT_BYTES,
  formatTimestampOffset,
} from '../utils/audioChunker';
import { addHistoryItem, downloadTextFile, formatFileSize } from '../utils/historyUtils';
import { UILang, TRANSLATIONS } from '../types';

interface Props {
  lang: UILang;
}

const COPY: Record<UILang, Record<string, string>> = {
  vi: {
    modeFull: 'Chép lời đầy đủ',
    modeTimestamps: 'Kèm mốc thời gian',
    modeSummary: 'Tóm tắt & việc cần làm',
    processing: 'Đang xử lý...',
    splittingAudio: 'Đang tách & chia nhỏ âm thanh...',
    chunkProgress: 'Đang chuyển đoạn',
    buildingSummary: 'Đang tổng hợp tóm tắt & việc cần làm...',
    copied: 'Đã chép',
    downloadTxt: 'Tải .TXT',
    downloadMd: 'Tải .MD',
    summarizeNow: 'Tóm tắt biên bản',
    summarizing: 'Đang tóm tắt...',
    largeFileInfo: 'File lớn (>16 MB) — Ứng dụng sẽ tự động nén & chia thành các đoạn 3,5 phút để xử lý ổn định, không bị lỗi 413.',
    editableHint: 'Bạn có thể chỉnh sửa trực tiếp văn bản trước khi sao chép hoặc tải xuống.',
    recordedAudio: 'Bản ghi âm trực tiếp',
    summaryHeading: '--- TÓM TẮT & VIỆC CẦN LÀM ---',
    fullTranscriptHeading: '--- TOÀN VĂN CHÉP LỜI ---',
    chunkErrorNote: '[Không thể xử lý đoạn',
    errGeneric: 'Có lỗi xảy ra khi xử lý âm thanh.',
  },
  en: {
    modeFull: 'Full Transcript',
    modeTimestamps: 'With Timestamps',
    modeSummary: 'Summary & Actions',
    processing: 'Processing...',
    splittingAudio: 'Splitting & optimizing audio...',
    chunkProgress: 'Transcribing part',
    buildingSummary: 'Generating summary & action items...',
    copied: 'Copied',
    downloadTxt: 'Save .TXT',
    downloadMd: 'Save .MD',
    summarizeNow: 'Summarize Minutes',
    summarizing: 'Summarizing...',
    largeFileInfo: 'Large file (>16 MB) — The app will automatically split it into lightweight 3.5-minute WAV chunks to prevent 413 errors.',
    editableHint: 'You can edit the transcript directly before copying or downloading.',
    recordedAudio: 'Live recording',
    summaryHeading: '--- SUMMARY & ACTION ITEMS ---',
    fullTranscriptHeading: '--- FULL TRANSCRIPT ---',
    chunkErrorNote: '[Could not transcribe part',
    errGeneric: 'Error processing audio.',
  },
  id: {
    modeFull: 'Transkrip Penuh',
    modeTimestamps: 'Dengan Waktu',
    modeSummary: 'Ringkasan & Tugas',
    processing: 'Memproses...',
    splittingAudio: 'Memecah & mengoptimalkan audio...',
    chunkProgress: 'Mentranskrip bagian',
    buildingSummary: 'Menyusun ringkasan & tindak lanjut...',
    copied: 'Disalin',
    downloadTxt: 'Unduh .TXT',
    downloadMd: 'Unduh .MD',
    summarizeNow: 'Ringkas Notulen',
    summarizing: 'Meringkas...',
    largeFileInfo: 'File besar (>16 MB) — Aplikasi otomatis membagi menjadi potongan WAV 3,5 menit agar terhindar dari error 413.',
    editableHint: 'Anda dapat mengedit hasil teks secara langsung sebelum menyalin atau mengunduh.',
    recordedAudio: 'Rekaman langsung',
    summaryHeading: '--- RINGKASAN & TINDAK LANJUT ---',
    fullTranscriptHeading: '--- TRANSKRIP LENGKAP ---',
    chunkErrorNote: '[Gagal memproses bagian',
    errGeneric: 'Terjadi kesalahan saat memproses audio.',
  },
};

const AudioToText: React.FC<Props> = ({ lang }) => {
  const [file, setFile] = useState<File | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [mode, setMode] = useState<TranscribeMode>('full');
  const [transcript, setTranscript] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const t = TRANSLATIONS[lang];
  const copy = COPY[lang];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setRecordedBlob(null);
      setTranscript('');
      setError(null);
      setProgressText('');
      setProgressPercent(0);
    }
  };

  const handleRecordingComplete = (blob: Blob) => {
    setRecordedBlob(blob);
    setFile(null);
    setTranscript('');
    setError(null);
    setProgressText('');
    setProgressPercent(0);
  };

  const activeSource = file || recordedBlob;
  const isLargeFile = Boolean(activeSource && activeSource.size > DIRECT_UPLOAD_LIMIT_BYTES);

  const handleTranscribe = async () => {
    if (!activeSource) return;

    setIsLoading(true);
    setError(null);
    setTranscript('');
    setProgressText(isLargeFile ? copy.splittingAudio : copy.processing);
    setProgressPercent(5);

    try {
      const chunks = await prepareAudioChunks(activeSource);
      const sourceTitle = file ? file.name : copy.recordedAudio;

      if (chunks.length === 1) {
        setProgressText(copy.processing);
        setProgressPercent(45);
        const base64 = await blobToBase64(chunks[0].blob);
        const result = await transcribeAudio(base64, chunks[0].mimeType, { mode, lang });
        setTranscript(result);
        setProgressPercent(100);
        addHistoryItem({
          type: 'stt',
          title: sourceTitle,
          content: result,
          format: mode,
        });
        return;
      }

      const chunkMode: TranscribeMode = mode === 'timestamps' ? 'timestamps' : 'full';
      const parts: string[] = [];
      let failedChunks = 0;

      for (const chunk of chunks) {
        const partNumber = chunk.index + 1;
        setProgressText(`${copy.chunkProgress} ${partNumber} / ${chunk.total}...`);
        setProgressPercent(Math.round(10 + (chunk.index / chunk.total) * 75));

        try {
          const base64 = await blobToBase64(chunk.blob);
          const partText = await transcribeAudio(base64, chunk.mimeType, {
            mode: chunkMode,
            lang,
            startOffsetSec: chunk.startSec,
          });
          const label = `[${formatTimestampOffset(chunk.startSec)}]`;
          parts.push(chunkMode === 'timestamps' ? partText.trim() : `${label}\n${partText.trim()}`);
        } catch (chunkErr: unknown) {
          failedChunks += 1;
          const detail = chunkErr instanceof Error ? chunkErr.message : copy.errGeneric;
          parts.push(`${copy.chunkErrorNote} ${partNumber}/${chunk.total}: ${detail}]`);
        }

        setTranscript(parts.join('\n\n'));
      }

      const fullTranscript = parts.join('\n\n');
      let finalOutput = fullTranscript;

      if (mode === 'summary' && failedChunks < chunks.length) {
        setProgressText(copy.buildingSummary);
        setProgressPercent(92);
        const summary = await summarizeText(fullTranscript, lang);
        if (summary) {
          finalOutput = `${copy.summaryHeading}\n\n${summary.trim()}\n\n${copy.fullTranscriptHeading}\n\n${fullTranscript}`;
          setTranscript(finalOutput);
        }
      }

      setProgressPercent(100);
      addHistoryItem({
        type: 'stt',
        title: `${sourceTitle} (${chunks.length} parts)`,
        content: finalOutput,
        format: mode,
      });

      if (failedChunks > 0 && failedChunks === chunks.length) {
        setError(copy.errGeneric);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.errGeneric);
    } finally {
      setIsLoading(false);
      setProgressText('');
    }
  };

  const handleSummarizeTranscript = async () => {
    if (!transcript.trim()) return;
    setIsSummarizing(true);
    setError(null);
    try {
      const summary = await summarizeText(transcript, lang);
      if (summary) {
        const merged = `${transcript.trim()}\n\n${copy.summaryHeading}\n\n${summary.trim()}`;
        setTranscript(merged);
        addHistoryItem({
          type: 'stt',
          title: `${file ? file.name : copy.recordedAudio} (Summary)`,
          content: merged,
          format: 'summary',
        });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : copy.errGeneric);
    } finally {
      setIsSummarizing(false);
    }
  };

  const copyToClipboard = () => {
    if (!transcript) return;
    navigator.clipboard.writeText(transcript);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-10 animate-fade-in max-w-screen-xl mx-auto">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-10">
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className={`card-premium p-7 rounded-3xl ${file ? 'ring-2 ring-primary-900' : ''}`}>
              <div className="flex items-center gap-3 mb-5">
                <Upload size={20} className="text-primary-900 dark:text-primary-400" />
                <h3 className="font-bold text-gray-900 dark:text-white uppercase text-xs tracking-widest">
                  {t.labels.uploadFile}
                </h3>
              </div>
              <label className="relative block h-44 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-3xl hover:bg-primary-50/30 dark:hover:bg-primary-900/10 hover:border-primary-300 transition-all cursor-pointer">
                <input type="file" accept="audio/*,.m4a,.mp3,.wav,.ogg,.flac,.webm" onChange={handleFileChange} className="sr-only" />
                <div className="flex flex-col items-center justify-center h-full text-center p-5">
                  {file ? (
                    <div className="flex flex-col items-center animate-fade-in">
                      <FileAudio size={36} className="text-primary-900 dark:text-primary-400 mb-2.5" />
                      <span className="text-sm font-bold text-gray-700 dark:text-gray-200 truncate max-w-[180px]">
                        {file.name}
                      </span>
                      <span className="text-[11px] font-bold text-gray-400 mt-1">{formatFileSize(file.size)}</span>
                    </div>
                  ) : (
                    <>
                      <FileAudio size={28} className="text-gray-300 dark:text-gray-600 mb-3" />
                      <span className="text-xs font-bold text-gray-400 dark:text-gray-500 uppercase leading-relaxed px-2">
                        {t.labels.uploadArea}
                      </span>
                    </>
                  )}
                </div>
              </label>
            </div>

            <div className={`card-premium p-7 rounded-3xl ${recordedBlob ? 'ring-2 ring-primary-900' : ''}`}>
              <div className="flex items-center gap-3 mb-5">
                <Mic2 size={20} className="text-red-700 dark:text-red-500" />
                <h3 className="font-bold text-gray-900 dark:text-white uppercase text-xs tracking-widest">
                  {t.labels.recordLive}
                </h3>
              </div>
              <AudioRecorder onRecordingComplete={handleRecordingComplete} lang={lang} />
            </div>
          </div>

          <div className="card-premium p-4 rounded-3xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'full' as TranscribeMode, icon: <FileText size={15} />, label: copy.modeFull },
                { id: 'timestamps' as TranscribeMode, icon: <Clock size={15} />, label: copy.modeTimestamps },
                { id: 'summary' as TranscribeMode, icon: <ListChecks size={15} />, label: copy.modeSummary },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setMode(item.id)}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                    mode === item.id
                      ? 'bg-primary-900 text-white shadow-md'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {isLargeFile && (
            <div className="bg-primary-50/70 dark:bg-primary-900/20 text-primary-900 dark:text-primary-300 p-4 rounded-2xl flex items-start gap-3 border border-primary-200 dark:border-primary-800/50 text-xs font-medium leading-relaxed">
              <Info size={18} className="shrink-0 mt-0.5" />
              <span>{copy.largeFileInfo}</span>
            </div>
          )}

          {isLoading && (
            <div className="space-y-2 px-1">
              <div className="flex justify-between text-xs font-bold text-primary-900 dark:text-primary-300">
                <span>{progressText || copy.processing}</span>
                <span>{progressPercent}%</span>
              </div>
              <div className="w-full h-2.5 bg-gray-200 dark:bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-900 transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={handleTranscribe}
            disabled={!activeSource || isLoading}
            className={`w-full h-18 rounded-3xl text-lg font-black shadow-xl shadow-primary-900/10 transition-all active:scale-95 flex items-center justify-center gap-3 ${
              !activeSource || isLoading
                ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                : 'bg-primary-900 text-white hover:bg-primary-800'
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                <span>{progressText || copy.processing.toUpperCase()}</span>
              </div>
            ) : (
              <>
                <Sparkles size={22} />
                <span>{t.labels.startBtn.toUpperCase()}</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium leading-relaxed px-4 text-center italic">
            {t.labels.recordingNote}
          </p>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 p-5 rounded-3xl flex items-center gap-4 border border-red-100 dark:border-red-900/30 animate-fade-in">
              <AlertCircle size={22} className="shrink-0" />
              <p className="text-sm font-bold">{error}</p>
            </div>
          )}
        </div>

        <div className="card-premium rounded-[2.5rem] overflow-hidden flex flex-col h-[600px]">
          <div className="bg-gray-50/50 dark:bg-gray-800/50 px-6 md:px-8 py-5 border-b border-gray-200 dark:border-gray-700 flex flex-wrap justify-between items-center gap-3 backdrop-blur-sm">
            <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs flex items-center gap-2.5">
              <Wand2 size={16} className="text-primary-900 dark:text-primary-400" />
              {t.labels.transcriptionResult}
            </h3>
            {transcript && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleSummarizeTranscript}
                  disabled={isSummarizing}
                  className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-primary-50 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300 border border-primary-200 dark:border-primary-800 hover:bg-primary-100 flex items-center gap-1.5 transition-all disabled:opacity-60"
                >
                  <ListChecks size={14} />
                  <span>{isSummarizing ? copy.summarizing : copy.summarizeNow}</span>
                </button>
                <button
                  onClick={copyToClipboard}
                  className={`px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 text-[11px] font-bold ${
                    copied
                      ? 'bg-primary-900 text-white'
                      : 'bg-white dark:bg-gray-800 text-primary-900 dark:text-primary-400 border border-primary-200 dark:border-primary-800 hover:bg-primary-50'
                  }`}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? copy.copied : t.labels.copyBtn}</span>
                </button>
                <button
                  onClick={() => downloadTextFile(transcript, `VPTX_Transcript_${Date.now()}.txt`)}
                  className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>{copy.downloadTxt}</span>
                </button>
                <button
                  onClick={() => downloadTextFile(transcript, `VPTX_Transcript_${Date.now()}.md`, 'text/markdown;charset=utf-8')}
                  className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>{copy.downloadMd}</span>
                </button>
              </div>
            )}
          </div>
          <div className="p-7 md:p-8 flex-grow flex flex-col">
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              className="w-full flex-grow p-0 border-0 focus:ring-0 outline-none text-gray-800 dark:text-gray-200 leading-relaxed resize-none bg-transparent text-base md:text-lg font-medium placeholder-gray-300 dark:placeholder-gray-700"
              placeholder={t.labels.placeholderSTT}
            />
            {transcript && (
              <p className="pt-3 text-[11px] text-gray-400 italic border-t border-gray-100 dark:border-gray-800 mt-3">
                {copy.editableHint}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioToText;
