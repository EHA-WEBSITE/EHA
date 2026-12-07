import {apiFetch, safeReadJson} from './apiClient';

export interface AudioChunkPayload {
  index: number;
  total: number;
  startSec: number;
  endSec: number;
  mimeType: string;
  base64?: string;
  serverSessionId?: string;
  serverSegmentName?: string;
}

export interface PreparedAudioPlan {
  strategy: 'client' | 'server_session';
  sessionId?: string;
  chunks: AudioChunkPayload[];
  totalDurationSec?: number;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function encodeMono16kWav(samples: Float32Array, sourceRate: number): Uint8Array {
  const targetRate = 16000;
  const ratio = sourceRate / targetRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let offset = 44;
  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(samples.length - 1, Math.floor(i * ratio));
    const s = Math.max(-1, Math.min(1, samples[srcIdx]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

async function prepareWavChunksFromFile(
  file: File,
  onProgress?: (label: string) => void
): Promise<PreparedAudioPlan | null> {
  const headerBuf = await file.slice(0, Math.min(file.size, 8192)).arrayBuffer();
  const view = new DataView(headerBuf);
  if (
    view.byteLength < 44 ||
    view.getUint32(0, false) !== 0x52494646 || // RIFF
    view.getUint32(8, false) !== 0x57415645 // WAVE
  ) {
    return null;
  }

  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = 16000;
  let bitsPerSample = 16;
  let dataOffset = 0;
  let dataSize = 0;

  let pos = 12;
  while (pos + 8 <= view.byteLength) {
    const chunkId = view.getUint32(pos, false);
    const chunkSize = view.getUint32(pos + 4, true);
    if (chunkId === 0x666d7420) {
      // "fmt "
      audioFormat = view.getUint16(pos + 8, true);
      numChannels = view.getUint16(pos + 10, true);
      sampleRate = view.getUint32(pos + 12, true);
      bitsPerSample = view.getUint16(pos + 22, true);
    } else if (chunkId === 0x64617461) {
      // "data"
      dataOffset = pos + 8;
      dataSize = chunkSize || Math.max(0, file.size - dataOffset);
      break;
    }
    pos += 8 + chunkSize + (chunkSize % 2);
  }

  // Only handle standard uncompressed PCM 16-bit WAV directly
  if (audioFormat !== 1 || bitsPerSample !== 16 || dataOffset <= 0 || sampleRate <= 0) {
    return null;
  }

  const effectiveDataBytes = Math.min(dataSize, file.size - dataOffset);
  const bytesPerSampleFrame = numChannels * 2;
  const bytesPerSecond = sampleRate * bytesPerSampleFrame;
  const totalDurationSec = effectiveDataBytes / bytesPerSecond;
  const chunkSec = 40; // 40s per chunk for fast progressive transcription
  const chunkBytesRaw = Math.floor(chunkSec * bytesPerSecond);
  const totalChunks = Math.max(1, Math.ceil(effectiveDataBytes / chunkBytesRaw));

  const chunks: AudioChunkPayload[] = [];
  for (let i = 0; i < totalChunks; i++) {
    const startByte = dataOffset + i * chunkBytesRaw;
    const endByte = Math.min(dataOffset + effectiveDataBytes, startByte + chunkBytesRaw);
    onProgress?.(`جاري تجهيز الجزء الصوتي ${i + 1} من ${totalChunks}...`);

    const rawSlice = await file.slice(startByte, endByte).arrayBuffer();
    const int16 = new Int16Array(rawSlice);
    const frameCount = Math.floor(int16.length / numChannels);
    const mono = new Float32Array(frameCount);

    if (numChannels === 1) {
      for (let f = 0; f < frameCount; f++) {
        mono[f] = int16[f] / 32768;
      }
    } else {
      for (let f = 0; f < frameCount; f++) {
        let sum = 0;
        for (let ch = 0; ch < numChannels; ch++) {
          sum += int16[f * numChannels + ch];
        }
        mono[f] = sum / (numChannels * 32768);
      }
    }

    const wavBytes = encodeMono16kWav(mono, sampleRate);
    chunks.push({
      index: i,
      total: totalChunks,
      startSec: Math.round(i * chunkSec),
      endSec: Math.round(Math.min(totalDurationSec, (i + 1) * chunkSec)),
      mimeType: 'audio/wav',
      base64: uint8ToBase64(wavBytes),
    });
  }

  return {
    strategy: 'client',
    chunks,
    totalDurationSec: Math.round(totalDurationSec),
  };
}

async function prepareMp3ChunksFromFile(
  file: File,
  onProgress?: (label: string) => void
): Promise<PreparedAudioPlan> {
  // Skip ID3v2 header at start if present
  let startOffset = 0;
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  if (head.length >= 10 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
    const tagSize =
      ((head[6] & 0x7f) << 21) |
      ((head[7] & 0x7f) << 14) |
      ((head[8] & 0x7f) << 7) |
      (head[9] & 0x7f);
    startOffset = Math.min(file.size, 10 + tagSize);
  }

  const targetChunkBytes = 4.5 * 1024 * 1024; // ~4.5 MB per MP3 chunk (safe base64 JSON payload)
  const boundaries: number[] = [startOffset];

  let cursor = startOffset + targetChunkBytes;
  while (cursor < file.size - 65536) {
    const probe = new Uint8Array(
      await file.slice(cursor, Math.min(file.size, cursor + 32768)).arrayBuffer()
    );
    let syncOffset = 0;
    for (let j = 0; j < probe.length - 1; j++) {
      if (probe[j] === 0xff && (probe[j + 1] & 0xe0) === 0xe0) {
        syncOffset = j;
        break;
      }
    }
    boundaries.push(cursor + syncOffset);
    cursor = cursor + syncOffset + targetChunkBytes;
  }
  boundaries.push(file.size);

  const totalChunks = boundaries.length - 1;
  const chunks: AudioChunkPayload[] = [];
  for (let i = 0; i < totalChunks; i++) {
    onProgress?.(`جاري تقسيم ملف MP3 (جزء ${i + 1} من ${totalChunks})...`);
    const bytes = new Uint8Array(
      await file.slice(boundaries[i], boundaries[i + 1]).arrayBuffer()
    );
    chunks.push({
      index: i,
      total: totalChunks,
      startSec: i * 240,
      endSec: (i + 1) * 240,
      mimeType: 'audio/mp3',
      base64: uint8ToBase64(bytes),
    });
  }

  return {
    strategy: 'client',
    chunks,
  };
}

async function prepareViaAudioContextDecode(
  file: File,
  onProgress?: (label: string) => void
): Promise<PreparedAudioPlan> {
  onProgress?.('جاري تحليل المسار الصوتي داخل المتصفح...');
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
  const ctx = new AudioCtx();
  const decoded = await ctx.decodeAudioData(arrayBuffer);
  await ctx.close();

  const totalDurationSec = decoded.duration;
  const chunkSec = 40; // 40-second slices for progressive transcription
  const totalChunks = Math.max(1, Math.ceil(totalDurationSec / chunkSec));
  const sampleRate = decoded.sampleRate;
  const numChannels = decoded.numberOfChannels;

  const chunks: AudioChunkPayload[] = [];
  for (let i = 0; i < totalChunks; i++) {
    onProgress?.(`جاري تجهيز الجزء الصوتي ${i + 1} من ${totalChunks}...`);
    const startSample = Math.floor(i * chunkSec * sampleRate);
    const endSample = Math.min(decoded.length, Math.floor((i + 1) * chunkSec * sampleRate));
    const len = Math.max(1, endSample - startSample);
    const mono = new Float32Array(len);

    for (let ch = 0; ch < numChannels; ch++) {
      const chData = decoded.getChannelData(ch);
      for (let s = 0; s < len; s++) {
        mono[s] += chData[startSample + s] / numChannels;
      }
    }

    const wavBytes = encodeMono16kWav(mono, sampleRate);
    chunks.push({
      index: i,
      total: totalChunks,
      startSec: Math.round(i * chunkSec),
      endSec: Math.round(Math.min(totalDurationSec, (i + 1) * chunkSec)),
      mimeType: 'audio/wav',
      base64: uint8ToBase64(wavBytes),
    });
  }

  return {
    strategy: 'client',
    chunks,
    totalDurationSec: Math.round(totalDurationSec),
  };
}

export async function uploadAudioToServerSession(
  file: File,
  onProgress?: (label: string, pct: number) => void
): Promise<{sessionId: string; fileName: string}> {
  if (!file || file.size <= 0) {
    throw new Error('الملف المختار فارغ أو تالف (٠ بايت). يرجى اختيار ملف صالح.');
  }

  const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  // Fast single-request upload only for files <= 20 MB (safely below Cloud Run 32 MB HTTP request ceiling)
  if (file.size <= 20 * 1024 * 1024) {
    onProgress?.('جاري رفع الملف للخادم مباشرة...', 25);
    try {
      const fullBuf = await file.arrayBuffer();
      const directRes = await apiFetch(
        `/api/audio-session/upload-full?sessionId=${encodeURIComponent(sessionId)}&fileName=${encodeURIComponent(file.name)}`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/octet-stream'},
          body: fullBuf,
        }
      );
      if (directRes.ok) {
        onProgress?.('تم رفع الملف بنجاح ويجري التجهيز...', 100);
        return {sessionId, fileName: file.name};
      }
    } catch {
      // fallback to chunked upload below
    }
  }

  // Parallel chunked streaming upload (4 MB chunks -> fast & safe under 32 MB proxy cap, unlimited total file size)
  const partSize = 4 * 1024 * 1024;
  const totalParts = Math.max(1, Math.ceil(file.size / partSize));
  let completedParts = 0;
  let preferB64 = false;

  const uploadSinglePart = async (partIdx: number) => {
    const start = partIdx * partSize;
    const end = Math.min(file.size, start + partSize);
    const sliceBuf = await file.slice(start, end).arrayBuffer();
    if (sliceBuf.byteLength === 0) {
      completedParts += 1;
      return;
    }

    let uploaded = false;
    let lastErrMsg = 'تعذر رفع جزء من الملف.';

    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const useB64 = preferB64 || attempt >= 2;
        let res: Response;
        if (useB64) {
          const sliceBytes = new Uint8Array(sliceBuf);
          res = await apiFetch('/api/audio-session/append-b64', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              sessionId,
              partIndex: partIdx,
              fileName: file.name,
              base64: uint8ToBase64(sliceBytes),
            }),
          });
        } else {
          res = await apiFetch(
            `/api/audio-session/append?sessionId=${encodeURIComponent(sessionId)}&partIndex=${partIdx}&fileName=${encodeURIComponent(file.name)}`,
            {
              method: 'POST',
              headers: {'Content-Type': 'application/octet-stream'},
              body: sliceBuf,
            }
          );
        }

        if (res.ok) {
          uploaded = true;
          break;
        }

        if (!useB64 && (res.status === 413 || res.status === 415 || res.status === 400)) {
          preferB64 = true;
        }

        const rawText = await res.text().catch(() => '');
        let parsedErr = '';
        if (rawText) {
          try {
            const parsed = JSON.parse(rawText) as {error?: string};
            parsedErr = parsed.error || '';
          } catch {
            parsedErr = rawText.slice(0, 140).trim();
          }
        }
        lastErrMsg = parsedErr || `تعذر رفع الجزء (${res.status}).`;

        if (res.status === 401 || res.status === 403) {
          break;
        }
      } catch (networkErr) {
        if (attempt >= 1) preferB64 = true;
        lastErrMsg = networkErr instanceof Error ? networkErr.message : lastErrMsg;
      }
      if (attempt < 5) {
        await new Promise((r) => setTimeout(r, Math.min(4000, 500 * (attempt + 1))));
      }
    }

    if (!uploaded) {
      throw new Error(lastErrMsg);
    }

    completedParts += 1;
    const pct = Math.min(99, Math.round((completedParts / totalParts) * 100));
    onProgress?.(`جاري رفع الملف للخادم (${pct}% · ${completedParts} من ${totalParts})...`, pct);
  };

  const concurrency = Math.min(3, totalParts);
  let nextIdx = 0;
  const workers = Array.from({length: concurrency}, async () => {
    while (true) {
      const idx = nextIdx;
      nextIdx += 1;
      if (idx >= totalParts) break;
      await uploadSinglePart(idx);
    }
  });
  await Promise.all(workers);

  onProgress?.('اكتمل الرفع وجاري المعالجة...', 100);
  return {sessionId, fileName: file.name};
}

