import { base64ToUint8Array } from '../utils/audioUtils';

export type TranscribeMode = 'full' | 'timestamps' | 'summary';

export interface SpeechRequestOptions {
  text: string;
  voiceName?: string;
  secondVoiceName?: string;
  speakerA?: string;
  speakerB?: string;
  language?: string;
  style?: string;
  mode?: 'single' | 'dialogue';
  quality?: 'lite' | 'expressive';
}

export interface SpeechResult {
  url: string;
  model: string;
  cached: boolean;
}

const isStaticHost = (): boolean => {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host.endsWith('.pages.dev') || host.endsWith('.netlify.app');
};

const getSessionExpiredMessage = (statusLabel: string): string =>
  isStaticHost()
    ? `Máy chủ API không hoạt động trên bản lưu trữ tĩnh (${statusLabel}). Vui lòng mở bản ứng dụng trên Cloud Run / AI Studio để sử dụng.`
    : `Phiên xác thực hoặc cookie trình duyệt tạm thời bị hết hạn / chặn (${statusLabel}). Vui lòng tải lại trang (F5) hoặc nhấn "Mở trong tab mới" rồi thử lại.`;

const parseJsonResponse = async (response: Response) => {
  if (response.type === 'opaqueredirect' || (response.redirected && response.url.includes('__cookie_check'))) {
    throw new Error(getSessionExpiredMessage('302'));
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 413 && !data?.error) {
      throw new Error('Dung lượng file gửi lên quá lớn (413). Vui lòng thử nén hoặc chia nhỏ file.');
    }
    if (response.status === 405 && !data?.error) {
      throw new Error(getSessionExpiredMessage('405'));
    }
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data;
};

const postGeminiApi = async (url: string, body: Record<string, unknown>) => {
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseJsonResponse(response);
};

export const transcribeAudio = async (
  base64Audio: string,
  mimeType: string,
  options?: { prompt?: string; mode?: TranscribeMode; lang?: string; startOffsetSec?: number }
): Promise<string> => {
  const data = await postGeminiApi('/api/gemini/transcribe', {
    base64Audio,
    mimeType,
    prompt: options?.prompt,
    mode: options?.mode || 'full',
    lang: options?.lang || 'vi',
    startOffsetSec: options?.startOffsetSec || 0,
  });
  return data.text || 'Không thể tạo bản chép lời.';
};

export const summarizeText = async (text: string, lang: string = 'vi'): Promise<string> => {
  const data = await postGeminiApi('/api/gemini/summarize', { text, lang });
  return data.text || '';
};

export const generateSpeech = async (options: SpeechRequestOptions): Promise<SpeechResult> => {
  const data = await postGeminiApi('/api/gemini/tts', { ...options });
  if (!data.audioBase64) {
    throw new Error('Không nhận được dữ liệu âm thanh.');
  }
  const wavBytes = base64ToUint8Array(data.audioBase64);
  const blob = new Blob([wavBytes], { type: data.mimeType || 'audio/wav' });
  return {
    url: URL.createObjectURL(blob),
    model: data.model || 'gemini-3.8-flash-lite-tts',
    cached: Boolean(data.cached),
  };
};

export const analyzeDocument = async (
  base64Data: string,
  mimeType: string,
  targetFormat: 'word' | 'excel' | 'ppt',
  lang: string = 'vi'
): Promise<string> => {
  const data = await postGeminiApi('/api/gemini/analyze-document', {
    base64Data,
    mimeType,
    targetFormat,
    lang,
  });
  return data.text || '';
};
