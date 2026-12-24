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

const parseJsonResponse = async (response: Response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 413 && !data?.error) {
      throw new Error('Dung lượng file gửi lên quá lớn (413). Vui lòng thử nén hoặc chia nhỏ file.');
    }
    if (response.status === 405 && !data?.error) {
      throw new Error(
        'Máy chủ API không hoạt động trên bản lưu trữ tĩnh (405). Nếu bạn đang mở trên GitHub Pages, hãy dùng đường dẫn ứng dụng trên Cloud Run / AI Studio hoặc xuất bản lại (Publish) bản mới nhất.'
      );
    }
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data;
};

export const transcribeAudio = async (
  base64Audio: string,
  mimeType: string,
  options?: { prompt?: string; mode?: TranscribeMode; lang?: string; startOffsetSec?: number }
): Promise<string> => {
  const response = await fetch('/api/gemini/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      base64Audio,
      mimeType,
      prompt: options?.prompt,
      mode: options?.mode || 'full',
      lang: options?.lang || 'vi',
      startOffsetSec: options?.startOffsetSec || 0,
    }),
  });
  const data = await parseJsonResponse(response);
  return data.text || 'Không thể tạo bản chép lời.';
};

export const summarizeText = async (text: string, lang: string = 'vi'): Promise<string> => {
  const response = await fetch('/api/gemini/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang }),
  });
  const data = await parseJsonResponse(response);
  return data.text || '';
};

export const generateSpeech = async (options: SpeechRequestOptions): Promise<SpeechResult> => {
  const response = await fetch('/api/gemini/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
  const data = await parseJsonResponse(response);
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
  const response = await fetch('/api/gemini/analyze-document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base64Data, mimeType, targetFormat, lang }),
  });
  const data = await parseJsonResponse(response);
  return data.text || '';
};
