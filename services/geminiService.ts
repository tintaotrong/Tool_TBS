
import { GoogleGenAI, Modality, Type } from "@google/genai";
import { base64ToUint8Array, addWavHeader } from "../utils/audioUtils";

const getAI = () => {
  const customKey = localStorage.getItem('google_api_key');
  const apiKey = customKey || process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({ apiKey });
};

export type Stage = 'uploading' | 'processing' | 'retrying';

export interface ProcessOptions {
  signal?: AbortSignal;
  onStage?: (stage: Stage) => void;
  onText?: (textSoFar: string) => void;
}

export interface ProcessResult {
  text: string;
  truncated: boolean;
}

// Browsers report some types (e.g. .m4a) in ways Gemini does not accept
const MIME_BY_EXTENSION: Record<string, string> = {
  m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg',
  flac: 'audio/flac', webm: 'audio/webm', mp4: 'video/mp4', pdf: 'application/pdf',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
};

export const resolveMimeType = (file: Blob & { name?: string }): string => {
  if (file.type.startsWith('video/')) return file.type.split(';')[0];
  const extension = file.name?.split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[extension] || file.type.split(';')[0] || 'application/octet-stream';
};

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const onAbort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

const RETRY_DELAYS = [5000, 20000];

const withRetry = async <T>(task: () => Promise<T>, options: ProcessOptions): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error: any) {
      const retryable = [429, 500, 502, 503, 504].includes(error?.status);
      if (!retryable || attempt >= RETRY_DELAYS.length || options.signal?.aborted) throw error;
      options.onStage?.('retrying');
      await wait(RETRY_DELAYS[attempt], options.signal);
    }
  }
};

// Uploads through the Files API so large files are never turned into one huge base64 string
const processFile = async (file: Blob, mimeType: string, prompt: string, options: ProcessOptions, responseMimeType?: string): Promise<ProcessResult> => {
  const ai = getAI();
  const { signal, onStage, onText } = options;

  onStage?.('uploading');
  let uploaded = await withRetry(() => ai.files.upload({ file, config: { mimeType, abortSignal: signal } }), options);

  try {
    onStage?.('processing');
    while (uploaded.state === 'PROCESSING') {
      await wait(3000, signal);
      uploaded = await ai.files.get({ name: uploaded.name! });
    }
    if (uploaded.state === 'FAILED') throw new Error('FILE_FAILED');

    return await withRetry(async () => {
      onStage?.('processing');
      const stream = await ai.models.generateContentStream({
        model: 'gemini-3-flash-preview',
        contents: { parts: [{ fileData: { fileUri: uploaded.uri!, mimeType: uploaded.mimeType! } }, { text: prompt }] },
        config: { abortSignal: signal, responseMimeType },
      });
      let text = '';
      let finishReason = '';
      for await (const chunk of stream) {
        if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
        text += chunk.text ?? '';
        finishReason = chunk.candidates?.[0]?.finishReason ?? finishReason;
        onText?.(text);
      }
      if (!text) throw new Error('EMPTY_RESULT');
      return { text, truncated: finishReason === 'MAX_TOKENS' };
    }, options);
  } finally {
    // Best effort: Gemini also deletes uploads by itself after 48 hours
    ai.files.delete({ name: uploaded.name! }).catch(() => {});
  }
};

export const transcribeAudio = (file: Blob, options: ProcessOptions = {}): Promise<ProcessResult> =>
  processFile(file, resolveMimeType(file), 'Hãy chuyển âm thanh này thành văn bản một cách chính xác. Chỉ trả về nội dung nghe được, không thêm lời dẫn.', options);
export const generateSpeech = async (text: string, voiceName: string = 'Puck'): Promise<string> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    });
    const candidate = response.candidates?.[0];
    const audioPart = candidate?.content?.parts?.find(part => part.inlineData);
    const base64Audio = audioPart?.inlineData?.data;
    if (!base64Audio) throw new Error("Không nhận được dữ liệu âm thanh.");
    const pcmData = base64ToUint8Array(base64Audio);
    const wavBuffer = addWavHeader(pcmData, 24000, 1, 16);
    return URL.createObjectURL(new Blob([wavBuffer], { type: 'audio/wav' }));
  } catch (error) {
    console.error("TTS error:", error);
    throw error;
  }
};

export const analyzeDocument = async (file: Blob, targetFormat: 'word' | 'excel' | 'ppt', options: ProcessOptions = {}): Promise<ProcessResult> => {
  const prompt = targetFormat === 'excel' ? "Chuyển thành bảng HTML sạch cho Excel." :
                 targetFormat === 'word' ? "Tái tạo HTML cho Word." : "Tạo dàn ý slide PPT.";
  const result = await processFile(file, resolveMimeType(file), prompt, options);
  return { ...result, text: result.text.replace(/```html/g, "").replace(/```/g, "") };
};
export const extractText = (file: Blob, options: ProcessOptions = {}): Promise<ProcessResult> =>
  processFile(file, resolveMimeType(file), 'Trích xuất toàn bộ chữ trong tài liệu này, giữ nguyên ngôn ngữ, thứ tự đọc và xuống dòng. Mọi bảng phải viết dạng bảng Markdown (các cột ngăn bằng ký tự |), giữ đúng số cột và để trống ô không có dữ liệu, kể cả dòng tổng cộng. Phần ngoài bảng viết chữ thường, không dùng ký hiệu markdown khác. Chỉ trả về nội dung đọc được, không thêm lời dẫn.', options);

export const countObjects = (image: Blob, target: string, options: ProcessOptions = {}): Promise<ProcessResult> =>
  processFile(image, 'image/jpeg', `Point to every single "${target}" in the image, including partly hidden ones, going row by row so none is skipped or repeated. Answer as JSON: [{"point": [y, x]}] with coordinates normalized to 0-1000, one point at the centre of each item.`, options, 'application/json');

// Fixed: Added missing fetchNewsFeed implementation using Search Grounding and improved JSON extraction.
export const fetchNewsFeed = async (): Promise<any> => {
  try {
    const ai = getAI();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: "Tổng hợp 5 tin tức mới nhất về thị trường giày da, túi xách và kinh tế Việt Nam. Trả về định dạng JSON.",
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            articles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  trend: { type: Type.STRING },
                  title: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  source: { type: Type.STRING },
                  url: { type: Type.STRING },
                },
                required: ['category', 'trend', 'title', 'summary', 'source', 'url'],
              },
            },
            market_stats: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  value: { type: Type.STRING },
                  change: { type: Type.STRING },
                },
                required: ['label', 'value', 'change'],
              },
            },
          },
          required: ['articles', 'market_stats'],
        },
      },
    });

    let jsonStr = response.text || "{}";
    
    // Robust cleanup to ensure we only attempt to parse a JSON object,
    // as grounding tools might include conversational text or markdown.
    const startIdx = jsonStr.indexOf('{');
    const endIdx = jsonStr.lastIndexOf('}');
    if (startIdx !== -1 && endIdx !== -1) {
      jsonStr = jsonStr.substring(startIdx, endIdx + 1);
    }

    const data = JSON.parse(jsonStr);
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    
    return { data, sources };
  } catch (error) {
    console.error("News fetch error:", error);
    throw error;
  }
};
