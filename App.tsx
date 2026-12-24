import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Volume2,
  MonitorPlay,
  FileInput,
  Sparkles,
  Globe,
  ChevronDown,
  Settings,
  Moon,
  Sun,
  Palette,
  Image as ImageIcon,
  History,
} from 'lucide-react';
import AudioToText from './components/AudioToText';
import TextToAudio from './components/TextToAudio';
import ScreenRecorder from './components/ScreenRecorder';
import FileConverter from './components/FileConverter';
import HistoryDrawer from './components/HistoryDrawer';
import { getHistory } from './utils/historyUtils';
import { AppTab, UILang, TRANSLATIONS, ThemeColor, ThemeMode, BackgroundType } from './types';

const THEME_COLORS: Record<ThemeColor, { primary: string; rgb: string; shades: string[] }> = {
  green: { primary: '#154d3c', rgb: '21, 77, 60', shades: ['#f1f8f6', '#dcece7', '#bdd9d1', '#90bab0', '#649688', '#43786a', '#326055', '#284d44', '#223f38', '#154d3c'] },
  blue: { primary: '#1e3a8a', rgb: '30, 58, 138', shades: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a'] },
  red: { primary: '#7f1d1d', rgb: '127, 29, 29', shades: ['#fef2f2', '#fee2e2', '#fecaca', '#fca5a5', '#f87171', '#ef4444', '#dc2626', '#b91c1c', '#991b1b', '#7f1d1d'] },
  orange: { primary: '#7c2d12', rgb: '124, 45, 18', shades: ['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c', '#c2410c', '#9a3412', '#7c2d12'] },
  purple: { primary: '#581c87', rgb: '88, 28, 135', shades: ['#faf5ff', '#f3e8ff', '#e9d5ff', '#d8b4fe', '#c084fc', '#a855f7', '#9333ea', '#7e22ce', '#6b21a8', '#581c87'] },
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.AudioToText);
  const [lang, setLang] = useState<UILang>(() => {
    const saved = localStorage.getItem('ui_lang');
    return saved === 'en' || saved === 'id' || saved === 'vi' ? saved : 'vi';
  });
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyCount, setHistoryCount] = useState(0);

  const [themeColor, setThemeColor] = useState<ThemeColor>((localStorage.getItem('theme_color') as ThemeColor) || 'green');
  const [themeMode, setThemeMode] = useState<ThemeMode>((localStorage.getItem('theme_mode') as ThemeMode) || 'light');
  const [bgType, setBgType] = useState<BackgroundType>((localStorage.getItem('bg_type') as BackgroundType) || 'abstract');
  const [showSettings, setShowSettings] = useState(false);

  const settingsRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    localStorage.setItem('ui_lang', lang);
  }, [lang]);

  useEffect(() => {
    const syncCount = () => setHistoryCount(getHistory().length);
    syncCount();
    window.addEventListener('vptx-history-updated', syncCount);
    return () => window.removeEventListener('vptx-history-updated', syncCount);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target as Node)) {
        setShowSettings(false);
      }
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setShowLangMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const theme = THEME_COLORS[themeColor];

    theme.shades.forEach((color, i) => {
      root.style.setProperty(`--primary-${i === 0 ? 50 : i * 100}`, color);
    });
    root.style.setProperty('--primary-rgb', theme.rgb);
    root.style.setProperty('--primary-dark', theme.primary);

    if (themeMode === 'dark') {
      root.classList.add('dark');
      body.classList.remove('light');
      body.classList.add('dark');
    } else {
      root.classList.remove('dark');
      body.classList.remove('dark');
      body.classList.add('light');
    }

    localStorage.setItem('theme_color', themeColor);
    localStorage.setItem('theme_mode', themeMode);
    localStorage.setItem('bg_type', bgType);
  }, [themeColor, themeMode, bgType]);

  return (
    <div className="min-h-screen flex flex-col font-sans transition-colors duration-300">
      <div className={`bg-layer bg-${bgType}`}></div>

      <nav className="sticky top-0 z-50 mica border-b border-gray-200 dark:border-gray-800">
        <div className="max-w-screen-2xl mx-auto px-6 md:px-8 h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-primary-900 text-white flex items-center justify-center shadow-lg shadow-primary-900/20 border border-white/20">
              <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none" aria-hidden="true">
                <rect x="6" y="13" width="3.5" height="10" rx="1.75" fill="currentColor" opacity="0.85" />
                <rect x="12" y="8" width="3.5" height="20" rx="1.75" fill="currentColor" />
                <rect x="18" y="11" width="3.5" height="14" rx="1.75" fill="currentColor" opacity="0.9" />
                <rect x="24" y="6" width="3.5" height="24" rx="1.75" fill="currentColor" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-lg md:text-xl font-black tracking-tighter text-primary-900 leading-tight dark:text-primary-400">
                {t.title}
              </span>
              <span className="text-[10px] font-bold text-primary-600 tracking-widest mt-0.5 opacity-90 dark:text-primary-500">
                {t.subtitle}
              </span>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 p-1 bg-gray-200/40 dark:bg-gray-800/40 rounded-2xl">
            {[
              { id: AppTab.AudioToText, icon: <Mic size={18} />, label: t.tabs.stt },
              { id: AppTab.TextToAudio, icon: <Volume2 size={18} />, label: t.tabs.tts },
              { id: AppTab.ScreenRecord, icon: <MonitorPlay size={18} />, label: t.tabs.screen },
              { id: AppTab.Converter, icon: <FileInput size={18} />, label: t.tabs.converter },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-5 h-11 rounded-xl text-sm font-bold transition-all duration-300 flex items-center gap-2 ${
                  activeTab === item.id
                    ? 'bg-primary-900 text-white shadow-lg shadow-primary-900/10'
                    : 'text-gray-500 hover:text-primary-700 hover:bg-white/60 dark:hover:bg-gray-700/60'
                }`}
              >
                <span className={activeTab === item.id ? 'text-white' : 'text-gray-400'}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => setShowHistory(true)}
              className="relative p-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 transition-all hover:bg-gray-50 dark:hover:bg-gray-700 shadow-sm"
              aria-label="History"
            >
              <History size={20} />
              {historyCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary-900 text-white text-[10px] font-black flex items-center justify-center">
                  {historyCount}
                </span>
              )}
            </button>

            <div className="relative" ref={settingsRef}>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 transition-all hover:bg-gray-50 dark:hover:bg-gray-700 shadow-sm"
                aria-label={t.labels.themeSettings}
              >
                <Settings size={20} className={showSettings ? 'rotate-90 transition-transform' : 'transition-transform'} />
              </button>

              {showSettings && (
                <div className="absolute right-0 mt-3 w-80 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md rounded-3xl p-6 shadow-2xl border border-gray-100 dark:border-gray-800 animate-fade-in origin-top-right z-[70]">
                  <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-6">{t.labels.themeSettings}</h4>

                  <div className="space-y-6">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        {themeMode === 'light' ? <Sun size={12} /> : <Moon size={12} />} {t.labels.themeMode}
                      </label>
                      <div className="flex p-1 bg-gray-100 dark:bg-gray-800 rounded-xl">
                        <button
                          onClick={() => setThemeMode('light')}
                          className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${themeMode === 'light' ? 'bg-white text-primary-900 shadow-sm' : 'text-gray-400'}`}
                        >
                          {t.labels.light}
                        </button>
                        <button
                          onClick={() => setThemeMode('dark')}
                          className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${themeMode === 'dark' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-400'}`}
                        >
                          {t.labels.dark}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        <Palette size={12} /> {t.labels.themeColor}
                      </label>
                      <div className="flex gap-2.5">
                        {(['green', 'blue', 'red', 'orange', 'purple'] as ThemeColor[]).map((color) => (
                          <button
                            key={color}
                            onClick={() => setThemeColor(color)}
                            className={`w-8 h-8 rounded-full transition-all border-2 ${themeColor === color ? 'border-primary-900 scale-110 shadow-lg' : 'border-transparent scale-100'}`}
                            style={{ backgroundColor: THEME_COLORS[color].primary }}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                        <ImageIcon size={12} /> {t.labels.background}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['abstract', 'mesh', 'minimal', 'default'] as BackgroundType[]).map((bg) => (
                          <button
                            key={bg}
                            onClick={() => setBgType(bg)}
                            className={`py-2 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${bgType === bg ? 'bg-primary-900 text-white border-primary-900' : 'bg-gray-50 dark:bg-gray-800 text-gray-400 border-gray-100 dark:border-gray-700 hover:border-primary-200'}`}
                          >
                            {(t.labels as Record<string, string>)[`bg_${bg}`] || bg}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={langRef}>
              <button
                onClick={() => setShowLangMenu(!showLangMenu)}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-xs font-black transition-all hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-primary-200 shadow-sm"
              >
                <Globe size={16} className="text-primary-600" />
                <span className="uppercase">{lang}</span>
                <ChevronDown size={14} className={`transition-transform duration-300 ${showLangMenu ? 'rotate-180' : ''}`} />
              </button>

              {showLangMenu && (
                <div className="absolute right-0 mt-3 w-48 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md rounded-2xl p-2 shadow-2xl border border-gray-100 dark:border-gray-800 animate-fade-in origin-top-right z-[60]">
                  {[
                    { id: 'vi', label: 'Tiếng Việt', flag: '🇻🇳' },
                    { id: 'en', label: 'English', flag: '🇺🇸' },
                    { id: 'id', label: 'Bahasa Indo', flag: '🇮🇩' },
                  ].map((l) => (
                    <button
                      key={l.id}
                      onClick={() => {
                        setLang(l.id as UILang);
                        setShowLangMenu(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-colors ${
                        lang === l.id ? 'bg-primary-900 text-white' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800'
                      }`}
                    >
                      <span className="text-xl">{l.flag}</span>
                      <span>{l.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-grow w-full max-w-screen-2xl mx-auto px-6 md:px-8 py-10 md:py-16 pb-28 lg:pb-16 relative z-10">
        <div className="lg:hidden fixed bottom-6 left-6 right-6 z-50 mica rounded-[2.5rem] p-3 shadow-2xl flex justify-around items-center border border-white/50 dark:border-white/10 ring-1 ring-black/5">
          {[
            { id: AppTab.AudioToText, icon: <Mic size={24} /> },
            { id: AppTab.TextToAudio, icon: <Volume2 size={24} /> },
            { id: AppTab.ScreenRecord, icon: <MonitorPlay size={24} /> },
            { id: AppTab.Converter, icon: <FileInput size={24} /> },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-13 h-13 rounded-full flex items-center justify-center transition-all duration-300 ${
                activeTab === item.id ? 'bg-primary-900 text-white shadow-xl scale-110' : 'text-gray-400 hover:text-primary-600'
              }`}
            >
              {item.icon}
            </button>
          ))}
        </div>

        <div className="text-center mb-12 md:mb-14 animate-fade-in">
          <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-primary-50/60 dark:bg-primary-900/20 text-primary-900 dark:text-primary-400 text-[11px] font-black uppercase tracking-[0.22em] mb-6 border border-primary-100 dark:border-primary-800 shadow-sm">
            <Sparkles size={14} className="text-primary-500" /> AI Audio &amp; Document Suite
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-gray-900 dark:text-white mb-5 tracking-tight leading-[1.08]">
            {(t.labels as Record<string, string>)[`heroTitle_${activeTab}`]}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 max-w-3xl mx-auto text-base md:text-xl leading-relaxed font-normal opacity-90">
            {(t.labels as Record<string, string>)[`heroDesc_${activeTab}`]}
          </p>
        </div>

        <div className="w-full relative min-h-[540px]">
          {activeTab === AppTab.AudioToText && <AudioToText lang={lang} />}
          {activeTab === AppTab.TextToAudio && <TextToAudio lang={lang} />}
          {activeTab === AppTab.ScreenRecord && <ScreenRecorder lang={lang} />}
          {activeTab === AppTab.Converter && <FileConverter lang={lang} />}
        </div>
      </main>

      <footer className="py-10 border-t border-gray-100 dark:border-gray-800 bg-white/40 dark:bg-gray-900/40 backdrop-blur-sm text-center relative z-10">
        <p className="text-gray-400 dark:text-gray-500 text-[11px] font-black uppercase tracking-[0.4em] opacity-60">
          © 2027 DATACENTER VPTX • ADVANCED AI SYSTEMS
        </p>
      </footer>

      <HistoryDrawer open={showHistory} onClose={() => setShowHistory(false)} lang={lang} />
    </div>
  );
};

export default App;
