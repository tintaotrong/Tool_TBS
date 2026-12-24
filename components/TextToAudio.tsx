import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Download,
  Sparkles,
  AlertCircle,
  Quote,
  Headphones,
  Check,
  Volume2,
  Square,
  Pause,
  Play,
  Users,
  User,
  Zap,
  SlidersHorizontal,
  Wand2,
  Database,
  Info,
} from 'lucide-react';
import { VOICE_OPTIONS, VOICE_STYLES, LANGUAGES, UILang, TRANSLATIONS } from '../types';
import { generateSpeech } from '../services/geminiService';

interface Props {
  lang: UILang;
}

type TTSEngine = 'gemini' | 'browser';
type SpeechMode = 'single' | 'dialogue';
type GeminiQuality = 'lite' | 'expressive';

const UI_COPY: Record<UILang, Record<string, string>> = {
  vi: {
    geminiEngine: 'Gemini AI (Xuất WAV)',
    browserEngine: 'Giọng Trình duyệt (Miễn phí)',
    singleMode: 'Đọc đơn',
    dialogueMode: 'Hội thoại 2 người',
    liteModel: 'Nhanh & Tiết kiệm',
    expressiveModel: 'Biểu cảm & Tùy chỉnh',
    styleLabel: 'Phong cách đọc',
    customStylePlaceholder: 'VD: Giọng phát thanh viên ấm áp, chậm rãi, nhấn nhá rõ ràng...',
    previewFree: 'Nghe thử 0 API',
    stopPreview: 'Dừng nghe thử',
    generateWav: 'Tạo file WAV',
    generating: 'Đang tạo âm thanh...',
    speakerA: 'Người nói 1',
    speakerB: 'Người nói 2',
    loadSample: 'Chèn kịch bản mẫu',
    insertTagHint: 'Chèn hiệu ứng cảm xúc (chế độ Hội thoại):',
    browserVoices: 'Danh sách giọng trên máy / trình duyệt',
    showAllVoices: 'Hiện tất cả ngôn ngữ',
    noBrowserVoices: 'Trình duyệt chưa có giọng phù hợp ngôn ngữ này. Hãy bật "Hiện tất cả ngôn ngữ" hoặc thử trình duyệt Microsoft Edge để có giọng tiếng Việt tự nhiên miễn phí.',
    browserTip: 'Mẹo tiết kiệm: Giọng trình duyệt hoàn toàn miễn phí, không tốn API Key và đọc tức thì. Mở bằng Microsoft Edge để có thêm giọng tiếng Việt rất tự nhiên (Hoài My, Nam Minh). Khi cần xuất file .WAV chất lượng phòng thu, hãy chuyển sang tab Gemini AI.',
    rateLabel: 'Tốc độ đọc',
    pitchLabel: 'Cao độ',
    playFree: 'Đọc ngay (Miễn phí)',
    pause: 'Tạm dừng',
    resume: 'Tiếp tục',
    stop: 'Dừng',
    cacheHit: 'Dùng bộ nhớ đệm (0 tốn API)',
    chars: 'ký tự',
    estDuration: 'Ước tính',
    sec: 'giây',
    min: 'phút',
    sampleDialogue:
      'Minh: Chào mọi người quay trở lại! <breath> Hôm nay chúng ta sẽ cùng thử nghiệm phòng thu giọng nói mới.\nLan: Đúng rồi đó, |mhm| giờ có thể tùy chỉnh phong cách đọc và tách hai người nói cực kỳ tự nhiên luôn! <laugh>',
  },
  en: {
    geminiEngine: 'Gemini AI (WAV Export)',
    browserEngine: 'Browser Voice (Free)',
    singleMode: 'Single Speaker',
    dialogueMode: '2-Speaker Dialogue',
    liteModel: 'Fast & Economical',
    expressiveModel: 'Expressive & Custom',
    styleLabel: 'Voice Style',
    customStylePlaceholder: 'e.g. Warm documentary narrator, measured pace, subtle enthusiasm...',
    previewFree: 'Free Preview (0 API)',
    stopPreview: 'Stop Preview',
    generateWav: 'Generate WAV',
    generating: 'Generating audio...',
    speakerA: 'Speaker 1',
    speakerB: 'Speaker 2',
    loadSample: 'Insert sample script',
    insertTagHint: 'Insert vocal tags (Dialogue mode):',
    browserVoices: 'Installed Browser / OS Voices',
    showAllVoices: 'Show all languages',
    noBrowserVoices: 'No voices match this language yet. Toggle "Show all languages" or try Microsoft Edge for extra natural free voices.',
    browserTip: 'Tip: Browser voices are 100% free and instant with zero API usage. Open in Microsoft Edge or Chrome for more natural voices. Switch to Gemini AI whenever you want studio-quality .WAV downloads.',
    rateLabel: 'Speed',
    pitchLabel: 'Pitch',
    playFree: 'Speak Now (Free)',
    pause: 'Pause',
    resume: 'Resume',
    stop: 'Stop',
    cacheHit: 'Served from cache (0 API used)',
    chars: 'chars',
    estDuration: 'Est.',
    sec: 's',
    min: 'm',
    sampleDialogue:
      'Alex: Welcome back everyone! <breath> Today we are exploring natural AI voice generation.\nSam: That is right, |yeah| switching between styles and two speakers sounds so effortless now! <laugh>',
  },
  id: {
    geminiEngine: 'Gemini AI (Ekspor WAV)',
    browserEngine: 'Suara Browser (Gratis)',
    singleMode: 'Satu Pembicara',
    dialogueMode: 'Dialog 2 Orang',
    liteModel: 'Cepat & Hemat',
    expressiveModel: 'Ekspresif & Kustom',
    styleLabel: 'Gaya Bicara',
    customStylePlaceholder: 'Contoh: Narator hangat, tempo tenang, jelas dan ramah...',
    previewFree: 'Pratinjau Gratis (0 API)',
    stopPreview: 'Hentikan Pratinjau',
    generateWav: 'Buat File WAV',
    generating: 'Membuat audio...',
    speakerA: 'Pembicara 1',
    speakerB: 'Pembicara 2',
    loadSample: 'Masukkan contoh naskah',
    insertTagHint: 'Sisipkan ekspresi (mode Dialog):',
    browserVoices: 'Daftar Suara Browser / Perangkat',
    showAllVoices: 'Tampilkan semua bahasa',
    noBrowserVoices: 'Belum ada suara untuk bahasa ini. Aktifkan "Tampilkan semua bahasa" atau gunakan Microsoft Edge untuk suara gratis tambahan.',
    browserTip: 'Tips: Suara browser 100% gratis tanpa kuota API dan langsung terdengar. Gunakan tab Gemini AI saat Anda membutuhkan file .WAV berkualitas studio.',
    rateLabel: 'Kecepatan',
    pitchLabel: 'Nada',
    playFree: 'Putar Sekarang (Gratis)',
    pause: 'Jeda',
    resume: 'Lanjutkan',
    stop: 'Berhenti',
    cacheHit: 'Dari cache (0 API terpakai)',
    chars: 'karakter',
    estDuration: 'Est.',
    sec: 'dtk',
    min: 'mnt',
    sampleDialogue:
      'Budi: Halo semuanya, selamat datang kembali! <breath> Hari ini kita mencoba fitur suara terbaru.\nSari: Betul sekali, |mhm| sekarang dialog dua orang terdengar jauh lebih alami! <laugh>',
  },
};