async function prepareViaServerStreamUpload(
  file: File,
  onProgress?: (label: string) => void
): Promise<PreparedAudioPlan> {
  const {sessionId} = await uploadAudioToServerSession(file, (label) => onProgress?.(label));

  onProgress?.('جاري ضغط وتقسيم الصوت باستخدام المعالج السريع...');
  const splitRes = await apiFetch('/api/audio-session/split', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({sessionId, fileName: file.name}),
  });

  const splitData = await safeReadJson<{
    segments?: Array<{name: string; startSec: number; endSec: number}>;
    totalDurationSec?: number;
    error?: string;
  }>(splitRes);

  if (!splitRes.ok || !splitData.segments?.length) {
    throw new Error(splitData.error || 'تعذر تقسيم الملف الصوتي.');
  }

  return {
    strategy: 'server_session',
    sessionId,
    totalDurationSec: splitData.totalDurationSec,
    chunks: splitData.segments.map((seg, idx) => ({
      index: idx,
      total: splitData.segments!.length,
      startSec: seg.startSec,
      endSec: seg.endSec,
      mimeType: 'audio/mp3',
      serverSessionId: sessionId,
      serverSegmentName: seg.name,
    })),
  };
}

export async function prepareAudioForTranscription(
  file: File,
  onProgress?: (label: string) => void
): Promise<PreparedAudioPlan> {
  if (file.size <= 0) {
    throw new Error('الملف الصوتي المختار فارغ.');
  }

  const ext = file.name.toLowerCase().split('.').pop() || '';
  const isVideo = ['mp4', 'mov', 'mkv', 'avi'].includes(ext);

  // Fast direct path ONLY for genuinely small audio files <= 2.5 MB
  if (!isVideo && file.size <= 2.5 * 1024 * 1024) {
    onProgress?.('جاري تحضير الملف الصوتي...');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mimeMap: Record<string, string> = {
      mp3: 'audio/mp3',
      wav: 'audio/wav',
      m4a: 'audio/mp4',
      aac: 'audio/aac',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
      webm: 'audio/webm',
    };
    return {
      strategy: 'client',
      chunks: [
        {
          index: 0,
          total: 1,
          startSec: 0,
          endSec: 0,
          mimeType: mimeMap[ext] || file.type || 'audio/mp3',
          base64: uint8ToBase64(bytes),
        },
      ],
    };
  }

  // Zero-RAM streaming WAV slicer (supports up to 2 GB PCM WAV files in 80s slices)
  if (ext === 'wav') {
    const wavPlan = await prepareWavChunksFromFile(file, onProgress);
    if (wavPlan) return wavPlan;
  }

  // Prefer server ffmpeg 80s time-aligned splitting for MP3 > 2.5 MB so long low-bitrate lectures never exceed chunk duration
  if (ext === 'mp3') {
    try {
      return await prepareViaServerStreamUpload(file, onProgress);
    } catch {
      return prepareMp3ChunksFromFile(file, onProgress);
    }
  }

  // Browser AudioContext decode for medium files <= 220 MB
  if (!isVideo && file.size <= 220 * 1024 * 1024) {
    try {
      return await prepareViaAudioContextDecode(file, onProgress);
    } catch {
      // Fall through to universal server ffmpeg stream chunker
    }
  }

  // Universal streaming upload + ffmpeg segmentation (supports M4A, MP4, MOV, MKV, OGG, FLAC, WEBM up to 2 GB)
  return prepareViaServerStreamUpload(file, onProgress);
}
