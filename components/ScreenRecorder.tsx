import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  MonitorPlay,
  Square,
  Download,
  FileText,
  AlertCircle,
  Video,
  Check,
  Copy,
  Sparkles,
  Wand2,
  ListChecks,
  Clock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { transcribeAudio, summarizeText, TranscribeMode } from '../services/geminiService';
import { blobToBase64 } from '../utils/audioUtils';
import { prepareAudioChunks, formatTimestampOffset } from '../utils/audioChunker';
import { addHistoryItem, downloadTextFile, formatFileSize } from '../utils/historyUtils';
import { UILang, TRANSLATIONS } from '../types';

interface Props {
  lang: UILang;
}

const COPY: Record<UILang, Record<string, string>> = {
  vi: {
    analyticsTitle: 'PHÂN TÍCH CUỘC HỌP AI',
    analyticsDesc: 'Chỉ gửi luồng âm thanh nhẹ để chép lời và lập biên bản, tiết kiệm dung lượng và bộ nhớ tối đa.',
    audioCaptured: 'Đã thu âm thanh riêng',
    noAudioWarn: 'Không phát hiện luồng âm thanh. Khi quay lại hãy bật "Chia sẻ âm thanh".',
    modeFull: 'Chép lời',
    modeTimestamps: 'Mốc thời gian',
    modeSummary: 'Biên bản họp',
    copied: 'Đã chép',
    downloadTxt: 'Tải .TXT',
    downloadMd: 'Tải .MD',
    summarizeNow: 'Lập biên bản tóm tắt',
    summarizing: 'Đang tóm tắt...',
    permErr: 'Cần cấp quyền chia sẻ màn hình để bắt đầu ghi hình.',
    errAnalysis: 'Lỗi phân tích: ',
    summaryHeading: '--- BIÊN BẢN & VIỆC CẦN LÀM ---',
    meetingLabel: 'Bản ghi cuộc họp',
  },
  en: {
    analyticsTitle: 'AI MEETING ANALYTICS',
    analyticsDesc: 'Sends only the lightweight extracted audio track for fast, memory-safe transcription and minutes.',
    audioCaptured: 'Audio-only track extracted',
    noAudioWarn: 'No audio track detected. Enable "Share audio" next time to transcribe meetings.',
    modeFull: 'Transcript',
    modeTimestamps: 'Timestamps',
    modeSummary: 'Meeting Minutes',
    copied: 'Copied',
    downloadTxt: 'Save .TXT',
    downloadMd: 'Save .MD',
    summarizeNow: 'Summarize Minutes',
    summarizing: 'Summarizing...',
    permErr: 'Permission required to record screen.',
    errAnalysis: 'Analysis Error: ',
    summaryHeading: '--- MINUTES & ACTION ITEMS ---',
    meetingLabel: 'Meeting recording',
  },
  id: {
    analyticsTitle: 'ANALISIS RAPAT AI',
    analyticsDesc: 'Hanya mengirim jalur audio ringan untuk transkripsi cepat dan hemat memori.',
    audioCaptured: 'Jalur audio terpisah siap',
    noAudioWarn: 'Tidak ada jalur audio terdeteksi. Aktifkan "Bagikan audio" saat merekam.',
    modeFull: 'Transkrip',
    modeTimestamps: 'Stempel Waktu',
    modeSummary: 'Risalah Rapat',
    copied: 'Disalin',
    downloadTxt: 'Unduh .TXT',
    downloadMd: 'Unduh .MD',
    summarizeNow: 'Buat Ringkasan',
    summarizing: 'Meringkas...',
    permErr: 'Izin diperlukan untuk merekam layar.',
    errAnalysis: 'Kesalahan Analisis: ',
    summaryHeading: '--- RISALAH & TINDAK LANJUT ---',
    meetingLabel: 'Rekaman rapat',
  },
};

