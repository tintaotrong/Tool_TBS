
import React, { useState } from 'react';
import { FileAudio, Upload, Copy, Check, Mic2, Sparkles, Wand2, Download, Square } from 'lucide-react';
import AudioRecorder from './AudioRecorder';
import FileDrop from './FileDrop';
import QueueList from './QueueList';
import { transcribeAudio } from '../services/geminiService';
import { useFileQueue, QueueItem } from '../utils/useFileQueue';
import { baseName, downloadFile, escapeHtml, wrapOfficeHtml } from '../utils/download';
import { UILang, TRANSLATIONS } from '../types';

interface Props { lang: UILang }

const AudioToText: React.FC<Props> = ({ lang }) => {
  const [selectedId, setSelectedId] = useState<number | undefined>();
  const [copied, setCopied] = useState(false);
  const queue = useFileQueue(transcribeAudio);

  const t = TRANSLATIONS[lang];

  // Show the clicked file, otherwise the one being processed, otherwise the latest result
  const selected =
    queue.items.find(i => i.id === selectedId) ??
    queue.items.find(i => i.status === 'uploading' || i.status === 'processing') ??
    [...queue.items].reverse().find(i => i.text);
  const transcript = selected?.text ?? '';
  const done = queue.items.filter(i => i.status === 'done');
  const hasWaiting = queue.items.some(i => i.status === 'waiting');

  const handleRecordingComplete = (blob: Blob) => {
    const time = new Date().toLocaleTimeString('vi-VN', { hour12: false }).replace(/:/g, '-');
    queue.add([new File([blob], `ghi-am-${time}.webm`, { type: 'audio/webm' })]);
  };

  const copyToClipboard = () => {
    if (transcript) {
      navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadWord = (name: string, list: QueueItem[]) => {
    const body = list
      .map(i => `<h2>${escapeHtml(i.file.name)}</h2><p>${escapeHtml(i.text).replace(/\n/g, '<br>')}</p>`)
      .join('');
    downloadFile(`${name}.doc`, wrapOfficeHtml(body), 'application/msword');
  };

  const downloadAllText = () =>
    downloadFile('tat-ca.txt', done.map(i => `=== ${i.file.name} ===\n\n${i.text}`).join('\n\n'), 'text/plain');

  return (
    <div className="space-y-4 animate-fade-in max-w-screen-xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-2 items-start gap-4">
        {/* Input Area */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="card-premium p-4 rounded-3xl">
              <div className="flex items-center gap-3 mb-6">
                <Upload size={22} className="text-primary-900 dark:text-primary-400" />
                <h3 className="font-bold text-gray-900 dark:text-white uppercase text-sm tracking-widest">{t.labels.uploadFile}</h3>
              </div>
              <FileDrop
                accept="audio/*,video/*,.m4a,.mp3,.wav,.aac,.ogg,.flac,.webm,.mp4"
                onFiles={queue.add}
                className="h-32 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-3xl hover:bg-primary-50/30 dark:hover:bg-primary-900/10 hover:border-primary-300 transition-all"
              >
                <div className="flex flex-col items-center justify-center h-full text-center p-4">
                  <FileAudio size={28} className="text-gray-400 dark:text-gray-600 mb-3" />
                  <span className="text-xs font-bold text-gray-500 uppercase leading-relaxed">{t.labels.multiHint}</span>
                </div>
              </FileDrop>
            </div>

            <div className="card-premium p-4 rounded-3xl">
              <div className="flex items-center gap-3 mb-6">
                <Mic2 size={22} className="text-red-700 dark:text-red-500" />
                <h3 className="font-bold text-gray-900 dark:text-white uppercase text-sm tracking-widest">{t.labels.recordLive}</h3>
              </div>
              <AudioRecorder onRecordingComplete={handleRecordingComplete} lang={lang} />
            </div>
          </div>

          <QueueList
            items={queue.items}
            labels={t.labels}
            selectedId={selected?.id}
            onSelect={setSelectedId}
            onDownload={item => downloadFile(`${baseName(item.file.name)}.txt`, item.text, 'text/plain')}
            onRetry={queue.retry}
            onRemove={queue.remove}
          />

          {queue.isRunning ? (
            <button
              onClick={queue.cancel}
              className="w-full h-14 rounded-3xl text-base font-black bg-red-700 hover:bg-red-800 text-white flex items-center justify-center gap-4 transition-all"
            >
              <Square size={22} />
              <span>{t.labels.cancelBtn.toUpperCase()} ({done.length}/{queue.items.length})</span>
            </button>
          ) : (
            <button
              onClick={() => { setSelectedId(undefined); queue.run(); }}
              disabled={!hasWaiting}
              className={`w-full h-14 rounded-3xl text-base font-black shadow-xl shadow-primary-900/10 transition-all active:scale-95 flex items-center justify-center gap-4 ${
                !hasWaiting
                  ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                  : 'bg-primary-900 text-white hover:bg-primary-800'
              }`}
            >
              <Sparkles size={24} />
              <span>{t.labels.startBtn.toUpperCase()}</span>
            </button>
          )}

          {done.length > 1 && (
            <div className="flex gap-3">
              <button onClick={downloadAllText} className="flex-1 card-premium rounded-2xl py-3 text-xs font-black uppercase">
                {t.labels.downloadAll} (.txt)
              </button>
              <button onClick={() => downloadWord('tat-ca', done)} className="flex-1 card-premium rounded-2xl py-3 text-xs font-black uppercase">
                {t.labels.downloadAll} (.doc)
              </button>
            </div>
          )}

          <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium leading-relaxed px-4 text-center italic">
            {t.labels.recordingNote}
          </p>
        </div>

        {/* Transcription Output Area */}
        <div className="card-premium rounded-3xl overflow-hidden flex flex-col h-[26rem] lg:h-[calc(100vh-13rem)] lg:min-h-[26rem]">
          <div className="bg-gray-50/50 dark:bg-gray-800/50 px-5 py-3 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center gap-3 backdrop-blur-sm">
            <h3 className="font-black text-gray-900 dark:text-white uppercase tracking-widest text-xs flex items-center gap-3 min-w-0">
              <Wand2 size={18} className="shrink-0 text-primary-900 dark:text-primary-400" />
              <span className="truncate">{selected ? selected.file.name : t.labels.transcriptionResult}</span>
            </h3>
            {transcript && selected && (
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => downloadWord(baseName(selected.file.name), [selected])}
                  className="px-4 py-2.5 rounded-2xl flex items-center gap-2 text-xs font-black border border-primary-200 dark:border-primary-800 text-primary-900 dark:text-primary-400"
                >
                  <Download size={16} /> WORD
                </button>
                <button
                  onClick={copyToClipboard}
                  className={`px-6 py-2.5 rounded-2xl transition-all flex items-center gap-2.5 text-xs font-black shadow-md ${
                    copied ? 'bg-primary-900 text-white shadow-primary-200' : 'bg-white dark:bg-gray-800 text-primary-900 dark:text-primary-400 border border-primary-200 dark:border-primary-800 hover:bg-primary-50 dark:hover:bg-primary-900/10'
                  }`}
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'COPIED' : t.labels.copyBtn.toUpperCase()}
                </button>
              </div>
            )}
          </div>
          <div className="p-5 flex-grow">
            <textarea
              readOnly
              value={transcript}
              className="w-full h-full p-0 border-0 focus:ring-0 text-gray-800 dark:text-gray-200 leading-relaxed resize-none bg-transparent text-base md:text-lg font-medium placeholder-gray-300 dark:placeholder-gray-700 custom-scrollbar"
              placeholder={t.labels.placeholderSTT}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AudioToText;
