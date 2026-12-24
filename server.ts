import express from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config({ path: '.env.local' });
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (Boolean(process.env.K_SERVICE) && !String(process.env.K_SERVICE).startsWith('ais-dev-'));

// Build server-side API key pool from environment variables (never exposed to client)
function loadGeminiApiKeys(): string[] {
  const candidates: string[] = [];

  if (process.env.GEMINI_API_KEY) {
    candidates.push(process.env.GEMINI_API_KEY);
  }

  const backupEnvNames = Object.keys(process.env)
    .filter((k) => k.startsWith('GEMINI_API_KEY_BACKUP'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  for (const name of backupEnvNames) {
    if (process.env[name]) {
      candidates.push(process.env[name] as string);
    }
  }

  if (process.env.GEMINI_API_KEYS) {
    const splitKeys = process.env.GEMINI_API_KEYS.split(/[,;\n\r]+/);
    candidates.push(...splitKeys);
  }

  const seen = new Set<string>();
  const uniqueKeys: string[] = [];
  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      uniqueKeys.push(trimmed);
    }
  }
  return uniqueKeys;
}

const GEMINI_API_KEYS = loadGeminiApiKeys();
const keyIds = GEMINI_API_KEYS.map((k) => crypto.createHash('sha256').update(k).digest('hex').slice(0, 12));
const keyCooldownUntil = new Map<string, number>();

const clientPool = GEMINI_API_KEYS.map((apiKey, idx) => ({
  id: keyIds[idx],
  ai: new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  }),
  audioAi: new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  }),
}));

function hasConfiguredApiKey(): boolean {
  return clientPool.length > 0;
}

function getOrderedClients() {
  const now = Date.now();
  const ready = clientPool.filter((entry) => (keyCooldownUntil.get(entry.id) || 0) <= now);
  const cooling = clientPool
    .filter((entry) => (keyCooldownUntil.get(entry.id) || 0) > now)
    .sort((a, b) => (keyCooldownUntil.get(a.id) || 0) - (keyCooldownUntil.get(b.id) || 0));
  return [...ready, ...cooling];
}

// Simple bounded in-memory TTS cache to avoid duplicate API calls for identical inputs
const TTS_CACHE_LIMIT = 40;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string; model: string }>();

function setTtsCache(key: string, value: { audioBase64: string; mimeType: string; model: string }) {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  }
  ttsCache.set(key, value);
  if (ttsCache.size > TTS_CACHE_LIMIT) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
}

function getErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { status?: number; statusCode?: number; code?: number };
  return e.status ?? e.statusCode ?? e.code;
}

function isKeyFailoverError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (status === 429 || status === 403) return true;
  if (status === 400 && (message.includes('api_key_invalid') || message.includes('api key'))) return true;
  return (
    message.includes('resource_exhausted') ||
    message.includes('quota') ||
    message.includes('rate limit') ||
    message.includes('api_key_invalid') ||
    message.includes('permission_denied')
  );
}

function getFailoverCooldownMs(err: unknown): number {
  const status = getErrorStatus(err);
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (status === 403 || message.includes('api_key_invalid') || message.includes('permission_denied')) {
    return 10 * 60 * 1000;
  }
  if (message.includes('quota') || message.includes('resource_exhausted')) {
    return 5 * 60 * 1000;
  }
  return 60 * 1000;
}

