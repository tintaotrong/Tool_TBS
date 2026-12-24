
import React, { useState } from 'react';
import OcrScanner from './OcrScanner';
import ObjectCounter from './ObjectCounter';
import { UILang, TRANSLATIONS } from '../types';

const ScanTab: React.FC<{ lang: UILang; active: boolean }> = ({ lang, active }) => {
  const [mode, setMode] = useState<'text' | 'count'>('text');
  const t = TRANSLATIONS[lang];

  return (
    <div className="max-w-screen-xl mx-auto space-y-4">
      <div className="inline-flex p-1 rounded-xl bg-gray-200/60 dark:bg-gray-800/60">
        {(['text', 'count'] as const).map(m => (
          <button
            key={m}
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className={`px-5 h-10 rounded-lg text-sm font-bold ${mode === m ? 'bg-primary-900 text-white shadow' : 'text-gray-600 dark:text-gray-300'}`}
          >
            {m === 'text' ? t.labels.modeText : t.labels.modeCount}
          </button>
        ))}
      </div>
      {/* Both stay mounted so switching keeps files and results */}
      <div hidden={mode !== 'text'}><OcrScanner lang={lang} active={active && mode === 'text'} /></div>
      <div hidden={mode !== 'count'}><ObjectCounter lang={lang} /></div>
    </div>
  );
};

export default ScanTab;