const ScreenRecorder: React.FC<Props> = ({ lang }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null);
  const [audioOnlyBlob, setAudioOnlyBlob] = useState<Blob | null>(null);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [mode, setMode] = useState<TranscribeMode>('summary');
  const [transcript, setTranscript] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [copied, setCopied] = useState(false);

  const t = TRANSLATIONS[lang];
  const copy = COPY[lang];

  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<Blob[]>([]);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stoppingRef = useRef(false);

  const stopTimer = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
      if (streamRef.current) streamRef.current.getTracks().forEach((tr) => tr.stop());
    };
  }, [videoUrl]);

  const stopRecording = useCallback(() => {
    if (stoppingRef.current) return;
    stoppingRef.current = true;
    stopTimer();
    setIsRecording(false);

    if (videoRecorderRef.current && videoRecorderRef.current.state !== 'inactive') {
      videoRecorderRef.current.stop();
    }
    if (audioRecorderRef.current && audioRecorderRef.current.state !== 'inactive') {
      audioRecorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  }, []);

  const startRecording = async () => {
    try {
      setError(null);
      setTranscript('');
      setRecordingBlob(null);
      setAudioOnlyBlob(null);
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
        setVideoUrl(null);
      }
      stoppingRef.current = false;

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const audioTracks = stream.getAudioTracks();
      setHasAudioTrack(audioTracks.length > 0);

      const videoTracks = stream.getVideoTracks();
      if (videoTracks[0]) {
        videoTracks[0].onended = () => {
          stopRecording();
        };
      }

      const videoRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      videoRecorderRef.current = videoRecorder;
      videoChunksRef.current = [];
      videoRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) videoChunksRef.current.push(e.data);
      };
      videoRecorder.onstop = () => {
        const blob = new Blob(videoChunksRef.current, { type: 'video/webm' });
        setVideoUrl(URL.createObjectURL(blob));
        setRecordingBlob(blob);
      };
      videoRecorder.start(1000);

      if (audioTracks.length > 0) {
        try {
          const audioStream = new MediaStream(audioTracks);
          const audioMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : 'audio/webm';
          const audioRecorder = new MediaRecorder(audioStream, { mimeType: audioMime });
          audioRecorderRef.current = audioRecorder;
          audioChunksRef.current = [];
          audioRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) audioChunksRef.current.push(e.data);
          };
          audioRecorder.onstop = () => {
            if (audioChunksRef.current.length > 0) {
              setAudioOnlyBlob(new Blob(audioChunksRef.current, { type: 'audio/webm' }));
            }
          };
          audioRecorder.start(1000);
        } catch {
          audioRecorderRef.current = null;
        }
      } else {
        audioRecorderRef.current = null;
      }

      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = window.setInterval(() => setRecordingTime((prev) => prev + 1), 1000);
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : '';
      if (name !== 'NotAllowedError') {
        setError(copy.permErr);
      }
    }
  };

  const handleTranscribeMeeting = async () => {
    const source = audioOnlyBlob || recordingBlob;
    if (!source) return;
    setIsLoading(true);
    setError(null);
    setTranscript('');
    setProgressText('...');
    try {
      const chunks = await prepareAudioChunks(source);
      if (chunks.length === 1) {
        setProgressText('1 / 1');
        const base64 = await blobToBase64(chunks[0].blob);
        const result = await transcribeAudio(base64, chunks[0].mimeType, { mode, lang });
        setTranscript(result);
        addHistoryItem({
          type: 'screen',
          title: `${copy.meetingLabel} (${formatTime(recordingTime)})`,
          content: result,
          format: mode,
        });
        return;
      }

      const chunkMode: TranscribeMode = mode === 'timestamps' ? 'timestamps' : 'full';
      const parts: string[] = [];
      for (const chunk of chunks) {
        setProgressText(`${chunk.index + 1} / ${chunk.total}`);
        const base64 = await blobToBase64(chunk.blob);
        const partText = await transcribeAudio(base64, chunk.mimeType, {
          mode: chunkMode,
          lang,
          startOffsetSec: chunk.startSec,
        });
        const label = `[${formatTimestampOffset(chunk.startSec)}]`;
        parts.push(chunkMode === 'timestamps' ? partText.trim() : `${label}\n${partText.trim()}`);
        setTranscript(parts.join('\n\n'));
      }

      const fullText = parts.join('\n\n');
      let finalOutput = fullText;
      if (mode === 'summary') {
        const summary = await summarizeText(fullText, lang);
        if (summary) {
          finalOutput = `${copy.summaryHeading}\n\n${summary.trim()}\n\n${fullText}`;
          setTranscript(finalOutput);
        }
      }
      addHistoryItem({
        type: 'screen',
        title: `${copy.meetingLabel} (${formatTime(recordingTime)})`,
        content: finalOutput,
        format: mode,
      });
    } catch (err: unknown) {
      setError(`${copy.errAnalysis}${err instanceof Error ? err.message : ''}`);
    } finally {
      setIsLoading(false);
      setProgressText('');
    }
  };

  const handleSummarize = async () => {
    if (!transcript.trim()) return;
    setIsSummarizing(true);
    setError(null);
    try {
      const summary = await summarizeText(transcript, lang);
      if (summary) {
        const merged = `${transcript.trim()}\n\n${copy.summaryHeading}\n\n${summary.trim()}`;
        setTranscript(merged);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '');
    } finally {
      setIsSummarizing(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-screen-2xl mx-auto space-y-10 animate-fade-in px-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-4 space-y-6">
          <div className="card-premium p-8 rounded-[2.5rem] ring-1 ring-black/5">
            <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-6 flex items-center gap-3">
              <Video size={20} className="text-primary-900 dark:text-primary-400" />
              {t.labels.recordingDock}
            </h3>

            {!isRecording && !videoUrl && (
              <div className="space-y-5">
                <div className="p-5 bg-primary-50/50 dark:bg-primary-900/20 rounded-2xl border border-primary-100 dark:border-primary-800 text-primary-900 dark:text-primary-300 text-sm font-medium leading-relaxed">
                  {t.labels.meetingTip}
                </div>
                <button
                  onClick={startRecording}
                  className="w-full h-16 rounded-3xl bg-primary-900 text-white font-black text-sm uppercase shadow-xl shadow-primary-900/10 flex items-center justify-center gap-3 hover:bg-primary-800 transition-all"
                >
                  <MonitorPlay size={20} />
                  <span>{t.labels.startBtn.toUpperCase()}</span>
                </button>
                <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium leading-relaxed px-2 text-center italic">
                  {t.labels.screenRecordingNote}
                </p>
              </div>
            )}

            {isRecording && (
              <div className="text-center space-y-6">
                <div className="flex items-center justify-center gap-3">
                  <span className="w-3.5 h-3.5 rounded-full bg-red-600 animate-pulse" />
                  <div className="text-5xl font-black text-red-700 dark:text-red-500 tracking-tighter font-mono">
                    {formatTime(recordingTime)}
                  </div>
                </div>
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[11px] font-bold ${
                    hasAudioTrack
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                      : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {hasAudioTrack ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  <span>{hasAudioTrack ? copy.audioCaptured : copy.noAudioWarn}</span>
                </div>
                <button
                  onClick={stopRecording}
                  className="w-full h-16 rounded-3xl bg-red-700 text-white font-black text-sm uppercase flex items-center justify-center gap-3 hover:bg-red-800 transition-all shadow-xl"
                >
                  <Square size={20} />
                  <span>{t.labels.stopSave}</span>
                </button>
              </div>
            )}

            {videoUrl && !isRecording && (
              <div className="space-y-4">
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 space-y-1 px-1">
                  {recordingBlob && (
                    <div className="flex justify-between">
                      <span>Video:</span>
                      <span>{formatFileSize(recordingBlob.size)}</span>
                    </div>
                  )}
                  {audioOnlyBlob && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{copy.audioCaptured}:</span>
                      <span>{formatFileSize(audioOnlyBlob.size)}</span>
                    </div>
                  )}
                </div>
                <a
                  href={videoUrl}
                  download={`VPTX_Meeting_${Date.now()}.webm`}
                  className="flex items-center justify-center gap-3 w-full h-14 bg-gray-900 dark:bg-gray-800 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-xl hover:bg-black dark:hover:bg-gray-700 transition-all"
                >
                  <Download size={18} />
                  <span>{t.labels.downloadVideo}</span>
                </a>
                <button
                  onClick={() => {
                    if (videoUrl) URL.revokeObjectURL(videoUrl);
                    setVideoUrl(null);
                    setRecordingBlob(null);
                    setAudioOnlyBlob(null);
                    setTranscript('');
                  }}
                  className="w-full h-12 rounded-2xl font-black text-xs uppercase text-gray-400 dark:text-gray-500 hover:text-primary-900 dark:hover:text-primary-400 transition-colors border border-gray-200 dark:border-gray-700"
                >
                  {t.labels.reRecord}
                </button>
              </div>
            )}
          </div>

          {videoUrl && !isRecording && (
            <div className="card-premium p-8 rounded-[2.5rem] space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-primary-50 dark:bg-primary-900/20 rounded-2xl flex items-center justify-center text-primary-900 dark:text-primary-400">
                  <Sparkles size={22} />
                </div>
                <div>
                  <h4 className="font-black text-gray-900 dark:text-white uppercase text-xs tracking-widest">
                    {copy.analyticsTitle}
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-snug mt-0.5">{copy.analyticsDesc}</p>
                </div>
              </div>

              {!hasAudioTrack && (
                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 p-3 rounded-xl border border-amber-200 dark:border-amber-800/40">
                  {copy.noAudioWarn}
                </div>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'full' as TranscribeMode, icon: <FileText size={13} />, label: copy.modeFull },
                  { id: 'timestamps' as TranscribeMode, icon: <Clock size={13} />, label: copy.modeTimestamps },
                  { id: 'summary' as TranscribeMode, icon: <ListChecks size={13} />, label: copy.modeSummary },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`py-2 px-2 rounded-xl text-[10px] font-bold flex flex-col items-center gap-1 transition-all ${
                      mode === m.id
                        ? 'bg-primary-900 text-white shadow-sm'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'
                    }`}
                  >
                    {m.icon}
                    <span className="truncate">{m.label}</span>
                  </button>
                ))}
              </div>

              <button
                onClick={handleTranscribeMeeting}
                disabled={isLoading}
                className={`w-full h-14 rounded-2xl font-black text-xs uppercase shadow-xl flex items-center justify-center gap-2.5 transition-all ${
                  isLoading
                    ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600'
                    : 'bg-primary-900 text-white hover:bg-primary-800'
                }`}
              >
                {isLoading ? (
                  <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                ) : (
                  <Wand2 size={16} />
                )}
                <span>{isLoading && progressText ? `${t.labels.analyzeMeeting} (${progressText})` : t.labels.analyzeMeeting}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 p-5 rounded-2xl flex items-start gap-3 border border-red-100 dark:border-red-900/30 text-xs font-bold">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-8">
          {videoUrl ? (
            <div className="bg-black rounded-[2.5rem] overflow-hidden shadow-2xl border-4 border-white/20 dark:border-white/10 aspect-video ring-1 ring-black/10">
              <video src={videoUrl} controls className="w-full h-full" />
            </div>
          ) : (
            <div className="bg-white/40 dark:bg-gray-900/40 border-4 border-dashed border-gray-200 dark:border-gray-800 rounded-[2.5rem] h-[460px] flex flex-col items-center justify-center text-gray-300 dark:text-gray-700">
              <MonitorPlay size={72} className="mb-5 opacity-15" />
              <p className="font-black text-sm uppercase tracking-[0.35em] opacity-40 italic">{t.labels.recordingWait}</p>
            </div>
          )}

          {transcript && (
            <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl border border-gray-100 dark:border-gray-800 overflow-hidden animate-slide-up">
              <div className="bg-gray-50/50 dark:bg-gray-800/50 px-6 md:px-8 py-5 border-b border-gray-200 dark:border-gray-700 flex flex-wrap justify-between items-center gap-3">
                <h3 className="font-black text-gray-900 dark:text-white uppercase text-xs tracking-widest flex items-center gap-2.5">
                  <FileText size={16} className="text-primary-900 dark:text-primary-400" /> {t.labels.transcriptionResult}
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleSummarize}
                    disabled={isSummarizing}
                    className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-primary-50 dark:bg-primary-900/30 text-primary-900 dark:text-primary-300 border border-primary-200 dark:border-primary-800 flex items-center gap-1.5"
                  >
                    <ListChecks size={14} />
                    <span>{isSummarizing ? copy.summarizing : copy.summarizeNow}</span>
                  </button>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(transcript);
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 2000);
                    }}
                    className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-white dark:bg-gray-800 text-primary-900 dark:text-primary-400 border border-primary-200 dark:border-primary-800 flex items-center gap-1.5"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copied ? copy.copied : t.labels.copyBtn}</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(transcript, `VPTX_Minutes_${Date.now()}.txt`)}
                    className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 flex items-center gap-1.5"
                  >
                    <Download size={14} />
                    <span>{copy.downloadTxt}</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(transcript, `VPTX_Minutes_${Date.now()}.md`, 'text/markdown;charset=utf-8')}
                    className="px-3.5 py-2 rounded-xl text-[11px] font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 flex items-center gap-1.5"
                  >
                    <Download size={14} />
                    <span>{copy.downloadMd}</span>
                  </button>
                </div>
              </div>
              <div className="p-7 md:p-8">
                <textarea
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  rows={14}
                  className="w-full p-0 border-0 focus:ring-0 outline-none bg-transparent text-gray-700 dark:text-gray-200 text-base md:text-lg font-medium leading-relaxed resize-y"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScreenRecorder;