const EXPRESSION_TAGS = ['<breath>', '<laugh>', '<gasp>', '|mhm|', '|yeah|'];

const TextToAudio: React.FC<Props> = ({ lang }) => {
  const [engine, setEngine] = useState<TTSEngine>('gemini');
  const [speechMode, setSpeechMode] = useState<SpeechMode>('single');
  const [quality, setQuality] = useState<GeminiQuality>('lite');

  const [text, setText] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>(lang);
  const [selectedVoice, setSelectedVoice] = useState('Puck');
  const [secondVoice, setSecondVoice] = useState('Kore');
  const [speakerA, setSpeakerA] = useState(lang === 'vi' ? 'Minh' : lang === 'id' ? 'Budi' : 'Alex');
  const [speakerB, setSpeakerB] = useState(lang === 'vi' ? 'Lan' : lang === 'id' ? 'Sari' : 'Sam');
  const [stylePresetId, setStylePresetId] = useState('natural');
  const [customStyle, setCustomStyle] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [lastModel, setLastModel] = useState<string>('');
  const [wasCached, setWasCached] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientCacheRef = useRef<Map<string, { url: string; model: string }>>(new Map());
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceURI, setSelectedBrowserVoiceURI] = useState<string>('');
  const [showAllBrowserVoices, setShowAllBrowserVoices] = useState(false);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [speechPitch, setSpeechPitch] = useState(1.0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const t = TRANSLATIONS[lang];
  const copy = UI_COPY[lang];
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    setSelectedLanguage(lang);
    setSpeakerA(lang === 'vi' ? 'Minh' : lang === 'id' ? 'Budi' : 'Alex');
    setSpeakerB(lang === 'vi' ? 'Lan' : lang === 'id' ? 'Sari' : 'Sam');
  }, [lang]);

  useEffect(() => {
    return () => {
      clientCacheRef.current.forEach((entry) => URL.revokeObjectURL(entry.url));
      clientCacheRef.current.clear();
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [speechSupported]);

  const loadVoices = useCallback(() => {
    if (!speechSupported) return;
    setBrowserVoices(window.speechSynthesis.getVoices());
  }, [speechSupported]);

  useEffect(() => {
    if (!speechSupported) return;
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [speechSupported, loadVoices]);

  const filteredBrowserVoices = useMemo(() => {
    if (showAllBrowserVoices) return browserVoices;
    return browserVoices.filter((v) => v.lang.toLowerCase().startsWith(selectedLanguage.toLowerCase()));
  }, [browserVoices, selectedLanguage, showAllBrowserVoices]);

  useEffect(() => {
    if (filteredBrowserVoices.length > 0) {
      const stillValid = filteredBrowserVoices.some((v) => v.voiceURI === selectedBrowserVoiceURI);
      if (!stillValid) {
        const preferred =
          filteredBrowserVoices.find((v) => /natural|online|google|hoaimy|namminh/i.test(v.name)) ||
          filteredBrowserVoices[0];
        setSelectedBrowserVoiceURI(preferred.voiceURI);
      }
    } else if (!showAllBrowserVoices) {
      setSelectedBrowserVoiceURI('');
    }
  }, [filteredBrowserVoices, selectedBrowserVoiceURI, showAllBrowserVoices]);

  const activeStylePrompt = useMemo(() => {
    if (stylePresetId === 'custom') return customStyle.trim();
    return VOICE_STYLES.find((s) => s.id === stylePresetId)?.prompt || '';
  }, [stylePresetId, customStyle]);

  const estimatedSeconds = useMemo(() => {
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    return Math.max(1, Math.round(words / 2.6));
  }, [text]);

  const formatEstDuration = (sec: number) => {
    if (sec < 60) return `${sec} ${copy.sec}`;
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return s > 0 ? `${m} ${copy.min} ${s} ${copy.sec}` : `${m} ${copy.min}`;
  };

  const stopBrowserSpeech = useCallback(() => {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  }, [speechSupported]);

  const startBrowserSpeech = () => {
    if (!speechSupported || !text.trim()) return;
    stopBrowserSpeech();
    setError(null);

    const cleanedText = text.replace(/<[^>]+>/g, '').replace(/\|[^|]+\|/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanedText);
    const chosenVoice =
      browserVoices.find((v) => v.voiceURI === selectedBrowserVoiceURI) ||
      browserVoices.find((v) => v.lang.toLowerCase().startsWith(selectedLanguage.toLowerCase()));

    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang;
    } else {
      utterance.lang = selectedLanguage === 'vi' ? 'vi-VN' : selectedLanguage === 'id' ? 'id-ID' : 'en-US';
    }
    utterance.rate = speechRate;
    utterance.pitch = speechPitch;

    utterance.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };

    setIsSpeaking(true);
    setIsPaused(false);
    window.speechSynthesis.speak(utterance);
  };

  const togglePauseBrowserSpeech = () => {
    if (!speechSupported || !isSpeaking) return;
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const handleInsertTag = (tag: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => `${prev}${prev ? ' ' : ''}${tag}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = `${text.slice(0, start)} ${tag} ${text.slice(end)}`.replace(/\s{2,}/g, ' ');
    setText(next);
    requestAnimationFrame(() => el.focus());
  };

  const handleGenerate = async () => {
    if (!text.trim()) return;
    stopBrowserSpeech();
    setError(null);

    const requestOptions = {
      text: text.trim(),
      voiceName: selectedVoice,
      secondVoiceName: secondVoice,
      speakerA: speakerA.trim() || 'Speaker 1',
      speakerB: speakerB.trim() || 'Speaker 2',
      language: selectedLanguage,
      style: activeStylePrompt,
      mode: speechMode,
      quality: speechMode === 'dialogue' || stylePresetId === 'custom' ? 'expressive' : quality,
    } as const;

    const cacheKey = JSON.stringify(requestOptions);
    const localHit = clientCacheRef.current.get(cacheKey);
    if (localHit) {
      setAudioUrl(localHit.url);
      setLastModel(localHit.model);
      setWasCached(true);
      return;
    }

    setIsLoading(true);
    setWasCached(false);
    try {
      const result = await generateSpeech(requestOptions);
      clientCacheRef.current.set(cacheKey, { url: result.url, model: result.model });
      setAudioUrl(result.url);
      setLastModel(result.model);
      setWasCached(result.cached);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to generate audio.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-screen-xl mx-auto space-y-8 animate-fade-in">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex p-1.5 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm">
          <button
            onClick={() => {
              stopBrowserSpeech();
              setEngine('gemini');
            }}
            className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2.5 ${
              engine === 'gemini'
                ? 'bg-primary-900 text-white shadow-lg'
                : 'text-gray-500 dark:text-gray-400 hover:text-primary-900 dark:hover:text-primary-400'
            }`}
          >
            <Sparkles size={16} />
            <span>{copy.geminiEngine}</span>
          </button>
          <button
            onClick={() => setEngine('browser')}
            className={`px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2.5 ${
              engine === 'browser'
                ? 'bg-primary-900 text-white shadow-lg'
                : 'text-gray-500 dark:text-gray-400 hover:text-primary-900 dark:hover:text-primary-400'
            }`}
          >
            <Volume2 size={16} />
            <span>{copy.browserEngine}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-10 items-start">
        <div className="xl:col-span-8 space-y-6">
          <div className="card-premium rounded-[2.5rem] overflow-hidden">
            <div className="border-b border-gray-100 dark:border-gray-800 p-6 md:p-8 flex flex-wrap justify-between items-center gap-4 bg-gray-50/30 dark:bg-gray-800/30">
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2.5 text-xs font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">
                  <Quote size={18} className="text-primary-900 dark:text-primary-400" />
                  {t.labels.textContent}
                </label>

                {engine === 'gemini' && (
                  <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
                    <button
                      onClick={() => setSpeechMode('single')}
                      className={`px-3.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                        speechMode === 'single'
                          ? 'bg-white dark:bg-gray-700 text-primary-900 dark:text-white shadow-sm'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      <User size={13} />
                      <span>{copy.singleMode}</span>
                    </button>
                    <button
                      onClick={() => setSpeechMode('dialogue')}
                      className={`px-3.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all ${
                        speechMode === 'dialogue'
                          ? 'bg-white dark:bg-gray-700 text-primary-900 dark:text-white shadow-sm'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      <Users size={13} />
                      <span>{copy.dialogueMode}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-2xl border border-gray-200 dark:border-gray-700">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setSelectedLanguage(l.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${
                      selectedLanguage === l.id
                        ? 'bg-primary-900 text-white shadow-md'
                        : 'text-gray-500 dark:text-gray-400 hover:text-primary-900 dark:hover:text-primary-400'
                    }`}
                  >
                    {l.flag} {l.label}
                  </button>
                ))}
              </div>
            </div>

            {engine === 'gemini' && speechMode === 'dialogue' && (
              <div className="px-6 md:px-8 py-4 bg-primary-50/40 dark:bg-primary-900/10 border-b border-gray-100 dark:border-gray-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-gray-500 uppercase">{copy.speakerA}:</span>
                      <input
                        type="text"
                        value={speakerA}
                        onChange={(e) => setSpeakerA(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 outline-none focus:ring-2 focus:ring-primary-600"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black text-gray-500 uppercase">{copy.speakerB}:</span>
                      <input
                        type="text"
                        value={speakerB}
                        onChange={(e) => setSpeakerB(e.target.value)}
                        className="w-24 px-2.5 py-1 rounded-lg text-xs font-bold bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 outline-none focus:ring-2 focus:ring-primary-600"
                      />
                    </div>
                  </div>
                  <button
                    onClick={() => setText(copy.sampleDialogue)}
                    className="text-[11px] font-black text-primary-900 dark:text-primary-400 hover:underline"
                  >
                    + {copy.loadSample}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold text-gray-400">{copy.insertTagHint}</span>
                  {EXPRESSION_TAGS.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => handleInsertTag(tag)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-primary-500 hover:text-primary-900 dark:hover:text-primary-300 transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                engine === 'gemini' && speechMode === 'dialogue'
                  ? `${speakerA}: ...\n${speakerB}: ...`
                  : t.labels.placeholderTTS
              }
              className="w-full h-[380px] p-8 md:p-10 text-gray-800 dark:text-gray-200 border-0 focus:ring-0 resize-none text-lg md:text-xl font-medium leading-relaxed bg-white dark:bg-gray-900 placeholder-gray-300 dark:placeholder-gray-700 custom-scrollbar outline-none"
            />

            <div className="p-6 md:p-8 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-4">
              <div className="text-[11px] text-gray-500 dark:text-gray-400 font-bold uppercase tracking-wider flex items-center gap-4">
                <span>
                  {text.length.toLocaleString()} {copy.chars}
                </span>
                {text.trim() && (
                  <span>
                    {copy.estDuration}: ~{formatEstDuration(estimatedSeconds)}
                  </span>
                )}
              </div>

              {engine === 'gemini' ? (
                <div className="flex flex-wrap items-center gap-3">
                  {speechSupported && (
                    <button
                      onClick={isSpeaking ? stopBrowserSpeech : startBrowserSpeech}
                      disabled={!text.trim()}
                      className={`px-5 h-14 rounded-2xl text-xs font-black uppercase tracking-wider transition-all border flex items-center gap-2 ${
                        !text.trim()
                          ? 'bg-gray-100 dark:bg-gray-800 text-gray-400 border-gray-200 dark:border-gray-700 cursor-not-allowed'
                          : isSpeaking
                          ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800'
                          : 'bg-white dark:bg-gray-900 text-primary-900 dark:text-primary-400 border-primary-200 dark:border-primary-800 hover:bg-primary-50 dark:hover:bg-primary-900/20'
                      }`}
                    >
                      {isSpeaking ? <Square size={15} /> : <Volume2 size={15} />}
                      <span>{isSpeaking ? copy.stopPreview : copy.previewFree}</span>
                    </button>
                  )}
                  <button
                    onClick={handleGenerate}
                    disabled={!text.trim() || isLoading}
                    className={`px-9 h-14 rounded-2xl text-sm font-black uppercase tracking-wider transition-all shadow-xl flex items-center gap-2.5 ${
                      !text.trim() || isLoading
                        ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 dark:text-gray-600 cursor-not-allowed'
                        : 'bg-primary-900 text-white hover:bg-primary-800 shadow-primary-900/15'
                    }`}
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                    ) : (
                      <Sparkles size={18} />
                    )}
                    <span>{isLoading ? copy.generating : copy.generateWav}</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  {isSpeaking && (
                    <>
                      <button
                        onClick={togglePauseBrowserSpeech}
                        className="px-5 h-14 rounded-2xl text-xs font-black uppercase tracking-wider bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 flex items-center gap-2 hover:bg-gray-50"
                      >
                        {isPaused ? <Play size={16} /> : <Pause size={16} />}
                        <span>{isPaused ? copy.resume : copy.pause}</span>
                      </button>
                      <button
                        onClick={stopBrowserSpeech}
                        className="px-5 h-14 rounded-2xl text-xs font-black uppercase tracking-wider bg-red-600 text-white flex items-center gap-2 hover:bg-red-700"
                      >
                        <Square size={16} />
                        <span>{copy.stop}</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={startBrowserSpeech}
                    disabled={!text.trim() || !speechSupported}
                    className={`px-9 h-14 rounded-2xl text-sm font-black uppercase tracking-wider transition-all shadow-xl flex items-center gap-2.5 ${
                      !text.trim() || !speechSupported
                        ? 'bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed'
                        : 'bg-primary-900 text-white hover:bg-primary-800 shadow-primary-900/15'
                    }`}
                  >
                    <Play size={18} />
                    <span>{copy.playFree}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 p-6 rounded-3xl flex items-center gap-4 border border-red-100 dark:border-red-900/30 animate-fade-in">
              <AlertCircle size={24} className="shrink-0" />
              <p className="text-sm font-bold leading-relaxed">{error}</p>
            </div>
          )}
        </div>

        <div className="xl:col-span-4 space-y-6">
          {engine === 'gemini' ? (
            <>
              <div className="card-premium p-7 rounded-[2rem] space-y-6">
                <div>
                  <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-2.5">
                    <Wand2 size={18} className="text-primary-900 dark:text-primary-400" />
                    {copy.styleLabel}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {VOICE_STYLES.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setStylePresetId(s.id)}
                        className={`px-3 py-2.5 rounded-xl text-[11px] font-bold border transition-all text-left truncate ${
                          stylePresetId === s.id
                            ? 'bg-primary-900 text-white border-primary-900 shadow-sm'
                            : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-100 dark:border-gray-800 hover:border-primary-300'
                        }`}
                      >
                        {s.label[lang]}
                      </button>
                    ))}
                  </div>
                  {stylePresetId === 'custom' && (
                    <input
                      type="text"
                      value={customStyle}
                      onChange={(e) => setCustomStyle(e.target.value)}
                      placeholder={copy.customStylePlaceholder}
                      className="mt-3 w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-800 dark:text-gray-100 outline-none focus:ring-2 focus:ring-primary-600"
                    />
                  )}
                </div>

                {speechMode === 'single' && stylePresetId !== 'custom' && (
                  <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl border border-gray-200 dark:border-gray-700">
                    <button
                      onClick={() => setQuality('lite')}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                        quality === 'lite'
                          ? 'bg-white dark:bg-gray-700 text-primary-900 dark:text-white shadow-sm'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      <Zap size={12} />
                      <span>{copy.liteModel}</span>
                    </button>
                    <button
                      onClick={() => setQuality('expressive')}
                      className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                        quality === 'expressive'
                          ? 'bg-white dark:bg-gray-700 text-primary-900 dark:text-white shadow-sm'
                          : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      <Sparkles size={12} />
                      <span>{copy.expressiveModel}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="card-premium p-7 rounded-[2rem]">
                <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-5 flex items-center gap-2.5">
                  <Headphones size={18} className="text-primary-900 dark:text-primary-400" />
                  {speechMode === 'dialogue' ? `${t.labels.voiceOptions} (${speakerA})` : t.labels.voiceOptions}
                </h3>

                <div className="space-y-3 max-h-[360px] overflow-y-auto pr-2 custom-scrollbar">
                  {VOICE_OPTIONS.map((voice) => {
                    const isActive = selectedVoice === voice.name;
                    return (
                      <button
                        key={voice.name}
                        onClick={() => setSelectedVoice(voice.name)}
                        className={`w-full p-4 rounded-2xl border-2 text-left transition-all ${
                          isActive
                            ? 'border-primary-900 bg-primary-50/50 dark:bg-primary-900/20 shadow-sm'
                            : 'border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                        }`}
                      >
                        <div className="flex justify-between items-center mb-1.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-black text-sm ${
                                isActive ? 'text-primary-900 dark:text-primary-400' : 'text-gray-900 dark:text-gray-100'
                              }`}
                            >
                              {voice.name}
                            </span>
                            <span className="text-[11px] font-medium text-gray-400">• {voice.tone}</span>
                            {isActive && <Check size={14} className="text-primary-900 dark:text-primary-400" />}
                          </div>
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              voice.gender === 'Nam'
                                ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'
                                : 'bg-pink-100 dark:bg-pink-900/30 text-pink-700 dark:text-pink-400'
                            }`}
                          >
                            {voice.gender.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">{voice.description}</p>
                      </button>
                    );
                  })}
                </div>

                {speechMode === 'dialogue' && (
                  <div className="mt-6 pt-5 border-t border-gray-100 dark:border-gray-800">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-2.5">
                      {copy.speakerB} ({speakerB})
                    </label>
                    <select
                      value={secondVoice}
                      onChange={(e) => setSecondVoice(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-800 dark:text-gray-100 outline-none focus:ring-2 focus:ring-primary-600"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v.name} value={v.name}>
                          {v.name} ({v.gender} • {v.tone})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {audioUrl && (
                <div className="bg-primary-900 text-white p-8 rounded-[2rem] shadow-2xl animate-fade-in">
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <h3 className="text-[11px] font-black text-primary-200 uppercase tracking-widest">
                      {t.labels.audioOutput}
                    </h3>
                    {wasCached && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-white/15 px-2.5 py-1 rounded-full text-white">
                        <Database size={11} />
                        {copy.cacheHit}
                      </span>
                    )}
                  </div>
                  <div className="space-y-5">
                    <audio controls src={audioUrl} className="w-full h-11 invert brightness-150" autoPlay />
                    <a
                      href={audioUrl}
                      download={`VPTX-AI-Audio-${Date.now()}.wav`}
                      className="flex items-center justify-center gap-2.5 w-full py-4 bg-white text-primary-900 rounded-2xl text-xs font-black uppercase tracking-wider hover:scale-[1.02] active:scale-95 transition-all shadow-lg"
                    >
                      <Download size={18} />
                      <span>{t.labels.downloadBtn.toUpperCase()} (WAV)</span>
                    </a>
                    {lastModel && (
                      <p className="text-center text-[10px] text-primary-200/80 font-mono">{lastModel}</p>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="card-premium p-7 rounded-[2rem] space-y-6">
              <div>
                <h3 className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-2.5">
                  <SlidersHorizontal size={18} className="text-primary-900 dark:text-primary-400" />
                  {copy.browserVoices}
                </h3>

                <label className="flex items-center gap-2 text-xs font-bold text-gray-600 dark:text-gray-300 mb-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showAllBrowserVoices}
                    onChange={(e) => setShowAllBrowserVoices(e.target.checked)}
                    className="rounded border-gray-300 text-primary-900 focus:ring-primary-600"
                  />
                  <span>{copy.showAllVoices} ({browserVoices.length})</span>
                </label>

                {filteredBrowserVoices.length > 0 ? (
                  <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-2 custom-scrollbar">
                    {filteredBrowserVoices.map((voice) => {
                      const active = selectedBrowserVoiceURI === voice.voiceURI;
                      return (
                        <button
                          key={voice.voiceURI}
                          onClick={() => setSelectedBrowserVoiceURI(voice.voiceURI)}
                          className={`w-full p-3.5 rounded-2xl border-2 text-left transition-all ${
                            active
                              ? 'border-primary-900 bg-primary-50/50 dark:bg-primary-900/20'
                              : 'border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-black truncate ${
                                active ? 'text-primary-900 dark:text-primary-400' : 'text-gray-800 dark:text-gray-100'
                              }`}
                            >
                              {voice.name}
                            </span>
                            <span className="text-[10px] font-mono text-gray-400 shrink-0">{voice.lang}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 p-4 rounded-2xl leading-relaxed">
                    {copy.noBrowserVoices}
                  </p>
                )}
              </div>

              <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1.5">
                    <span>{copy.rateLabel}</span>
                    <span>{speechRate.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={speechRate}
                    onChange={(e) => setSpeechRate(Number(e.target.value))}
                    className="w-full accent-primary-900"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-bold text-gray-600 dark:text-gray-300 mb-1.5">
                    <span>{copy.pitchLabel}</span>
                    <span>{speechPitch.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.1}
                    value={speechPitch}
                    onChange={(e) => setSpeechPitch(Number(e.target.value))}
                    className="w-full accent-primary-900"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-primary-50/50 dark:bg-primary-900/15 border border-primary-100 dark:border-primary-800/40 flex gap-3">
                <Info size={18} className="text-primary-700 dark:text-primary-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-gray-600 dark:text-gray-300 leading-relaxed">{copy.browserTip}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TextToAudio;