function isRetryableTransientError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    message.includes('503') ||
    message.includes('unavailable') ||
    message.includes('overloaded') ||
    message.includes('timeout') ||
    message.includes('temporarily')
  );
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts || !isRetryableTransientError(err)) {
        throw err;
      }
      const delayMs = Math.min(800 * Math.pow(2, attempt - 1), 4000);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function runWithKeyFailover<T>(
  fn: (entry: (typeof clientPool)[number]) => Promise<T>
): Promise<T> {
  const ordered = getOrderedClients();
  if (ordered.length === 0) {
    const err = new Error('Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets.') as Error & { status?: number };
    err.status = 400;
    throw err;
  }

  let lastError: unknown;
  for (let i = 0; i < ordered.length; i++) {
    const entry = ordered[i];
    try {
      return await withRetry(() => fn(entry), 3);
    } catch (err) {
      lastError = err;
      if (isKeyFailoverError(err)) {
        keyCooldownUntil.set(entry.id, Date.now() + getFailoverCooldownMs(err));
        if (i < ordered.length - 1) {
          continue;
        }
      }
      throw err;
    }
  }
  throw lastError;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error.';
  const status = getErrorStatus(err) || 500;
  const lower = rawMessage.toLowerCase();

  if (status === 503 || lower.includes('unavailable') || lower.includes('overloaded')) {
    return {
      status: 503,
      message: 'Hệ thống AI đang quá tải tạm thời (503). Đã tự động thử lại nhưng chưa thành công, vui lòng thử lại sau ít phút.',
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        clientPool.length > 1
          ? `Tất cả ${clientPool.length} API Key đã chạm giới hạn lượt gọi (429). Bạn có thể bổ sung thêm key dự phòng (GEMINI_API_KEY_BACKUP hoặc GEMINI_API_KEYS) trong Settings > Secrets, hoặc dùng giọng Trình duyệt miễn phí.`
          : 'Đã chạm giới hạn lượt gọi API tạm thời (429). Bạn có thể thêm key dự phòng (GEMINI_API_KEY_BACKUP hoặc GEMINI_API_KEYS) trong Settings > Secrets để tự động chuyển khi hết hạn mức, hoặc chuyển sang giọng Trình duyệt miễn phí.',
    };
  }
  if (status === 400 && (lower.includes('api_key_invalid') || lower.includes('api key'))) {
    return {
      status: 400,
      message: 'API Key chưa hợp lệ. Vui lòng kiểm tra trong mục Settings > Secrets.',
    };
  }
  if (status === 403 || lower.includes('permission_denied')) {
    return {
      status: 403,
      message: 'Không có quyền truy cập dịch vụ AI. Vui lòng kiểm tra API Key trong Settings > Secrets.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function mapLanguageCode(lang?: string): string {
  switch (lang) {
    case 'vi':
      return 'vi-VN';
    case 'id':
      return 'id-ID';
    case 'en':
    default:
      return 'en-US';
  }
}

interface DialogueLine {
  speaker: string;
  text: string;
}

function parseDialogueScript(script: string, speakerAName: string, speakerBName: string): DialogueLine[] {
  const rawLines = script
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const lines: DialogueLine[] = [];
  for (const line of rawLines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0 && colonIdx <= 30) {
      const potentialSpeaker = line.slice(0, colonIdx).trim();
      const spokenText = line.slice(colonIdx + 1).trim();
      if (spokenText) {
        lines.push({ speaker: potentialSpeaker, text: spokenText });
        continue;
      }
    }
    const fallbackSpeaker = lines.length % 2 === 0 ? speakerAName : speakerBName;
    lines.push({ speaker: fallbackSpeaker, text: line });
  }
  return lines;
}

function resolveTtsError(res: express.Response, err: unknown) {
  const { status, message } = formatApiError(err);
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    const e = err as { status?: number; statusCode?: number; type?: string };
    if (e && (e.status === 413 || e.statusCode === 413 || e.type === 'entity.too.large')) {
      res.status(413).json({
        error: 'Dung lượng file gửi lên quá lớn (413). Vui lòng tải lại trang để dùng chế độ tự động chia nhỏ âm thanh.',
      });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    try {
      const { base64Audio, mimeType, prompt, mode = 'full', lang = 'vi', startOffsetSec = 0 } = req.body ?? {};
      if (!base64Audio || typeof base64Audio !== 'string') {
        res.status(400).json({ error: 'Thiếu dữ liệu âm thanh.' });
        return;
      }
      if (!hasConfiguredApiKey()) {
        res.status(400).json({ error: 'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets.' });
        return;
      }

      const langName = lang === 'en' ? 'English' : lang === 'id' ? 'Indonesian' : 'Vietnamese';
      const offsetNum = Number.isFinite(Number(startOffsetSec)) ? Math.max(0, Math.floor(Number(startOffsetSec))) : 0;
      const offsetMins = Math.floor(offsetNum / 60);
      const offsetSecs = offsetNum % 60;
      const offsetLabel = `${offsetMins.toString().padStart(2, '0')}:${offsetSecs.toString().padStart(2, '0')}`;

      const defaultPrompt =
        mode === 'timestamps'
          ? `Transcribe this audio accurately in ${langName}. Add clear [MM:SS] timestamps at the start of each paragraph or speaker turn (offset timestamps starting from [${offsetLabel}]) and label speakers if multiple people speak (e.g., Speaker 1, Speaker 2).`
          : mode === 'summary'
          ? `Listen to this audio carefully and produce a concise, structured summary in ${langName} with these sections:\n1. Overview\n2. Key Discussion Points (bullet list)\n3. Decisions Made\n4. Action Items (who does what, if mentioned)\n5. Full clean transcript summary.`
          : `Transcribe this audio accurately and faithfully in ${langName} with proper punctuation and natural paragraph breaks.`;

      const instruction =
        typeof prompt === 'string' && prompt.trim() ? prompt.trim() : defaultPrompt;

      const normalizedMime = typeof mimeType === 'string' && mimeType.trim() ? mimeType.trim() : 'audio/webm';
      const isVideo = normalizedMime.startsWith('video/');

      const interaction = await runWithKeyFailover(({ audioAi }) =>
        audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: isVideo ? 'video' : 'audio',
              data: base64Audio,
              mime_type: normalizedMime,
            },
            {
              type: 'text',
              text: instruction,
            },
          ],
          store: false,
        })
      );

      res.json({ text: interaction.output_text || 'Không thể tạo bản chép lời.' });
    } catch (err) {
      console.error('Transcription API error:', err);
      resolveTtsError(res, err);
    }
  });

  app.post('/api/gemini/summarize', async (req, res) => {
    try {
      const { text, lang = 'vi' } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Vui lòng cung cấp nội dung văn bản.' });
        return;
      }
      if (!hasConfiguredApiKey()) {
        res.status(400).json({ error: 'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets.' });
        return;
      }

      const langName = lang === 'en' ? 'English' : lang === 'id' ? 'Indonesian' : 'Vietnamese';
      const interaction = await runWithKeyFailover(({ ai }) =>
        ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: `You are an executive assistant. Write crisp, well-structured meeting minutes in ${langName} using clean Markdown headings and bullet lists. Include: Overview, Key Points, Decisions, and Action Items (with owner/deadline if mentioned).`,
          input: text.trim(),
          store: false,
        })
      );

      res.json({ text: interaction.output_text || '' });
    } catch (err) {
      console.error('Summarize API error:', err);
      resolveTtsError(res, err);
    }
  });

  app.post('/api/gemini/tts', async (req, res) => {
    try {
      const {
        text,
        voiceName = 'Puck',
        secondVoiceName = 'Kore',
        speakerA = 'Minh',
        speakerB = 'Lan',
        language = 'vi',
        style = '',
        mode = 'single',
        quality = 'lite',
      } = req.body ?? {};

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Vui lòng nhập nội dung văn bản.' });
        return;
      }
      if (!hasConfiguredApiKey()) {
        res.status(400).json({ error: 'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets.' });
        return;
      }

      const trimmedText = text.trim();
      const useFlashModel = mode === 'dialogue' || quality === 'expressive';
      const model = useFlashModel ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';
      const langCode = mapLanguageCode(language);
      const styleText = typeof style === 'string' ? style.trim() : '';

      const cacheKey = crypto
        .createHash('sha256')
        .update(JSON.stringify({ model, mode, voiceName, secondVoiceName, speakerA, speakerB, langCode, styleText, trimmedText }))
        .digest('hex');

      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      if (mode === 'dialogue') {
        const parsedLines = parseDialogueScript(
          trimmedText,
          String(speakerA || 'Speaker A').trim(),
          String(speakerB || 'Speaker B').trim()
        );
        const uniqueSpeakers = Array.from(new Set(parsedLines.map((l) => l.speaker)));
        const firstSpeaker = uniqueSpeakers[0] || String(speakerA || 'Speaker A');
        const secondSpeaker = uniqueSpeakers[1] || String(speakerB || 'Speaker B');

        const inputBlocks = parsedLines.map((line) => ({
          type: 'text' as const,
          text: `${line.speaker}: ${line.text}`,
          annotations: [
            {
              type: 'speech_metadata' as const,
              speaker: line.speaker,
              ...(styleText ? { style: styleText } : {}),
            },
          ],
        }));

        const speakerConfigs = uniqueSpeakers.slice(0, 2).map((speaker, idx) => ({
          speaker,
          voice: idx === 0 ? String(voiceName) : String(secondVoiceName),
        }));

        if (speakerConfigs.length === 1) {
          speakerConfigs.push({
            speaker: secondSpeaker === firstSpeaker ? `${firstSpeaker}_2` : secondSpeaker,
            voice: String(secondVoiceName),
          });
        }

        const interaction = await runWithKeyFailover(({ audioAi }) =>
          audioAi.interactions.create({
            model: 'gemini-3.8-flash-tts',
            input: inputBlocks,
            response_format: { type: 'audio' },
            generation_config: {
              speech_config: {
                speakers: speakerConfigs,
              },
            },
            store: false,
          })
        );

        const audio = interaction.output_audio;
        if (!audio?.data) {
          res.status(502).json({ error: 'Không nhận được dữ liệu âm thanh từ AI.' });
          return;
        }

        const payload = {
          audioBase64: audio.data,
          mimeType: audio.mime_type || 'audio/wav',
          model: 'gemini-3.8-flash-tts',
        };
        setTtsCache(cacheKey, payload);
        res.json({ ...payload, cached: false });
        return;
      }

      const singleInput = styleText
        ? [
            {
              type: 'text' as const,
              text: trimmedText,
              annotations: [
                {
                  type: 'speech_metadata' as const,
                  style: styleText,
                },
              ],
            },
          ]
        : trimmedText;

      const interaction = await runWithKeyFailover(({ audioAi }) =>
        audioAi.interactions.create({
          model,
          input: singleInput,
          response_format: { type: 'audio' },
          generation_config: {
            speech_config: [
              {
                language: langCode,
                voice: String(voiceName),
              },
            ],
          },
          store: false,
        })
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Không nhận được dữ liệu âm thanh từ AI.' });
        return;
      }

      const payload = {
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
        model,
      };
      setTtsCache(cacheKey, payload);
      res.json({ ...payload, cached: false });
    } catch (err) {
      console.error('TTS API error:', err);
      resolveTtsError(res, err);
    }
  });

  app.post('/api/gemini/analyze-document', async (req, res) => {
    try {
      const { base64Data, mimeType, targetFormat, lang = 'vi' } = req.body ?? {};
      if (!base64Data || typeof base64Data !== 'string') {
        res.status(400).json({ error: 'Thiếu dữ liệu tài liệu.' });
        return;
      }
      if (!hasConfiguredApiKey()) {
        res.status(400).json({ error: 'Chưa cấu hình GEMINI_API_KEY trong Settings > Secrets.' });
        return;
      }

      const langName = lang === 'en' ? 'English' : lang === 'id' ? 'Indonesian' : 'Vietnamese';
      const normalizedMime = typeof mimeType === 'string' && mimeType.trim() ? mimeType.trim() : 'application/pdf';
      const isImage = normalizedMime.startsWith('image/');
      const prompt =
        targetFormat === 'excel'
          ? `Extract all tabular data faithfully and output clean HTML tables only (table, thead, tbody, tr, th, td tags) suitable for Excel import. Preserve original language and headers.`
          : targetFormat === 'word'
          ? `Recreate this document faithfully as clean semantic HTML (h1, h2, p, ul, ol, table) preserving layout, tables, and wording suitable for Word.`
          : `Create a clear, structured PowerPoint slide outline in ${langName} based on this document, formatted in clean Markdown with one section per slide (## Slide 1: ...).`;

      const interaction = await runWithKeyFailover(({ ai }) =>
        ai.interactions.create({
          model: 'gemini-helium',
          input: [
            {
              type: isImage ? 'image' : 'document',
              mime_type: normalizedMime,
              data: base64Data,
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          store: false,
        })
      );

      const cleaned = (interaction.output_text || '').replace(/```html/gi, '').replace(/```markdown/gi, '').replace(/```/g, '').trim();
      res.json({ text: cleaned });
    } catch (err) {
      console.error('Document analysis API error:', err);
      resolveTtsError(res, err);
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(path.join(distPath, 'index.html'));

  const mountStatic = () => {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api/')) {
        res.sendFile(path.join(distPath, 'index.html'));
        return;
      }
      next();
    });
  };

  if (isProduction && hasDist) {
    mountStatic();
  } else {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (err) {
      if (hasDist) {
        mountStatic();
      } else {
        throw err;
      }
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
