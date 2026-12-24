import { addWavHeader } from './audioUtils';

export interface AudioChunk {
  index: number;
  total: number;
  startSec: number;
  durationSec: number;
  blob: Blob;
  mimeType: string;
}

export const DIRECT_UPLOAD_LIMIT_BYTES = 16 * 1024 * 1024;
const TARGET_SAMPLE_RATE = 16000;
const CHUNK_DURATION_SEC = 210;

export const normalizeAudioMimeType = (file: File | Blob): string => {
  const raw = (file.type || '').toLowerCase();
  const name = file instanceof File ? file.name.toLowerCase() : '';
  if (raw === 'audio/x-m4a' || name.endsWith('.m4a')) return 'audio/mp4';
  if (raw === 'audio/x-wav' || name.endsWith('.wav')) return 'audio/wav';
  if (name.endsWith('.mp3')) return 'audio/mp3';
  if (name.endsWith('.ogg')) return 'audio/ogg';
  if (name.endsWith('.flac')) return 'audio/flac';
  if (raw) return raw;
  return 'audio/webm';
};

function encodeChunkToWav(
  audioBuffer: AudioBuffer,
  startSec: number,
  endSec: number
): Blob {
  const srcRate = audioBuffer.sampleRate;
  const numChannels = audioBuffer.numberOfChannels;
  const srcStart = Math.max(0, Math.floor(startSec * srcRate));
  const srcEnd = Math.min(audioBuffer.length, Math.floor(endSec * srcRate));
  const srcLength = Math.max(1, srcEnd - srcStart);

  const ratio = srcRate / TARGET_SAMPLE_RATE;
  const outLength = Math.max(1, Math.floor(srcLength / ratio));
  const pcmBytes = new Uint8Array(outLength * 2);
  const pcmView = new DataView(pcmBytes.buffer);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(audioBuffer.getChannelData(c));
  }

  for (let i = 0; i < outLength; i++) {
    const srcPos = srcStart + i * ratio;
    const idx0 = Math.floor(srcPos);
    const idx1 = Math.min(srcEnd - 1, idx0 + 1);
    const frac = srcPos - idx0;

    let sample = 0;
    for (let c = 0; c < numChannels; c++) {
      const ch = channels[c];
      const v0 = ch[idx0] ?? 0;
      const v1 = ch[idx1] ?? v0;
      sample += v0 + (v1 - v0) * frac;
    }
    sample /= numChannels;

    const clamped = Math.max(-1, Math.min(1, sample));
    const int16 = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    pcmView.setInt16(i * 2, int16, true);
  }

  const wavBuffer = addWavHeader(pcmBytes, TARGET_SAMPLE_RATE, 1, 16);
  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export const formatTimestampOffset = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export async function prepareAudioChunks(source: File | Blob): Promise<AudioChunk[]> {
  if (source.size <= DIRECT_UPLOAD_LIMIT_BYTES) {
    return [
      {
        index: 0,
        total: 1,
        startSec: 0,
        durationSec: 0,
        blob: source,
        mimeType: normalizeAudioMimeType(source),
      },
    ];
  }

  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Trình duyệt không hỗ trợ tách file âm thanh lớn. Vui lòng nén file dưới 16 MB hoặc dùng Chrome/Edge.');
  }

  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await source.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const totalDuration = audioBuffer.duration;
    const totalChunks = Math.max(1, Math.ceil(totalDuration / CHUNK_DURATION_SEC));

    const chunks: AudioChunk[] = [];
    for (let i = 0; i < totalChunks; i++) {
      const startSec = i * CHUNK_DURATION_SEC;
      const endSec = Math.min(totalDuration, startSec + CHUNK_DURATION_SEC);
      const wavBlob = encodeChunkToWav(audioBuffer, startSec, endSec);
      chunks.push({
        index: i,
        total: totalChunks,
        startSec,
        durationSec: endSec - startSec,
        blob: wavBlob,
        mimeType: 'audio/wav',
      });
    }
    return chunks;
  } finally {
    await ctx.close().catch(() => {});
  }
}
