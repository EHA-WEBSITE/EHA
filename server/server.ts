import type {MedicalSummaryData} from './src/utils/documentExporters';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import express from 'express';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {WebSocketServer, WebSocket, type RawData} from 'ws';
import {GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import type {Innertube} from 'youtubei.js';
import {EHA_INSTITUTION_IDS} from './src/data/ehaInstitutions.ts';
import {
  approveUserAccount,
  authenticateUser,
  claimInitialAdmin,
  countPendingUsers,
  createBackgroundJob,
  createCustomDhikr,
  createCustomFeature,
  createStudyScheduleSlot,
  createStudyTask,
  createUserAccount,
  deleteBackgroundJob,
  deleteCustomDhikr,
  deleteCustomFeature,
  deleteEhaDItem,
  deleteQuranProgress,
  deleteStudyScheduleImage,
  deleteStudyScheduleSlot,
  deleteStudyTask,
  deleteUserAccount,
  softDeleteUserAccount,
  ensureMeetingRoom,
  exportUsersVault,
  findUserByEmail,
  findUserById,
  getBackgroundJob,
  checkDatabaseConnection,
  getDefaultAdminEmailHint,
  getEhaDCountsByDepartment,
  getEhaDItemById,
  getPomodoroStats,
  getQuranBookmark,
  getSiteSettings,
  getStudyScheduleImage,
  getUserProfileStats,
  hasAdminConfigured,
  isAuthSecretConfigured,
  importGoogleSignupRequests,
  importUsersVault,
  isUserSubscriptionValid,
  listBackgroundJobs,
  listCustomAdhkar,
  listCustomFeatures,
  listEhaDItems,
  listMeetingMessages,
  listPendingUsersSummary,
  listQuranProgress,
  listStudySchedule,
  listStudyTasks,
  listUsersWithStats,
  loginWithVerifiedGoogle,
  logUserActivity,
  type PublicUser,
  recordPomodoroSession,
  regenerateRecoveryCode,
  registerPublicUser,
  rejectUserAccount,
  resetPasswordWithRecoveryCode,
  resolveSafeUploadPath,
  saveEhaDItem,
  saveMeetingMessage,
  saveQuranBookmark,
  saveSharedLectureFromFile,
  saveStudyScheduleImage,
  signAuthToken,
  toggleStudyTask,
  updateBackgroundJob,
  updateCustomDhikrCount,
  updateOwnProfile,
  updateSiteSettings,
  updateUserAccount,
  deleteSharedLecture,
  getSharedLectureById,
  listSharedLectures,
  saveSharedLecture,
  signMediaToken,
  upsertQuranProgress,
  verifyAuthToken,
  verifyMediaToken,
} from './server/ehaStore.ts';
import {
  containsArabicText,
  RESEARCH_SOURCE_LABELS,
  type ResearchArticle,
  type ResearchSourceId,
  searchScientificLiterature,
} from './server/pubmedService.ts';

const rawExecFileAsync = promisify(execFile);
/** Long-media limits. Overridable by env; defaults are very generous so big files just work. */
const LONG_MEDIA_TIMEOUT_MS = Math.max(5, Number(process.env.EHA_MEDIA_TIMEOUT_MIN) || 180) * 60_000;
const MAX_REMOTE_MEDIA_BYTES = Math.max(100, Number(process.env.EHA_MAX_REMOTE_MEDIA_MB) || 8192) * 1024 * 1024;
const MAX_VIDEO_SLIDES = Math.max(20, Number(process.env.EHA_MAX_VIDEO_SLIDES) || 400);
/** Low temperature + fixed seed: the same input should give (almost) the same output each time. */
const AI_TEMPERATURE = (() => {
  const v = Number(process.env.EHA_AI_TEMPERATURE);
  return Number.isFinite(v) && v >= 0 && v <= 2 ? v : 0.2;
})();
const AI_SEED = Number.isFinite(Number(process.env.EHA_AI_SEED)) ? Number(process.env.EHA_AI_SEED) : 1234;
const YTDLP_PATH = path.resolve(process.cwd(), 'bin', 'yt-dlp');
const execFileAsync = async (
  file: string,
  args: readonly string[],
  options?: {timeout?: number; maxBuffer?: number; env?: NodeJS.ProcessEnv}
): Promise<{stdout: string; stderr: string}> => {
  const opts = {
    encoding: 'utf8' as const,
    maxBuffer: 25 * 1024 * 1024,
    ...(options || {}),
  };
  // bin/yt-dlp is a python zipapp. Git/zip/export steps often drop its executable bit, which made
  // every direct call fail with EACCES (and the downloader silently fell back to weaker methods).
  // Running it through python3 works regardless of file permissions.
  if (file === YTDLP_PATH) {
    try {
      return await rawExecFileAsync(process.env.YTDLP_PYTHON || 'python3', [file, ...(args as string[])], opts);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT' && code !== 'EACCES') throw err;
      // python3 itself is missing: try the file directly as a last resort.
    }
  }
  return rawExecFileAsync(file, args as string[], opts);
};

/** Makes bin/yt-dlp executable and tries to update it (YouTube changes often). Never throws. */
async function prepareYtDlp(): Promise<void> {
  try {
    if (!fsSync.existsSync(YTDLP_PATH)) return;
    await fs.chmod(YTDLP_PATH, 0o755).catch(() => {});
    if ((process.env.EHA_YTDLP_AUTOUPDATE || 'on').toLowerCase() === 'off') return;
    const out = await execFileAsync(YTDLP_PATH, ['-U'], {timeout: 90_000});
    console.log('[yt-dlp] update check:', (out.stdout || out.stderr || '').trim().split('\n').pop());
  } catch (err) {
    console.warn('[yt-dlp] update skipped:', (err as Error)?.message?.slice(0, 160) || err);
  }
}

const PORT = Number(process.env.PORT || 3000);
const ALLOWED_VOICES = new Set(['Charon', 'Fenrir', 'Puck', 'Kore', 'Zephyr']);
const SESSION_COOKIE_NAME = 'eha_session';
const SERVER_BOOT_BUILD_ID = new Date().toISOString();

function getActiveBuildId(): string {
  try {
    const buildIdPath = path.resolve(process.cwd(), 'dist', '.build-id');
    if (fsSync.existsSync(buildIdPath)) {
      const val = fsSync.readFileSync(buildIdPath, 'utf8').trim();
      if (val) return val;
    }
  } catch {
    // no build id on disk
  }
  // Without dist/.build-id we do NOT know the build. Returning a per-process boot timestamp made
  // every container instance report a different "version" and pushed clients into reload loops.
  // An empty id means "unknown": clients ignore it.
  return process.env.NODE_ENV === 'production' ? '' : SERVER_BOOT_BUILD_ID;
}

type LanguageId = 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'de';
type DialectId = 'iraqi' | 'egyptian' | 'msa';

interface AuthedRequest extends express.Request {
  authUser?: PublicUser;
}

// LRU Cache + High-Concurrency Pools (Supports 100+ simultaneous users smoothly without OOM)
const ttsAudioCache = new Map<string, {audioBase64: string; mimeType: string}>();
const MAX_TTS_CACHE = 800;
const MAX_CONCURRENT_TTS = 12;
let activeTtsCount = 0;
const ttsWaiters: Array<() => void> = [];

async function runQueuedTts<T>(task: () => Promise<T>): Promise<T> {
  if (activeTtsCount >= MAX_CONCURRENT_TTS) {
    await new Promise<void>((resolve) => ttsWaiters.push(resolve));
  }
  activeTtsCount += 1;
  try {
    return await task();
  } finally {
    activeTtsCount -= 1;
    const next = ttsWaiters.shift();
    if (next) next();
  }
}

const MAX_CONCURRENT_MEDIA_JOBS = 10;
let activeMediaJobsCount = 0;
const mediaJobWaiters: Array<() => void> = [];

async function runQueuedMediaJob<T>(task: () => Promise<T>): Promise<T> {
  if (activeMediaJobsCount >= MAX_CONCURRENT_MEDIA_JOBS) {
    await new Promise<void>((resolve) => mediaJobWaiters.push(resolve));
  }
  activeMediaJobsCount += 1;
  try {
    return await task();
  } finally {
    activeMediaJobsCount -= 1;
    const next = mediaJobWaiters.shift();
    if (next) next();
  }
}

// YouTube signature decipher evaluator is registered lazily in getYouTubeClient()

async function nodeHttpsFetch(
  input: string | URL | Request,
  init?: RequestInit,
  maxRedirects = 5
): Promise<globalThis.Response> {
  let currentUrl =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const method = (
    init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')
  ).toUpperCase();

  let reqBodyBuf: Buffer | undefined;
  if (init?.body != null) {
    if (typeof init.body === 'string') reqBodyBuf = Buffer.from(init.body, 'utf8');
    else if (Buffer.isBuffer(init.body)) reqBodyBuf = init.body;
    else if (init.body instanceof Uint8Array) reqBodyBuf = Buffer.from(init.body);
    else if (init.body instanceof ArrayBuffer) reqBodyBuf = Buffer.from(init.body);
  } else if (typeof input === 'object' && 'arrayBuffer' in input && method !== 'GET' && method !== 'HEAD') {
    const ab = await (input as Request).arrayBuffer();
    if (ab.byteLength > 0) reqBodyBuf = Buffer.from(ab);
  }

  const headersObj: Record<string, string> = {};
  const copyHeaders = (src: HeadersInit | undefined) => {
    if (!src) return;
    if (src instanceof Headers) {
      src.forEach((v, k) => {
        headersObj[k] = v;
      });
    } else if (Array.isArray(src)) {
      for (const [k, v] of src) headersObj[k] = v;
    } else {
      for (const [k, v] of Object.entries(src)) {
        if (v !== undefined) headersObj[k] = String(v);
      }
    }
  };
  if (typeof input === 'object' && 'headers' in input) copyHeaders((input as Request).headers);
  copyHeaders(init?.headers);

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const u = new URL(currentUrl);
    const mod = u.protocol === 'http:' ? http : https;
    const response = await new Promise<globalThis.Response>((resolve, reject) => {
      const reqHeaders: Record<string, string> = {...headersObj};
      if (reqBodyBuf && !reqHeaders['content-length'] && !reqHeaders['Content-Length']) {
        reqHeaders['Content-Length'] = String(reqBodyBuf.byteLength);
      }
      const req = mod.request(
        u,
        {
          method,
          headers: reqHeaders,
          maxHeaderSize: 262144, // 256 KB header buffer — avoids undici HeadersOverflowError!
          timeout: 45000,
        },
        (res) => {
          const status = res.statusCode || 200;
          if (status >= 300 && status < 400 && res.headers.location) {
            res.resume();
            resolve(
              new Response(null, {
                status,
                headers: {location: String(res.headers.location)},
              })
            );
            return;
          }
          const respHeaders = new Headers();
          for (const [k, v] of Object.entries(res.headers)) {
            if (Array.isArray(v)) {
              for (const item of v) respHeaders.append(k, item);
            } else if (typeof v === 'string') {
              respHeaders.set(k, v);
            }
          }
          const bodyStream = new ReadableStream<Uint8Array>({
            start(controller) {
              res.on('data', (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
              res.on('end', () => controller.close());
              res.on('error', (err) => controller.error(err));
            },
            cancel() {
              res.destroy();
            },
          });
          resolve(
            new Response(status === 204 || status === 304 || method === 'HEAD' ? null : bodyStream, {
              status,
              statusText: res.statusMessage || '',
              headers: respHeaders,
            })
          );
        }
      );
      req.on('timeout', () => req.destroy(new Error('YouTube request timed out')));
      req.on('error', reject);
      if (reqBodyBuf) req.write(reqBodyBuf);
      req.end();
    });

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (loc) {
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
    }
    return response;
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

let cachedYouTubePromise: Promise<Innertube> | null = null;
let youtubeShimRegistered = false;
async function getYouTubeClient(): Promise<Innertube> {
  if (!cachedYouTubePromise) {
    cachedYouTubePromise = (async () => {
      const {Innertube, Platform} = await import('youtubei.js');
      if (!youtubeShimRegistered) {
        Platform.shim.eval = async (data, env) => {
          const properties: string[] = [];
          if (env.n) properties.push(`n: exportedVars.nFunction(${JSON.stringify(env.n)})`);
          if (env.sig) properties.push(`sig: exportedVars.sigFunction(${JSON.stringify(env.sig)})`);
          const code = `${data.output}\nreturn { ${properties.join(', ')} };`;
          return new Function(code)() as Record<string, string>;
        };
        youtubeShimRegistered = true;
      }
      return await Innertube.create({
        retrieve_player: true,
        generate_session_locally: true,
        fetch: nodeHttpsFetch as unknown as typeof fetch,
      });
    })().catch((err) => {
      cachedYouTubePromise = null;
      throw err;
    });
  }
  return cachedYouTubePromise;
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{6,20}$/.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'music.youtube.com' || host.endsWith('.youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'live', 'embed', 'v'].includes(parts[0])) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    // ignore invalid url
  }
  return null;
}

function decodeCaptionXml(xml: string): string {
  const decodeEnt = (s: string) =>
    s
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim();

  const lines: string[] = [];
  const pRegex = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  let m: RegExpExecArray | null;
  while ((m = pRegex.exec(xml)) !== null) {
    const attrs = m[1] || '';
    const startMatch = /start=["']([\d.]+)["']/i.exec(attrs);
    const startSec = startMatch ? Math.floor(Number(startMatch[1]) || 0) : null;
    const text = decodeEnt(m[2].replace(/<[^>]+>/g, ' '));
    if (!text) continue;
    if (startSec !== null && (lines.length === 0 || startSec % 45 < 5 || lines.length % 10 === 0)) {
      const mm = Math.floor(startSec / 60);
      const ss = startSec % 60;
      lines.push(`[${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}] ${text}`);
    } else {
      lines.push(text);
    }
  }
  if (lines.length > 0) return lines.join('\n');

  // TimedText format=srv3 (<p t="..." d="..."><s>...</s></p>) fallback
  const srvLines: string[] = [];
  const srvRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  while ((m = srvRegex.exec(xml)) !== null) {
    const tMatch = /t=["'](\d+)["']/i.exec(m[1] || '');
    const startSec = tMatch ? Math.floor((Number(tMatch[1]) || 0) / 1000) : null;
    const text = decodeEnt(m[2].replace(/<[^>]+>/g, ' '));
    if (!text) continue;
    if (startSec !== null && srvLines.length % 10 === 0) {
      const mm = Math.floor(startSec / 60);
      const ss = startSec % 60;
      srvLines.push(`[${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}] ${text}`);
    } else {
      srvLines.push(text);
    }
  }
  return srvLines.join('\n');
}

async function fetchYouTubeCaptionsTranscript(
  videoId: string
): Promise<{title?: string; transcript: string} | null> {
  const ytdlpBin = path.resolve(process.cwd(), 'bin', 'yt-dlp');
  if (fsSync.existsSync(ytdlpBin)) {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-sub-'));
    try {
      await execFileAsync(ytdlpBin, [
        '--js-runtimes',
        'node',
        '--skip-download',
        '--write-auto-sub',
        '--sub-lang',
        'ar.*,en.*',
        '-o',
        path.join(tmpDir, 'sub.%(ext)s'),
        `https://www.youtube.com/watch?v=${videoId}`,
      ]);
      const entries = await fs.readdir(tmpDir);
      const vttFile = entries.find((f) => f.endsWith('.vtt'));
      if (vttFile) {
        const rawVtt = await fs.readFile(path.join(tmpDir, vttFile), 'utf8');
        const lines = rawVtt
          .split('\n')
          .map((l) => l.trim())
          .filter(
            (l) =>
              l &&
              !l.startsWith('WEBVTT') &&
              !l.startsWith('Kind:') &&
              !l.startsWith('Language:') &&
              !l.includes('-->') &&
              !/^\d+$/.test(l)
          )
          .map((l) => l.replace(/<[^>]+>/g, '').trim())
          .filter(Boolean);
        const uniqueLines: string[] = [];
        for (const l of lines) {
          if (!uniqueLines.length || uniqueLines[uniqueLines.length - 1] !== l) {
            uniqueLines.push(l);
          }
        }
        const text = uniqueLines.join(' ').trim();
        if (text.length >= 80) {
          return {transcript: text};
        }
      }
    } catch {
      // fallback
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  }

  const yt = await getYouTubeClient();
  for (const client of ['ANDROID_VR', 'IOS'] as const) {
    try {
      const info = await yt.getBasicInfo(videoId, {client});
      const title = info.basic_info?.title;
      const tracks = info.captions?.caption_tracks || [];
      if (tracks.length === 0) continue;
      // Prefer manual Arabic/English tracks first, then auto-generated, then first available
      const preferred =
        tracks.find((t) => /^(ar|en)/i.test(t.language_code || '') && !t.kind) ||
        tracks.find((t) => /^(ar|en)/i.test(t.language_code || '')) ||
        tracks[0];
      if (!preferred?.base_url) continue;
      const capResp = await nodeHttpsFetch(preferred.base_url);
      if (!capResp.ok) continue;
      const xml = await capResp.text();
      const transcript = decodeCaptionXml(xml).trim();
      if (transcript.length >= 100) {
        return {title, transcript};
      }
    } catch {
      // try next client
    }
  }
  return null;
}

async function downloadStreamUrlToFile(
  url: string,
  outPath: string,
  maxBytes = MAX_REMOTE_MEDIA_BYTES
): Promise<number> {
  const resp = await nodeHttpsFetch(url, {
    headers: {
      Accept: '*/*',
      Range: 'bytes=0-',
    },
  });
  if (!resp.ok || !resp.body) {
    throw new Error(`HTTP ${resp.status}`);
  }
  return writeWebStreamToFile(resp.body, outPath, maxBytes);
}

async function writeWebStreamToFile(stream: ReadableStream<Uint8Array>, outPath: string, maxBytes = MAX_REMOTE_MEDIA_BYTES): Promise<number> {
  const fh = await fs.open(outPath, 'w');
  let total = 0;
  const reader = stream.getReader();
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        total += value.byteLength;
        if (total > maxBytes) {
          throw new Error('حجم الملف يتجاوز الحد المسموح به للتحميل السريع.');
        }
        await fh.write(value);
      }
    }
    return total;
  } finally {
    await reader.cancel().catch(() => {});
    await fh.close();
  }
}

async function checkYouTubeStreamAvailable(videoId: string): Promise<{
  available: boolean;
  title?: string;
  thumbnailUrl?: string;
  durationSec?: number;
}> {
  let ytTitle: string | undefined;
  let thumbUrl = `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
  let durationSec: number | undefined;

  const ytdlpBin = path.resolve(process.cwd(), 'bin', 'yt-dlp');
  if (fsSync.existsSync(ytdlpBin)) {
    for (const extraArgs of [[], ['-4'], ['--extractor-args', 'youtube:player_client=tv,web,android_vr']]) {
      try {
        const {stdout} = await execFileAsync(
          ytdlpBin,
          [
            ...extraArgs,
            '--js-runtimes',
            'node',
            '--no-playlist',
            '--no-warnings',
            '-e',
            '-g',
            '-f',
            '18/b[ext=mp4]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/best',
            `https://www.youtube.com/watch?v=${videoId}`,
          ],
          {timeout: 22000}
        );
        const lines = stdout.trim().split('\n').map((l) => l.trim()).filter(Boolean);
        if (lines.length >= 2 && lines[1].startsWith('http')) {
          ytTitle = lines[0];
          return {available: true, title: ytTitle, thumbnailUrl: thumbUrl, durationSec};
        }
      } catch {
        // try next flag set
      }
    }
  }

  try {
    const yt = await getYouTubeClient();
    for (const client of ['IOS', 'ANDROID_VR', 'ANDROID'] as const) {
      try {
        const info = await yt.getBasicInfo(videoId, {client});
        const basic = info.basic_info;
        if (basic?.title && !ytTitle) ytTitle = basic.title;
        if (Array.isArray(basic?.thumbnail) && basic.thumbnail.length > 0) {
          thumbUrl = basic.thumbnail[basic.thumbnail.length - 1]?.url || thumbUrl;
        }
        if (typeof basic?.duration === 'number' && basic.duration > 0) {
          durationSec = basic.duration;
        }
        const status = (info.playability_status as {status?: string} | undefined)?.status;
        const hasFormats =
          (info.streaming_data?.adaptive_formats?.length || 0) > 0 ||
          (info.streaming_data?.formats?.length || 0) > 0;
        if (hasFormats && status !== 'LOGIN_REQUIRED') {
          return {available: true, title: ytTitle, thumbnailUrl: thumbUrl, durationSec};
        }
      } catch {
        // try next client
      }
    }
  } catch {
    // ignore client init error
  }

  if (!ytTitle) {
    try {
      const oembedRes = await nodeHttpsFetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`
      );
      if (oembedRes.ok) {
        const info = (await oembedRes.json()) as {title?: string; thumbnail_url?: string};
        if (info.title) ytTitle = info.title;
        if (info.thumbnail_url) thumbUrl = info.thumbnail_url;
      }
    } catch {
      // ignore oembed failure
    }
  }

  return {available: false, title: ytTitle, thumbnailUrl: thumbUrl, durationSec};
}

interface ResolvedPlatformMedia {
  title: string;
  videoUrl?: string;
  audioUrl?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  isHls?: boolean;
  platform: string;
}

async function resolveSocialPlatformMedia(rawUrl: string): Promise<ResolvedPlatformMedia | null> {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

  // 1. TikTok (supports tiktok.com, vm.tiktok.com, vt.tiktok.com) -> watermark-free HD MP4 + MP3 audio + cover
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    try {
      const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(rawUrl)}&hd=1`;
      const resp = await nodeHttpsFetch(apiUrl, {
        headers: {Accept: 'application/json', 'User-Agent': 'Mozilla/5.0'},
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          code?: number;
          data?: {
            title?: string;
            play?: string;
            hdplay?: string;
            music?: string;
            cover?: string;
            origin_cover?: string;
            images?: string[];
          };
        };
        if (json.code === 0 && json.data) {
          const d = json.data;
          const vUrl = d.hdplay || d.play;
          const aUrl = d.music;
          const imgUrl = d.images?.[0] || d.origin_cover || d.cover;
          if (vUrl || aUrl || imgUrl) {
            return {
              platform: 'TikTok',
              title: (d.title || 'TikTok Media').trim().slice(0, 100) || 'TikTok Media',
              videoUrl: vUrl,
              audioUrl: aUrl,
              imageUrl: imgUrl,
              thumbnailUrl: d.origin_cover || d.cover,
            };
          }
        }
      }
    } catch {
      // fall through to HTML fallback
    }
  }

  // 2. Vimeo (vimeo.com/:id) -> player progressive MP4 config
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const idMatch = /(\d{5,15})/.exec(u.pathname);
    if (idMatch?.[1]) {
      try {
        const cfgResp = await nodeHttpsFetch(`https://player.vimeo.com/video/${idMatch[1]}/config`, {
          headers: {Accept: 'application/json', Referer: 'https://vimeo.com/'},
        });
        if (cfgResp.ok) {
          const cfg = (await cfgResp.json()) as {
            video?: {title?: string; thumbs?: Record<string, string>};
            request?: {files?: {progressive?: Array<{url?: string; width?: number; height?: number}>}};
          };
          const prog = (cfg.request?.files?.progressive || [])
            .filter((p) => Boolean(p.url))
            .sort((a, b) => (b.height || 0) - (a.height || 0));
          const thumbVals = Object.values(cfg.video?.thumbs || {});
          const thumb = thumbVals[thumbVals.length - 1];
          if (prog[0]?.url) {
            return {
              platform: 'Vimeo',
              title: cfg.video?.title || `Vimeo-${idMatch[1]}`,
              videoUrl: prog[0].url,
              imageUrl: thumb,
              thumbnailUrl: thumb,
            };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  // 3. X / Twitter (x.com / twitter.com /:user/status/:id) -> fxtwitter public JSON
  if (host === 'x.com' || host === 'twitter.com' || host === 'mobile.twitter.com') {
    const m = /^\/([^/]+)\/status\/(\d+)/.exec(u.pathname);
    if (m?.[1] && m?.[2]) {
      try {
        const fxResp = await nodeHttpsFetch(`https://api.fxtwitter.com/${m[1]}/status/${m[2]}`, {
          headers: {Accept: 'application/json', 'User-Agent': 'EHA-Media/1.0'},
        });
        if (fxResp.ok) {
          const fx = (await fxResp.json()) as {
            tweet?: {
              text?: string;
              author?: {name?: string};
              media?: {
                videos?: Array<{url?: string; thumbnail_url?: string}>;
                photos?: Array<{url?: string}>;
              };
            };
          };
          const tw = fx.tweet;
          const v = tw?.media?.videos?.[0];
          const p = tw?.media?.photos?.[0];
          if (v?.url || p?.url) {
            return {
              platform: 'X (Twitter)',
              title: (tw?.text || tw?.author?.name || `Post-${m[2]}`).slice(0, 100),
              videoUrl: v?.url,
              imageUrl: p?.url || v?.thumbnail_url,
              thumbnailUrl: v?.thumbnail_url || p?.url,
            };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  // 4. Dailymotion (dailymotion.com/video/:id or dai.ly/:id) -> metadata HLS -> MP4 proxy
  if (host === 'dailymotion.com' || host === 'dai.ly' || host.endsWith('.dailymotion.com')) {
    const dmMatch =
      host === 'dai.ly'
        ? /^\/([a-zA-Z0-9]+)/.exec(u.pathname)
        : /\/video\/([a-zA-Z0-9]+)/.exec(u.pathname);
    if (dmMatch?.[1]) {
      try {
        const metaResp = await nodeHttpsFetch(
          `https://www.dailymotion.com/player/metadata/video/${dmMatch[1]}`,
          {headers: {Accept: 'application/json', 'User-Agent': 'Mozilla/5.0'}}
        );
        if (metaResp.ok) {
          const meta = (await metaResp.json()) as {
            title?: string;
            posters?: Record<string, string>;
            qualities?: Record<string, Array<{type?: string; url?: string}>>;
          };
          const thumb = meta.posters?.['720'] || meta.posters?.['480'] || meta.posters?.['360'];
          const orderedQualities = ['1080', '720', '480', '380', 'auto'];
          let streamUrl: string | undefined;
          let streamIsHls = false;
          for (const q of orderedQualities) {
            const list = meta.qualities?.[q] || [];
            const mp4 = list.find((s) => s.url && (s.type || '').includes('mp4'));
            if (mp4?.url) {
              streamUrl = mp4.url;
              streamIsHls = false;
              break;
            }
            const hls = list.find((s) => s.url && ((s.type || '').includes('mpegURL') || s.url.includes('.m3u8')));
            if (hls?.url) {
              streamUrl = hls.url;
              streamIsHls = true;
              break;
            }
          }
          if (streamUrl || thumb) {
            return {
              platform: 'Dailymotion',
              title: (meta.title || `Dailymotion-${dmMatch[1]}`).slice(0, 100),
              videoUrl: streamUrl,
              imageUrl: thumb,
              thumbnailUrl: thumb,
              isHls: streamIsHls,
            };
          }
        }
      } catch {
        // fall through
      }
    }
  }

  // 5. Google Drive public shared file -> direct usercontent download endpoint
  if (host === 'drive.google.com') {
    const driveId =
      /\/file\/d\/([a-zA-Z0-9_-]{10,})/.exec(u.pathname)?.[1] ||
      u.searchParams.get('id');
    if (driveId) {
      return {
        platform: 'Google Drive',
        title: `GoogleDrive-${driveId.slice(0, 14)}`,
        videoUrl: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveId)}&export=download&confirm=t`,
      };
    }
  }

  // 6. Facebook / Instagram public embed JSON extraction
  if (
    host === 'facebook.com' ||
    host === 'fb.watch' ||
    host.endsWith('.facebook.com') ||
    host === 'instagram.com' ||
    host === 'instagr.am' ||
    host.endsWith('.instagram.com')
  ) {
    try {
      const pageResp = await nodeHttpsFetch(rawUrl, {
        headers: {
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Sec-Fetch-Mode': 'navigate',
        },
      });
      if (pageResp.ok) {
        const html = await pageResp.text();
        const unescapeFb = (s: string) =>
          s
            .replace(/\\u0025/g, '%')
            .replace(/\\u0026/g, '&')
            .replace(/\\u002F/g, '/')
            .replace(/\\\//g, '/')
            .replace(/&amp;/g, '&');
        const vMatch =
          /"browser_native_hd_url"\s*:\s*"([^"]+)"/i.exec(html) ||
          /"playable_url_quality_hd"\s*:\s*"([^"]+)"/i.exec(html) ||
          /"browser_native_sd_url"\s*:\s*"([^"]+)"/i.exec(html) ||
          /"playable_url"\s*:\s*"([^"]+)"/i.exec(html) ||
          /"video_url"\s*:\s*"([^"]+)"/i.exec(html) ||
          /<meta[^>]+property=["']og:video(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i.exec(html);
        const imgMatch =
          /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
          /"display_url"\s*:\s*"([^"]+)"/i.exec(html);
        const titleMatch =
          /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
          /<title[^>]*>([^<]+)<\/title>/i.exec(html);
        const vUrl = vMatch?.[1] ? unescapeFb(vMatch[1]) : undefined;
        const imgUrl = imgMatch?.[1] ? unescapeFb(imgMatch[1]) : undefined;
        if (vUrl || imgUrl) {
          return {
            platform: host.includes('instagram') || host.includes('instagr') ? 'Instagram' : 'Facebook',
            title: (titleMatch?.[1] || 'Social Media').trim().slice(0, 100),
            videoUrl: vUrl,
            imageUrl: imgUrl,
            thumbnailUrl: imgUrl,
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // 7. Universal yt-dlp metadata fallback for Instagram, Facebook, X, Reddit, Dailymotion, SoundCloud, Twitch, etc.
  const ytdlpBinSocial = path.resolve(process.cwd(), 'bin', 'yt-dlp');
  if (fsSync.existsSync(ytdlpBinSocial)) {
    try {
      const {stdout} = await execFileAsync(
        ytdlpBinSocial,
        [
          '--js-runtimes',
          'node',
          '--no-playlist',
          '--no-warnings',
          '--dump-single-json',
          rawUrl,
        ],
        {timeout: 22000}
      );
      const info = JSON.parse(stdout) as {
        title?: string;
        extractor?: string;
        url?: string;
        thumbnail?: string;
        formats?: Array<{url?: string; ext?: string; vcodec?: string; acodec?: string; height?: number}>;
      };
      const fmts = Array.isArray(info.formats) ? info.formats : [];
      const progressiveMp4 = fmts
        .filter((f) => f.url && f.vcodec && f.vcodec !== 'none' && f.acodec && f.acodec !== 'none' && f.ext === 'mp4')
        .sort((a, b) => (b.height || 0) - (a.height || 0))[0];
      const anyVideo =
        progressiveMp4 ||
        fmts.filter((f) => f.url && f.vcodec && f.vcodec !== 'none').sort((a, b) => (b.height || 0) - (a.height || 0))[0];
      const audioOnly = fmts.find((f) => f.url && (!f.vcodec || f.vcodec === 'none') && f.acodec && f.acodec !== 'none');
      const vUrl = anyVideo?.url || info.url;
      if (vUrl || info.thumbnail) {
        return {
          platform: info.extractor || host,
          title: (info.title || 'Media').trim().slice(0, 100),
          videoUrl: vUrl,
          audioUrl: audioOnly?.url,
          imageUrl: info.thumbnail,
          thumbnailUrl: info.thumbnail,
          isHls: Boolean(vUrl && /\.m3u8(?:$|\?)/i.test(vUrl)),
        };
      }
    } catch {
      // fall through to generic HTML extractor
    }
  }

  return null;
}

async function downloadExternalMediaViaYtDlp(
  sourceUrl: string,
  kind: 'video' | 'audio',
  destDir: string
): Promise<{filePath: string; mimeType: string; ext: string}> {
  const ytdlpBin = path.resolve(process.cwd(), 'bin', 'yt-dlp');
  if (!fsSync.existsSync(ytdlpBin)) {
    throw new Error('أداة استخراج الفيديو غير متوفرة على الخادم.');
  }
  const commonFlags = [
    '--js-runtimes',
    'node',
    '--no-playlist',
    '--no-progress',
    '--no-warnings',
    '--quiet',
    '--concurrent-fragments',
    '4',
    '--max-filesize',
    '700M',
  ];

  if (kind === 'audio') {
    const outPattern = path.join(destDir, 'media_audio_%(id)s.%(ext)s');
    await execFileAsync(
      ytdlpBin,
      [
        ...commonFlags,
        '-f',
        '140/bestaudio/best',
        '-x',
        '--audio-format',
        'mp3',
        '-o',
        outPattern,
        sourceUrl,
      ],
      {timeout: 180000}
    );
    const entries = await fs.readdir(destDir);
    const mp3File = entries.find((f) => f.startsWith('media_audio_') && f.endsWith('.mp3'));
    if (mp3File) {
      return {filePath: path.join(destDir, mp3File), mimeType: 'audio/mpeg', ext: 'mp3'};
    }
    throw new Error('تعذر استخراج الملف الصوتي من الرابط.');
  }

  const outPattern = path.join(destDir, 'media_video_%(id)s.%(ext)s');
  await execFileAsync(
    ytdlpBin,
    [
      ...commonFlags,
      '-f',
      '18/b[ext=mp4]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/bv*[ext=mp4]+ba/best',
      '--merge-output-format',
      'mp4',
      '-o',
      outPattern,
      sourceUrl,
    ],
    {timeout: 180000}
  );
  const entries = await fs.readdir(destDir);
  const vidFile = entries.find(
    (f) =>
      f.startsWith('media_video_') &&
      (f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm'))
  );
  if (vidFile) {
    const ext = path.extname(vidFile).slice(1) || 'mp4';
    const mime = ext === 'webm' ? 'video/webm' : ext === 'mkv' ? 'video/x-matroska' : 'video/mp4';
    return {filePath: path.join(destDir, vidFile), mimeType: mime, ext};
  }
  throw new Error('تعذر تحميل ملف الفيديو من الرابط.');
}

async function downloadYouTubeMediaToFile(
  videoId: string,
  kind: 'video' | 'audio',
  destDir: string
): Promise<{filePath: string; mimeType: string; ext: string}> {
  const ytdlpBin = path.resolve(process.cwd(), 'bin', 'yt-dlp');
  if (fsSync.existsSync(ytdlpBin)) {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    for (const extraArgs of [[], ['-4']]) {
      try {
        const commonFlags = [
          ...extraArgs,
          '--js-runtimes',
          'node',
          '--no-playlist',
          '--no-progress',
          '--no-warnings',
          '--quiet',
          '--concurrent-fragments',
          '4',
          '--max-filesize',
          '700M',
        ];
        if (kind === 'audio') {
          const outPattern = path.join(destDir, 'yt_audio_%(id)s.%(ext)s');
          await execFileAsync(
            ytdlpBin,
            [
              ...commonFlags,
              '-f',
              '140/bestaudio/best',
              '-x',
              '--audio-format',
              'mp3',
              '-o',
              outPattern,
              watchUrl,
            ],
            {timeout: 180000}
          );
          const entries = await fs.readdir(destDir);
          const mp3File = entries.find((f) => f.startsWith('yt_audio_') && f.endsWith('.mp3'));
          if (mp3File) {
            return {filePath: path.join(destDir, mp3File), mimeType: 'audio/mpeg', ext: 'mp3'};
          }
        } else {
          const outPattern = path.join(destDir, 'yt_video_%(id)s.%(ext)s');
          await execFileAsync(
            ytdlpBin,
            [
              ...commonFlags,
              '-f',
              '18/b[ext=mp4]/bv*[height<=720][ext=mp4]+ba[ext=m4a]/best',
              '--merge-output-format',
              'mp4',
              '-o',
              outPattern,
              watchUrl,
            ],
            {timeout: 180000}
          );
          const entries = await fs.readdir(destDir);
          const vidFile = entries.find(
            (f) =>
              f.startsWith('yt_video_') &&
              (f.endsWith('.mp4') || f.endsWith('.mkv') || f.endsWith('.webm'))
          );
          if (vidFile) {
            const ext = path.extname(vidFile).slice(1) || 'mp4';
            const mime = ext === 'webm' ? 'video/webm' : 'video/mp4';
            return {filePath: path.join(destDir, vidFile), mimeType: mime, ext};
          }
        }
      } catch (ytdlpErr) {
        console.warn('yt-dlp download attempt error:', ytdlpErr);
      }
    }
  }

  const yt = await getYouTubeClient();
  const clients: Array<'IOS' | 'ANDROID_VR' | 'ANDROID' | 'TV'> = ['IOS', 'ANDROID_VR', 'ANDROID', 'TV'];

  if (kind === 'audio') {
    let lastErr: unknown = null;
    for (const client of clients) {
      try {
        const info = await yt.getBasicInfo(videoId, {client});
        const adaptive = info.streaming_data?.adaptive_formats || [];
        const audioCandidates = adaptive
          .filter((f) => (f.mime_type || '').toLowerCase().includes('audio'))
          .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

        for (const afmt of audioCandidates.slice(0, 3)) {
          try {
            const url = await afmt.decipher(yt.session.player);
            if (!url) continue;
            const rawExt = (afmt.mime_type || '').includes('mp4') ? 'm4a' : 'webm';
            const rawPath = path.join(destDir, `yt_audio_${Date.now()}.${rawExt}`);
            const bytes = await downloadStreamUrlToFile(url, rawPath);
            if (bytes < 1024) continue;
            const mp3Path = path.join(destDir, `yt_audio_${Date.now()}.mp3`);
            await execFileAsync('ffmpeg', [
              '-y',
              '-err_detect',
              'ignore_err',
              '-i',
              rawPath,
              '-vn',
              '-codec:a',
              'libmp3lame',
              '-b:a',
              '192k',
              mp3Path,
            ]);
            await fs.rm(rawPath, {force: true}).catch(() => {});
            return {filePath: mp3Path, mimeType: 'audio/mpeg', ext: 'mp3'};
          } catch (innerErr) {
            lastErr = innerErr;
          }
        }
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error('تعذر استخراج الصوت من رابط يوتيوب.');
  }

  // Video+Audio: download verified adaptive MP4 video (720p/480p/360p) + best adaptive audio and mux into faststart MP4
  let lastErr: unknown = null;
  for (const client of clients) {
    try {
      const info = await yt.getBasicInfo(videoId, {client});
      const adaptive = info.streaming_data?.adaptive_formats || [];
      const videoCandidates = adaptive
        .filter((f) => (f.mime_type || '').toLowerCase().includes('video/mp4'))
        .sort((a, b) => {
          const score = (q: string | undefined) =>
            q === '720p' ? 100 : q === '480p' ? 90 : q === '1080p' ? 80 : q === '360p' ? 70 : 10;
          return score(b.quality_label) - score(a.quality_label);
        });
      const audioCandidates = adaptive
        .filter((f) => (f.mime_type || '').toLowerCase().includes('audio'))
        .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));

      const vfmt = videoCandidates[0];
      const afmt = audioCandidates[0];
      if (vfmt && afmt) {
        const [vUrl, aUrl] = await Promise.all([
          vfmt.decipher(yt.session.player),
          afmt.decipher(yt.session.player),
        ]);
        if (vUrl && aUrl) {
          const vPath = path.join(destDir, `yt_v_${Date.now()}.mp4`);
          const aExt = (afmt.mime_type || '').includes('mp4') ? 'm4a' : 'webm';
          const aPath = path.join(destDir, `yt_a_${Date.now()}.${aExt}`);
          const outPath = path.join(destDir, `yt_mux_${Date.now()}.mp4`);
          const [vBytes, aBytes] = await Promise.all([
            downloadStreamUrlToFile(vUrl, vPath),
            downloadStreamUrlToFile(aUrl, aPath),
          ]);
          if (vBytes > 4096 && aBytes > 1024) {
            await execFileAsync('ffmpeg', [
              '-y',
              '-i',
              vPath,
              '-i',
              aPath,
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-movflags',
              '+faststart',
              outPath,
            ]);
            await fs.rm(vPath, {force: true}).catch(() => {});
            await fs.rm(aPath, {force: true}).catch(() => {});
            return {filePath: outPath, mimeType: 'video/mp4', ext: 'mp4'};
          }
        }
      }

      // Fallback: muxed format if adaptive pair unavailable
      const muxed = info.streaming_data?.formats?.[0];
      if (muxed) {
        const mUrl = await muxed.decipher(yt.session.player);
        if (mUrl) {
          const outPath = path.join(destDir, `yt_video_${Date.now()}.mp4`);
          const bytes = await downloadStreamUrlToFile(mUrl, outPath);
          if (bytes > 4096) {
            return {filePath: outPath, mimeType: 'video/mp4', ext: 'mp4'};
          }
        }
      }
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('تعذر تحميل ملف الفيديو من يوتيوب.');
}

// SSRF-safe external URL validator & downloader registry
function isDisallowedIpAddress(ip: string): boolean {
  const cleanIp = ip.split('%')[0].toLowerCase();
  if (cleanIp === '::1' || cleanIp === '::') return true;
  if (cleanIp.startsWith('::ffff:')) {
    return isDisallowedIpAddress(cleanIp.slice(7));
  }
  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(cleanIp)) {
    if (cleanIp.startsWith('fc') || cleanIp.startsWith('fd') || cleanIp.startsWith('fe80') || cleanIp.startsWith('ff')) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('INVALID_URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('INVALID_URL');
  }
  if (parsed.username || parsed.password) {
    throw new Error('INVALID_URL');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('BLOCKED_URL');
  }
  if (net.isIP(host)) {
    if (isDisallowedIpAddress(host)) throw new Error('BLOCKED_URL');
    return parsed;
  }
  const records = await dns.lookup(host, {all: true});
  if (!records || records.length === 0) {
    throw new Error('DNS_FAILED');
  }
  for (const rec of records) {
    if (isDisallowedIpAddress(rec.address)) {
      throw new Error('BLOCKED_URL');
    }
  }
  return parsed;
}

async function safeExternalFetch(
  rawUrl: string,
  init: RequestInit = {},
  maxRedirects = 5
): Promise<{response: globalThis.Response; finalUrl: string}> {
  let currentUrl = (await validateSafeExternalUrl(rawUrl)).toString();
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35000);
    try {
      const resp = await fetch(currentUrl, {
        ...init,
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          Accept: '*/*',
          ...(init.headers || {}),
        },
      });
      if (resp.status >= 300 && resp.status < 400) {
        const loc = resp.headers.get('location');
        if (!loc) return {response: resp, finalUrl: currentUrl};
        const nextUrl = new URL(loc, currentUrl).toString();
        currentUrl = (await validateSafeExternalUrl(nextUrl)).toString();
        continue;
      }
      return {response: resp, finalUrl: currentUrl};
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

interface MediaDownloadEntry {
  url: string;
  youtubeVideoId?: string;
  youtubeKind?: 'video' | 'audio';
  ytdlpSourceUrl?: string;
  isHls?: boolean;
  title: string;
  mimeType: string;
  ext: string;
  userId: string;
  expiresAt: number;
}
const mediaDownloadRegistry = new Map<string, MediaDownloadEntry>();
function registerProxyMediaEntry(entry: Omit<MediaDownloadEntry, 'expiresAt'>): string {
  const now = Date.now();
  if (mediaDownloadRegistry.size > 800) {
    for (const [k, v] of mediaDownloadRegistry.entries()) {
      if (v.expiresAt < now) mediaDownloadRegistry.delete(k);
    }
  }
  const id = crypto.randomUUID();
  mediaDownloadRegistry.set(id, {...entry, expiresAt: now + 1000 * 60 * 45});
  return id;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function isRequestHttps(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return proto.includes('https');
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const secure = isRequestHttps(req);
  const maxAge = 30 * 24 * 60 * 60;
  const expires = new Date(Date.now() + maxAge * 1000).toUTCString();
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
    `Expires=${expires}`,
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  const secure = isRequestHttps(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function safeParseModelJson<T = Record<string, unknown>>(rawText: string): T {
  let clean = rawText.trim();
  if (clean.startsWith('```')) {
    clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  const firstBrace = clean.indexOf('{');
  const lastBrace = clean.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(clean) as T;
}

function sanitizeDownloadFilename(
  rawTitle: unknown,
  fallback: string,
  ext: string
): {ascii: string; utf8: string; header: string} {
  const cleanExt = ext.replace(/^\.+/, '').toLowerCase() || 'bin';
  const baseRaw =
    typeof rawTitle === 'string' && rawTitle.trim()
      ? rawTitle.trim()
      : fallback;
  const cleanedUtf8 = baseRaw
    .replace(/[\\/:*?"<>|\u0000-\u001F\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || fallback;
  const asciiBase =
    cleanedUtf8
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/["\\/;]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'eha-file';
  const utf8Name = `${cleanedUtf8}.${cleanExt}`;
  const asciiName = `${asciiBase}.${cleanExt}`;
  const header = `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(utf8Name)}`;
  return {ascii: asciiName, utf8: utf8Name, header};
}

function normalizeAudioMimeType(rawMime: unknown): string {
  const raw = typeof rawMime === 'string' ? rawMime.toLowerCase().split(';')[0].trim() : '';
  if (!raw || raw === 'application/octet-stream') return 'audio/mpeg';
  if (raw === 'audio/mp3' || raw === 'audio/mpeg3' || raw === 'audio/x-mpeg') return 'audio/mpeg';
  if (raw === 'audio/x-m4a' || raw === 'audio/m4a' || raw === 'video/mp4') return 'audio/mp4';
  if (raw === 'audio/x-wav' || raw === 'audio/wave') return 'audio/wav';
  if (raw === 'audio/x-aac') return 'audio/aac';
  if (raw === 'video/webm') return 'audio/webm';
  if (raw.startsWith('audio/')) return raw;
  return 'audio/mpeg';
}


const PPT_MAX_SLIDES = 60;
const PPT_BATCH_SIZE = 12;
const PPT_ALLOWED_LAYOUTS = new Set([
  'title', 'bullets', 'two_column', 'cards', 'process', 'stats', 'table', 'quote',
]);

const PPT_LAYOUT_RULES_EN = [
  'LAYOUT RULES - set "layout" on every slide to ONE of: title, bullets, two_column, cards, process, stats, table, quote. Mix layouts so the deck looks designed, never the same layout 3 times in a row.',
  '- "two_column": comparisons or pros/cons. Fill leftTitle, leftPoints (2-4), rightTitle, rightPoints (2-4).',
  '- "cards": 3 or 4 parallel items (types, causes, features). Fill cards[] with a short title (max 4 words) and a text (max 16 words).',
  '- "process": ordered steps, mechanisms, algorithms or timelines. Fill steps[] (3-5 items) with a short title and a text (max 14 words).',
  '- "stats": only when the content truly contains 2-4 key numbers (values, percentages, cut-offs). Fill stats[] with value (short, e.g. "70%") and label. Never invent numbers.',
  '- "table": structured data across categories. Fill tableHeaders (2-4) and tableRows (2-6 rows, short cells).',
  '- "quote": one key definition, rule or principle (max 25 words) in "quote".',
  '- "bullets": the default for explanations.',
];

const PPT_LAYOUT_RULES_AR = [
  'قواعد التخطيط: حدّد "layout" لكل شريحة بواحدة من: title, bullets, two_column, cards, process, stats, table, quote. نوّع التخطيطات حتى يبدو العرض مصمماً، ولا تكرر التخطيط نفسه ٣ مرات متتالية.',
  '- "two_column": للمقارنات أو الإيجابيات والسلبيات. املأ leftTitle و leftPoints (٢-٤) و rightTitle و rightPoints (٢-٤).',
  '- "cards": ٣ أو ٤ عناصر متوازية (أنواع، أسباب، ميزات). املأ cards[] بعنوان قصير (حتى ٤ كلمات) ونص (حتى ١٦ كلمة).',
  '- "process": خطوات مرتبة أو آلية أو خوارزمية أو تسلسل زمني. املأ steps[] (٣-٥ عناصر) بعنوان قصير ونص (حتى ١٤ كلمة).',
  '- "stats": فقط إذا كان المحتوى يحتوي فعلاً ٢-٤ أرقام مهمة (قيم، نسب، حدود). املأ stats[] بقيمة قصيرة مثل "70%" ووصف. لا تخترع أرقاماً.',
  '- "table": بيانات منظمة حسب فئات. املأ tableHeaders (٢-٤) و tableRows (٢-٦ صفوف بخلايا قصيرة).',
  '- "quote": تعريف أو قاعدة أو مبدأ رئيسي واحد (حتى ٢٥ كلمة) في "quote".',
  '- "bullets": الافتراضي للشرح.',
];

function normalizePptSlide(raw: Record<string, unknown>, index: number): Record<string, unknown> {
  const str = (v: unknown, max = 240): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const strList = (v: unknown, maxItems: number, maxLen = 220): string[] =>
    Array.isArray(v)
      ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems)
      : [];
  const pairs = (v: unknown, k1: string, k2: string, maxItems: number) =>
    Array.isArray(v)
      ? v
          .map((x) => {
            const o = (x || {}) as Record<string, unknown>;
            return {[k1]: str(o[k1], 80), [k2]: str(o[k2], 200)};
          })
          .filter((o) => o[k1] && o[k2])
          .slice(0, maxItems)
      : [];

  const requested = str(raw.layout, 20).toLowerCase();
  let layout = PPT_ALLOWED_LAYOUTS.has(requested) ? requested : 'bullets';
  if (index === 0) layout = 'title';

  const out: Record<string, unknown> = {
    title: str(raw.title, 140),
    layout,
    bullets: strList(raw.bullets, 6),
    takeaway: str(raw.takeaway, 260),
    narration: str(raw.narration, 900),
  };
  const leftPoints = strList(raw.leftPoints, 5);
  const rightPoints = strList(raw.rightPoints, 5);
  const cards = pairs(raw.cards, 'title', 'text', 4);
  const steps = pairs(raw.steps, 'title', 'text', 5);
  const stats = pairs(raw.stats, 'value', 'label', 4);
  const tableHeaders = strList(raw.tableHeaders, 4, 60);
  const tableRows = (Array.isArray(raw.tableRows) ? raw.tableRows : [])
    .map((r) => strList(r, tableHeaders.length || 4, 90))
    .filter((r) => r.length > 0)
    .slice(0, 6);
  const quote = str(raw.quote, 300);

  // Keep a layout only when its data is really there, otherwise fall back to bullets.
  if (layout === 'two_column' && (leftPoints.length < 1 || rightPoints.length < 1)) layout = 'bullets';
  if (layout === 'cards' && cards.length < 2) layout = 'bullets';
  if (layout === 'process' && steps.length < 2) layout = 'bullets';
  if (layout === 'stats' && stats.length < 2) layout = 'bullets';
  if (layout === 'table' && (tableHeaders.length < 2 || tableRows.length < 1)) layout = 'bullets';
  if (layout === 'quote' && !quote) layout = 'bullets';
  out.layout = layout;

  if (layout === 'two_column') {
    Object.assign(out, {
      leftTitle: str(raw.leftTitle, 80), leftPoints,
      rightTitle: str(raw.rightTitle, 80), rightPoints,
    });
  }
  if (layout === 'cards') out.cards = cards;
  if (layout === 'process') out.steps = steps;
  if (layout === 'stats') out.stats = stats;
  if (layout === 'table') Object.assign(out, {tableHeaders, tableRows});
  if (layout === 'quote') out.quote = quote;
  return out;
}

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured');
    (err as Error & {code?: string}).code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface TransientRetryOptions {
  backgroundWaitOn429?: boolean;
  onWait?: (waitSec: number) => void;
}

function isRateLimitError(error: unknown): boolean {
  const errObj = error as {status?: number; message?: string};
  const msg = String(errObj?.message || '');
  return (
    errObj?.status === 429 ||
    /resource_exhausted|quota|rate.?limit|too many requests/i.test(msg)
  );
}

function parseRetryDelayMs(error: unknown): number | null {
  const errObj = error as {message?: string};
  const msg = String(errObj?.message || '');
  const m =
    /retry\s+in\s+(\d+(?:\.\d+)?)s/i.exec(msg) ||
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(msg);
  if (m?.[1]) {
    const sec = Number(m[1]);
    if (Number.isFinite(sec) && sec > 0) return Math.ceil(sec * 1000);
  }
  return null;
}

const MODEL_COOLDOWN_MS = 45_000;
const MODEL_UNAVAILABLE_COOLDOWN_MS = 30 * 60_000;
const modelCooldownUntil = new Map<string, number>();

// Model routing. Override from Settings > Secrets without touching the code:
//   GEMINI_FAST_MODEL     quick/cheap model (default gemini-3.1-flash-lite)
//   GEMINI_QUALITY_MODEL  stronger model used first for quality-sensitive tasks (default gemini-4-hydrogen)
//   EHA_AI_QUALITY        "high" (default) or "fast" (always use the fast model first)
const FAST_MODEL_ID = (process.env.GEMINI_FAST_MODEL || 'gemini-3.1-flash-lite').trim();
const QUALITY_MODEL_ID = (process.env.GEMINI_QUALITY_MODEL || 'gemini-4-hydrogen').trim();
const QUALITY_ROUTING_ENABLED = (process.env.EHA_AI_QUALITY || 'high').trim().toLowerCase() !== 'fast';

function isFatalApiKeyError(error: unknown): boolean {
  const errObj = error as {code?: string; message?: string};
  const msg = String(errObj?.message || '');
  return errObj?.code === 'MISSING_API_KEY' || /API_KEY_INVALID|API key not valid|API key expired/i.test(msg);
}

function isModelInCooldown(model: string): boolean {
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function tripModelCooldown(model: string, error: unknown): void {
  if (!isTransientGeminiError(error)) return;
  const parsedDelay = parseRetryDelayMs(error);
  const duration = isRateLimitError(error) && parsedDelay
    ? Math.min(60_000, Math.max(15_000, parsedDelay))
    : MODEL_COOLDOWN_MS;
  modelCooldownUntil.set(model, Date.now() + duration);
}

function clearModelCooldown(model: string): void {
  modelCooldownUntil.delete(model);
}

function isTransientGeminiError(error: unknown): boolean {
  const errObj = error as {status?: number; code?: string; message?: string};
  const status = errObj?.status;
  const code = String(errObj?.code || '').toUpperCase();
  const msg = String(errObj?.message || '');
  if (status === 503 || status === 502 || status === 504 || status === 500 || status === 429) {
    return true;
  }
  if (['ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT'].includes(code)) {
    return true;
  }
  return /unavailable|high demand|overloaded|resource_exhausted|rate limit|timeout|etimedout|econnreset|socket hang up|fetch failed|internal/i.test(
    msg
  );
}

const MAX_CONCURRENT_GEMINI = Math.max(1, Math.min(8, Number(process.env.GEMINI_MAX_CONCURRENCY) || 4));
let activeGeminiSlots = 0;
const geminiSlotWaiters: Array<() => void> = [];
let lastGeminiDispatchAt = 0;

async function runWithGeminiSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeGeminiSlots >= MAX_CONCURRENT_GEMINI) {
    await new Promise<void>((resolve) => geminiSlotWaiters.push(resolve));
  }
  activeGeminiSlots += 1;
  try {
    const now = Date.now();
    const gap = now - lastGeminiDispatchAt;
    if (gap < 300) {
      await new Promise((r) => setTimeout(r, 300 - gap));
    }
    lastGeminiDispatchAt = Date.now();
    return await fn();
  } finally {
    activeGeminiSlots = Math.max(0, activeGeminiSlots - 1);
    const next = geminiSlotWaiters.shift();
    if (next) next();
  }
}

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 4,
  options?: TransientRetryOptions
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const isRateOrQuota =
        isRateLimitError(error) ||
        String((error as {message?: string})?.message || '').includes('RESOURCE_EXHAUSTED');
      if (!isTransientGeminiError(error)) {
        throw error;
      }
      if (attempt === maxRetries) {
        throw error;
      }
      const jitter = Math.floor(Math.random() * 350);
      if (isRateOrQuota) {
        const parsedMs = parseRetryDelayMs(error);
        const waitMs = options?.backgroundWaitOn429
          ? Math.min(25_000, Math.max(3_000, parsedMs ? parsedMs + 500 : 4_000 * (attempt + 1)))
          : Math.min(16_000, Math.max(2_500, parsedMs ? Math.min(parsedMs + 400, 15_000) : 3_000 * (attempt + 1)));
        options?.onWait?.(Math.ceil(waitMs / 1000));
        await new Promise((resolve) => setTimeout(resolve, waitMs + jitter));
      } else {
        const delayMs = Math.min(4_000, 500 * Math.pow(1.7, attempt)) + jitter;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }
  throw lastError;
}

const IMAGE_MODEL_ID = (process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image').trim();
const RASTER_IMAGES_ENABLED = (process.env.EHA_IMAGE_RASTER || 'on').trim().toLowerCase() !== 'off';

/**
 * Tries to generate a real picture (PNG/JPEG) with Gemini's image model.
 * Returns a data URL, or null when the model is not available for this key / quota,
 * so the caller can fall back to the SVG illustration path.
 */
async function generateRasterImage(
  ai: GoogleGenAI,
  parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}>,
  aspectRatio: string
): Promise<{dataUrl: string; caption: string} | null> {
  if (!RASTER_IMAGES_ENABLED || isModelInCooldown(IMAGE_MODEL_ID)) return null;
  try {
    const resp = await runWithGeminiSlot(() =>
      ai.models.generateContent({
        model: IMAGE_MODEL_ID,
        contents: {parts} as never,
        config: {
          responseModalities: ['IMAGE', 'TEXT'],
          imageConfig: {aspectRatio},
        } as never,
      })
    );
    const outParts = (resp.candidates?.[0]?.content?.parts || []) as Array<{
      text?: string;
      inlineData?: {data?: string; mimeType?: string};
    }>;
    const img = outParts.find((p) => p.inlineData?.data);
    if (!img?.inlineData?.data) return null;
    clearModelCooldown(IMAGE_MODEL_ID);
    const mime = img.inlineData.mimeType || 'image/png';
    const caption = outParts.map((p) => p.text || '').join(' ').trim().slice(0, 300);
    return {dataUrl: `data:${mime};base64,${img.inlineData.data}`, caption};
  } catch (err) {
    if (isFatalApiKeyError(err)) throw err;
    tripModelCooldown(IMAGE_MODEL_ID, err);
    console.warn('[image] raster model unavailable, using SVG fallback:', (err as Error)?.message || err);
    return null;
  }
}

async function generateTextWithFallback(
  ai: GoogleGenAI,
  params: {
    contents: string | {parts: unknown[]};
    systemInstruction: string;
    responseMimeType?: string;
    responseSchema?: unknown;
    maxOutputTokens?: number;
    tools?: unknown[];
    retryOptions?: TransientRetryOptions;
    fastMode?: boolean;
    temperature?: number;
  }
) {
  const PRIMARY_MODEL = FAST_MODEL_ID;
  const SECONDARY_MODEL = QUALITY_MODEL_ID;

  const invokeModel = async (model: string, thinkingLevel: ThinkingLevel) => {
    // Thinking tokens count toward the output limit, so give thinking models
    // extra room. Otherwise a long JSON answer can be cut off mid-way.
    const thinkingHeadroom =
      thinkingLevel === ThinkingLevel.MEDIUM || thinkingLevel === ThinkingLevel.HIGH ? 8192 : 0;
    const outputLimit = params.maxOutputTokens
      ? Math.min(65_536, params.maxOutputTokens + thinkingHeadroom)
      : undefined;
    return await runWithGeminiSlot(async () => {
      const resp = await ai.models.generateContent({
        model,
        contents: params.contents as never,
        config: {
          systemInstruction: params.systemInstruction,
          temperature: params.temperature ?? AI_TEMPERATURE,
          seed: AI_SEED,
          thinkingConfig: {thinkingLevel},
          ...(outputLimit ? {maxOutputTokens: outputLimit} : {}),
          ...(params.responseMimeType ? {responseMimeType: params.responseMimeType} : {}),
          ...(params.responseSchema ? {responseSchema: params.responseSchema as never} : {}),
          ...(params.tools ? {tools: params.tools as never} : {}),
        },
      });
      clearModelCooldown(model);
      return resp;
    });
  };

  // Quality-first routing: anything not marked fastMode tries the stronger
  // model first. If it is rate-limited, overloaded, not available for this key
  // or fails for any model-specific reason, fall through to the fast chain
  // below, so the user still gets an answer.
  if (
    QUALITY_ROUTING_ENABLED &&
    params.fastMode !== true &&
    SECONDARY_MODEL !== PRIMARY_MODEL &&
    !isModelInCooldown(SECONDARY_MODEL)
  ) {
    try {
      return await invokeModel(SECONDARY_MODEL, ThinkingLevel.MEDIUM);
    } catch (qualityErr) {
      if (isFatalApiKeyError(qualityErr)) throw qualityErr;
      if (isTransientGeminiError(qualityErr)) {
        tripModelCooldown(SECONDARY_MODEL, qualityErr);
      } else {
        const status = (qualityErr as {status?: number})?.status;
        const msg = String((qualityErr as {message?: string})?.message || '');
        if (
          status === 404 ||
          status === 403 ||
          /not found|not supported|not available|permission|does not exist/i.test(msg)
        ) {
          // Model is not usable with this key: stop retrying it for a while.
          modelCooldownUntil.set(SECONDARY_MODEL, Date.now() + MODEL_UNAVAILABLE_COOLDOWN_MS);
        }
      }
      console.warn(
        `[EHA AI] ${SECONDARY_MODEL} failed (${String(
          (qualityErr as {message?: string})?.message || qualityErr
        ).slice(0, 140)}); falling back to ${PRIMARY_MODEL}.`
      );
    }
  }

  const primaryThinking = ThinkingLevel.MINIMAL;
  const secondaryThinking = ThinkingLevel.LOW;
  const primaryInCooldown = isModelInCooldown(PRIMARY_MODEL);
  const secondaryInCooldown = isModelInCooldown(SECONDARY_MODEL);

  const firstModel = primaryInCooldown && !secondaryInCooldown ? SECONDARY_MODEL : PRIMARY_MODEL;
  const secondModel = firstModel === PRIMARY_MODEL ? SECONDARY_MODEL : PRIMARY_MODEL;

  try {
    return await invokeModel(
      firstModel,
      firstModel === PRIMARY_MODEL ? primaryThinking : secondaryThinking
    );
  } catch (firstErr) {
    if (!isTransientGeminiError(firstErr)) {
      throw firstErr;
    }
    tripModelCooldown(firstModel, firstErr);

    try {
      return await invokeModel(
        secondModel,
        secondModel === PRIMARY_MODEL ? primaryThinking : secondaryThinking
      );
    } catch (secondErr) {
      if (!isTransientGeminiError(secondErr)) {
        throw secondErr;
      }
      tripModelCooldown(secondModel, secondErr);

      const retryCount = params.retryOptions?.backgroundWaitOn429 ? 5 : 4;
      return await withTransientRetry(
        async () => {
          try {
            return await invokeModel(PRIMARY_MODEL, primaryThinking);
          } catch (retrySecErr) {
            if (!isTransientGeminiError(retrySecErr)) throw retrySecErr;
            return await invokeModel(SECONDARY_MODEL, secondaryThinking);
          }
        },
        retryCount,
        params.retryOptions
      );
    }
  }
}

function mapGeminiError(error: unknown): {status: number; message: string} {
  const errObj = error as {status?: number; message?: string; code?: string};
  let rawMessage = errObj?.message || '';

  if (rawMessage.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMessage) as {error?: {message?: string}};
      if (parsed?.error?.message) {
        rawMessage = parsed.error.message;
      }
    } catch {
      // Keep original message
    }
  }

  if (errObj?.code === 'MISSING_API_KEY') {
    return {
      status: 500,
      message: 'خدمة التحليل غير متوفرة حالياً في إعدادات الخادم.',
    };
  }
  if (
    errObj?.status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message: 'تعذر التحقق من صلاحية مفتاح الاتصال بالخادم.',
    };
  }
  if (errObj?.status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 503,
      message: 'الخادم يعالج طلبات متزامنة كثيرة حالياً، حاول إعادة الضغط مرة أخرى.',
    };
  }
  if (
    errObj?.status === 503 ||
    rawMessage.includes('high demand') ||
    rawMessage.includes('UNAVAILABLE')
  ) {
    return {
      status: 503,
      message: 'الخدمة تشهد ضغطاً عابراً في هذه اللحظة، حاول مرة أخرى.',
    };
  }
  return {
    status: errObj?.status && errObj.status >= 400 ? errObj.status : 500,
    message: rawMessage || 'حدث خطأ غير متوقع أثناء معالجة الطلب.',
  };
}

function buildLanguageStyleInstruction(language: LanguageId, dialect: DialectId): string {
  switch (language) {
    case 'en':
      return 'Speak strictly in natural, fluent English with native pronunciation and crisp studio clarity.';
    case 'fr':
      return 'Speak strictly in natural, fluent French (Français) with authentic Parisian pronunciation and warm clarity.';
    case 'es':
      return 'Speak strictly in natural, fluent Spanish (Español) with native pronunciation and warm clarity.';
    case 'tr':
      return 'Speak strictly in natural, fluent Turkish (Türkçe) with authentic Istanbul pronunciation and clear articulation.';
    case 'de':
      return 'Speak strictly in natural, fluent German (Deutsch) with clear standard pronunciation.';
    case 'ar':
    default:
      if (dialect === 'iraqi') {
        return 'Speak strictly in authentic Iraqi Arabic Baghdadi dialect (لهجة عراقية بغدادية أصيلة), using natural Iraqi intonation, rhythm, and pronunciation. Never switch to Egyptian or Levantine accent and never sound robotic.';
      }
      if (dialect === 'msa') {
        return 'Speak strictly in clear, eloquent Modern Standard Arabic (العربية الفصحى السليمة) suitable for education, documentaries, and medical narration.';
      }
      return 'Speak strictly in authentic Egyptian Arabic Cairo dialect (لهجة مصرية قاهرية طبيعية), pronouncing Egyptian letters like hard G for ج naturally in colloquial Egyptian speech. Never sound robotic.';
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  if (!isAuthSecretConfigured()) {
    console.warn(
      '[EHA security] AUTH_SECRET is not set. Sessions are signed with a key derived from public project ids. ' +
        'Add a random AUTH_SECRET (32+ characters) in Settings > Secrets, then restart.'
    );
  }

  // Safe defaults that do not interfere with the AI Studio preview iframe
  // (no X-Frame-Options / CSP here on purpose).
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public auth endpoints only ever need tiny bodies. These parsers run first
  // (body-parser skips a request that is already parsed), so an anonymous
  // visitor can no longer make the server buffer a 500 MB body on /api/auth/*.
  app.use('/api/auth', express.json({limit: '256kb'}));
  app.use('/api/auth', express.urlencoded({extended: true, limit: '256kb'}));

  app.use(express.json({limit: '500mb'}));
  app.use(express.urlencoded({extended: true, limit: '500mb'}));

  const requireAuth: express.RequestHandler = async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization || '';
      const match = /^Bearer\s+(.+)$/i.exec(authHeader);
      let token = match ? match[1].trim() : '';
      let usedCookie = false;

      if (!token) {
        const cookies = parseCookies(req.headers.cookie);
        if (cookies[SESSION_COOKIE_NAME]) {
          token = cookies[SESSION_COOKIE_NAME];
          usedCookie = true;
        }
      }

      if (!token) {
        res.status(401).json({error: 'يرجى تسجيل الدخول للمتابعة.'});
        return;
      }

      // CSRF protection for cookie-authenticated mutating requests
      if (usedCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
        const hasCustomHeader = req.headers['x-requested-with'] === 'EHA-Client';
        const origin = String(req.headers.origin || '');
        const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
        let originMatchesHost = false;
        if (origin && expectedHost) {
          try {
            originMatchesHost = new URL(origin).host === expectedHost;
          } catch {
            originMatchesHost = false;
          }
        }
        if (!hasCustomHeader && !originMatchesHost) {
          res.status(403).json({error: 'طلب غير مصرح به.'});
          return;
        }
      }

      const payload = verifyAuthToken(token);
      if (!payload) {
        res.status(401).json({error: 'انتهت جلسة الدخول، يرجى تسجيل الدخول مجدداً.'});
        return;
      }
      const user = (await findUserById(payload.sub)) || (await findUserByEmail(payload.email));
      if (!user) {
        res.status(401).json({error: 'الحساب غير متوفر أو تم حذفه.'});
        return;
      }
      const subStatus = isUserSubscriptionValid(user);
      if (!subStatus.valid) {
        res.status(403).json({
          error:
            subStatus.reason === 'PENDING_APPROVAL'
              ? 'حسابك بانتظار موافقة مدير المنصة للتفعيل.'
              : subStatus.reason === 'ACCOUNT_REJECTED'
              ? 'تم رفض طلب إنشاء هذا الحساب من قبل المدير.'
              : subStatus.reason === 'ACCOUNT_DISABLED'
              ? 'تم إيقاف هذا الحساب من قبل المدير.'
              : 'انتهت مدة اشتراكك، يرجى التواصل مع المدير لتجديد الاشتراك.',
        });
        return;
      }

      const siteSettings = await getSiteSettings();
      if (
        siteSettings.maintenanceMode &&
        user.role !== 'admin' &&
        !req.path.startsWith('/api/auth/') &&
        req.path !== '/api/site-settings'
      ) {
        res.status(503).json({
          code: 'MAINTENANCE_MODE',
          error:
            siteSettings.maintenanceMessage ||
            'المنصة في وضع الصيانة والتحديث حالياً، يرجى العودة بعد قليل.',
        });
        return;
      }

      (req as AuthedRequest).authUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const user = (req as AuthedRequest).authUser;
    if (!user || user.role !== 'admin') {
      res.status(403).json({error: 'هذه الصلاحية مخصصة لحساب المدير فقط.'});
      return;
    }
    next();
  };

  // Real-time Admin Event Stream (SSE) backed by shared Cloud SQL PostgreSQL
  const adminSseClients = new Set<express.Response>();
  let adminDigestPollTimer: ReturnType<typeof setInterval> | null = null;
  let lastBroadcastDigest = '';
  let lastBroadcastPendingCount = -1;
  let lastBroadcastTotalUsers = -1;

  const notifyAdminSse = (event: string, data: Record<string, unknown>) => {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of adminSseClients) {
      try {
        client.write(payload);
      } catch {
        adminSseClients.delete(client);
      }
    }
  };

  const stopAdminDigestWatcherIfIdle = () => {
    if (adminSseClients.size === 0 && adminDigestPollTimer) {
      clearInterval(adminDigestPollTimer);
      adminDigestPollTimer = null;
    }
  };

  const ensureAdminDigestWatcher = () => {
    if (adminDigestPollTimer || adminSseClients.size === 0) return;
    adminDigestPollTimer = setInterval(() => {
      if (adminSseClients.size === 0) {
        stopAdminDigestWatcherIfIdle();
        return;
      }
      void listPendingUsersSummary()
        .then((summary) => {
          const isInitial = lastBroadcastDigest === '' && lastBroadcastPendingCount === -1;
          const prevCount = lastBroadcastPendingCount;
          const prevTotal = lastBroadcastTotalUsers;
          const prevDigest = lastBroadcastDigest;

          lastBroadcastPendingCount = summary.count;
          lastBroadcastTotalUsers = summary.totalUsersCount;
          lastBroadcastDigest = summary.latestAccountsDigest;

          if (isInitial) return;
          if (summary.latestAccountsDigest === prevDigest && summary.count === prevCount) return;

          const latestPending = summary.latestPending[0];
          const hasMorePending = summary.count > prevCount;
          const hasMoreUsers = summary.totalUsersCount > prevTotal;

          if (hasMorePending && latestPending) {
            notifyAdminSse('pending-user', {
              userId: latestPending.id,
              name: latestPending.name || 'مستخدم جديد',
              userName: latestPending.name || 'مستخدم جديد',
              email: latestPending.email,
              username: latestPending.username || '',
              pendingCount: summary.count,
              totalUsersCount: summary.totalUsersCount,
              accountState: 'pending',
            });
          }
          notifyAdminSse('pending-changed', {
            pendingCount: summary.count,
            latestPending: summary.latestPending,
            totalUsersCount: summary.totalUsersCount,
            latestAccountsDigest: summary.latestAccountsDigest,
          });
          notifyAdminSse('vault-synced', {
            pendingCount: summary.count,
            latestPending: summary.latestPending,
            totalUsersCount: summary.totalUsersCount,
            latestAccountsDigest: summary.latestAccountsDigest,
            userName: hasMorePending ? latestPending?.name : undefined,
            accountState: hasMorePending ? 'pending' : hasMoreUsers ? 'opened' : 'updated',
          });
        })
        .catch(() => {});
    }, 2500);
  };

  const broadcastAdminVaultUpdate = async (
    _req: express.Request,
    opts?: {
      userId?: string;
      userName?: string;
      email?: string;
      username?: string | null;
      isNewAccount?: boolean;
      isNewPending?: boolean;
    }
  ) => {
    try {
      const summary = await listPendingUsersSummary();
      lastBroadcastPendingCount = summary.count;
      lastBroadcastTotalUsers = summary.totalUsersCount;
      lastBroadcastDigest = summary.latestAccountsDigest;

      if (opts?.isNewPending) {
        notifyAdminSse('pending-user', {
          userId: opts.userId || '',
          name: opts.userName || 'مستخدم جديد',
          userName: opts.userName || 'مستخدم جديد',
          email: opts.email || '',
          username: opts.username || '',
          pendingCount: summary.count,
          totalUsersCount: summary.totalUsersCount,
          accountState: 'pending',
        });
      }
      notifyAdminSse('pending-changed', {
        pendingCount: summary.count,
        latestPending: summary.latestPending,
        totalUsersCount: summary.totalUsersCount,
        latestAccountsDigest: summary.latestAccountsDigest,
      });
      notifyAdminSse('vault-synced', {
        pendingCount: summary.count,
        latestPending: summary.latestPending,
        totalUsersCount: summary.totalUsersCount,
        latestAccountsDigest: summary.latestAccountsDigest,
        userName: opts?.isNewAccount || opts?.isNewPending ? opts.userName : undefined,
        accountState: opts?.isNewPending ? 'pending' : opts?.isNewAccount ? 'opened' : 'updated',
      });
    } catch {
      // non-fatal SSE notify error
    }
  };

  // --- Build Version Endpoint (Triggers Auto-Update on Publish) ---
  app.get('/api/version', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.json({buildId: getActiveBuildId()});
  });

  // --- Healthcheck ---
  app.get('/api/health', async (_req, res) => {
    try {
      const dbOk = await checkDatabaseConnection();
      if (!dbOk) {
        res.status(500).json({ok: false, db: 'error'});
        return;
      }
      res.json({
        ok: true,
        db: 'connected',
        buildId: getActiveBuildId(),
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(500).json({ok: false, db: 'error'});
    }
  });

  // --- Authentication & User Management ---
  app.get('/api/auth/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    try {
      res.json({
        configured: await hasAdminConfigured(),
        defaultAdminEmailHint: getDefaultAdminEmailHint(),
      });
    } catch {
      res.status(500).json({error: 'تعذر التحقق من حالة المنصة.'});
    }
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    try {
      const body = req.body as {email?: unknown; password?: unknown; name?: unknown};
      const email = typeof body.email === 'string' ? body.email : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const name = typeof body.name === 'string' ? body.name : undefined;

      const user = await claimInitialAdmin(email, password, name);
      const token = signAuthToken(user);
      setSessionCookie(req, res, token);
      res.json({token, user});
    } catch (error) {
      const code = (error as Error).message;
      if (code === 'ALREADY_CLAIMED') {
        res.status(409).json({error: 'تم تفعيل حساب المدير مسبقاً؛ سجل الدخول مباشرة.'});
        return;
      }
      if (code === 'ADMIN_EMAIL_MISMATCH') {
        res.status(403).json({error: 'تفعيل حساب المدير لأول مرة مسموح فقط ببريد مدير المنصة المعتمد.'});
        return;
      }
      if (code === 'INVALID_EMAIL') {
        res.status(400).json({error: 'يرجى إدخال بريد إلكتروني صحيح.'});
        return;
      }
      if (code === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'يرجى اختيار رمز مرور من ٣ أحرف على الأقل.'});
        return;
      }
      res.status(500).json({error: 'تعذر تفعيل حساب المدير.'});
    }
  });

  // Failed-login throttling (per IP and per account identifier). Stops password
  // guessing and protects the event loop from repeated synchronous scrypt work.
  const loginFailMap = new Map<string, {count: number; resetAt: number}>();
  const LOGIN_FAIL_WINDOW_MS = 15 * 60 * 1000;
  const loginFailLimit = (key: string): number => (key.startsWith('ip:') ? 40 : 10);
  const isLoginBlocked = (key: string): boolean => {
    const entry = loginFailMap.get(key);
    if (!entry) return false;
    if (Date.now() > entry.resetAt) {
      loginFailMap.delete(key);
      return false;
    }
    return entry.count >= loginFailLimit(key);
  };
  const recordLoginFailure = (key: string): void => {
    const now = Date.now();
    if (loginFailMap.size > 5000) {
      for (const [k, v] of loginFailMap.entries()) {
        if (now > v.resetAt) loginFailMap.delete(k);
      }
    }
    const entry = loginFailMap.get(key);
    if (!entry || now > entry.resetAt) {
      loginFailMap.set(key, {count: 1, resetAt: now + LOGIN_FAIL_WINDOW_MS});
    } else {
      entry.count += 1;
    }
  };

  app.post('/api/auth/login', async (req, res) => {
    try {
      const body = req.body as {
        email?: unknown;
        identifier?: unknown;
        username?: unknown;
        password?: unknown;
      };
      const identifier =
        typeof body.identifier === 'string' && body.identifier.trim()
          ? body.identifier
          : typeof body.email === 'string' && body.email.trim()
          ? body.email
          : typeof body.username === 'string'
          ? body.username
          : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!identifier.trim() || !password) {
        res.status(400).json({error: 'يرجى إدخال البريد أو اسم المستخدم والرمز.'});
        return;
      }

      const loginIpKey = `ip:${String(req.ip || 'unknown')}`;
      const loginIdKey = `id:${identifier.trim().toLowerCase().replace(/\s+/g, '').slice(0, 200)}`;
      if (isLoginBlocked(loginIpKey) || isLoginBlocked(loginIdKey)) {
        res.status(429).json({
          error: 'محاولات دخول خاطئة كثيرة، يرجى الانتظار ١٥ دقيقة ثم المحاولة مجدداً.',
        });
        return;
      }

      const result = await authenticateUser(identifier, password);
      if ('error' in result) {
        if (result.error === 'PENDING_APPROVAL') {
          res.status(403).json({
            code: 'PENDING_APPROVAL',
            error: 'تم استلام طلب حسابك بنجاح، وهو الآن بانتظار موافقة مدير المنصة لتفعيله.',
          });
          return;
        }
        if (result.error === 'ACCOUNT_REJECTED') {
          res.status(403).json({
            error: 'عذراً، لم تتم الموافقة على طلب هذا الحساب من قبل الإدارة.',
          });
          return;
        }
        if (result.error === 'ACCOUNT_DISABLED') {
          res.status(403).json({error: 'تم إيقاف هذا الحساب مؤقتاً من قبل المدير.'});
          return;
        }
        if (result.error === 'SUBSCRIPTION_EXPIRED') {
          res.status(403).json({
            error: 'انتهت مدة اشتراكك، يرجى التواصل مع المدير لتجديد الاشتراك.',
          });
          return;
        }
        recordLoginFailure(loginIpKey);
        recordLoginFailure(loginIdKey);
        res.status(401).json({error: 'بيانات الدخول غير صحيحة.'});
        return;
      }

      loginFailMap.delete(loginIdKey);
      await logUserActivity(result.user.id, 'login', 'تسجيل الدخول إلى المنصة');
      await broadcastAdminVaultUpdate(req, {
        userId: result.user.id,
        userName: result.user.name,
        email: result.user.email,
        username: result.user.username,
        isNewAccount: false,
      });
      const token = signAuthToken(result.user);
      setSessionCookie(req, res, token);
      res.json({token, user: result.user});
    } catch {
      res.status(500).json({error: 'تعذر إتمام تسجيل الدخول.'});
    }
  });

  app.post('/api/auth/firebase-google', async (req, res) => {
    try {
      const body = (req.body || {}) as {idToken?: unknown};
      const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
      if (!idToken) {
        res.status(400).json({error: 'رمز التحقق من Google مفقود.'});
        return;
      }

      let verifiedEmail = '';
      let verifiedEmailFlag = false;
      let displayName: string | undefined;

      try {
        const {adminAuth} = await import('./src/lib/firebase-admin.ts');
        const decoded = await adminAuth.verifyIdToken(idToken);
        if (decoded?.email) {
          verifiedEmail = decoded.email;
          verifiedEmailFlag = Boolean(decoded.email_verified);
          displayName = typeof decoded.name === 'string' ? decoded.name : undefined;
        }
      } catch {
        // Fallback to Identity Toolkit REST lookup using project config
      }

      if (!verifiedEmail) {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        if (!fsSync.existsSync(cfgPath)) {
          res.status(503).json({error: 'إعدادات المصادقة السحابية غير مكتملة بعد.'});
          return;
        }
        const cfg = JSON.parse(fsSync.readFileSync(cfgPath, 'utf8')) as {apiKey?: string};
        if (!cfg.apiKey) {
          res.status(503).json({error: 'مفتاح التحقق غير مهيأ.'});
          return;
        }

        const verifyRes = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({idToken}),
          }
        );
        if (!verifyRes.ok) {
          res.status(401).json({error: 'تعذر التحقق من جلسة Google؛ أعد المحاولة.'});
          return;
        }
        const verifyJson = (await verifyRes.json()) as {
          users?: Array<{
            email?: string;
            emailVerified?: boolean;
            displayName?: string;
          }>;
        };
        const fbUser = verifyJson.users?.[0];
        if (fbUser?.email) {
          verifiedEmail = fbUser.email;
          verifiedEmailFlag = Boolean(fbUser.emailVerified);
          displayName = fbUser.displayName;
        }
      }

      if (!verifiedEmail || !verifiedEmailFlag) {
        res.status(401).json({error: 'يجب أن يكون بريد Google موثقاً ومفعّلاً.'});
        return;
      }

      const result = await loginWithVerifiedGoogle({
        email: verifiedEmail,
        name: displayName,
      });

      if ('error' in result) {
        if (result.error === 'PENDING_APPROVAL') {
          await broadcastAdminVaultUpdate(req, {
            userId: result.pendingUser?.id || '',
            userName: result.pendingUser?.name || displayName || verifiedEmail.split('@')[0],
            email: result.pendingUser?.email || verifiedEmail,
            username: result.pendingUser?.username || verifiedEmail.split('@')[0],
            isNewPending: true,
            isNewAccount: true,
          });
          res.status(202).json({
            pendingApproval: true,
            email: verifiedEmail,
            username: result.pendingUser?.username || verifiedEmail.split('@')[0],
            name: displayName || verifiedEmail.split('@')[0],
            message:
              'تم استلام طلب حسابك عبر Google وهو الآن بانتظار موافقة مدير المنصة لتفعيله.',
          });
          return;
        }
        if (result.error === 'ACCOUNT_REJECTED') {
          res.status(403).json({error: 'لم تتم الموافقة على هذا الحساب من قبل الإدارة.'});
          return;
        }
        if (result.error === 'ACCOUNT_DISABLED') {
          res.status(403).json({error: 'تم إيقاف هذا الحساب مؤقتاً من قبل المدير.'});
          return;
        }
        if (result.error === 'SUBSCRIPTION_EXPIRED') {
          res.status(403).json({error: 'انتهت مدة اشتراكك، يرجى التواصل مع المدير.'});
          return;
        }
        res.status(400).json({error: 'البريد الإلكتروني غير صالح.'});
        return;
      }

      await logUserActivity(result.user.id, 'login_google', 'تسجيل الدخول عبر Google');
      await broadcastAdminVaultUpdate(req, {
        userId: result.user.id,
        userName: result.user.name,
        email: result.user.email,
        username: result.user.username,
        isNewAccount: Boolean(result.isNewAccount),
      });
      const token = signAuthToken(result.user);
      setSessionCookie(req, res, token);
      res.json({token, user: result.user});
    } catch {
      res.status(500).json({error: 'تعذر إتمام تسجيل الدخول عبر Google.'});
    }
  });

  const authRateMap = new Map<string, {count: number; resetAt: number}>();
  const checkAuthRateLimit = (key: string, maxAttempts = 1000): boolean => {
    const now = Date.now();
    if (authRateMap.size > 5000) {
      for (const [k, v] of authRateMap.entries()) {
        if (now > v.resetAt) authRateMap.delete(k);
      }
    }
    const entry = authRateMap.get(key);
    if (!entry || now > entry.resetAt) {
      authRateMap.set(key, {count: 1, resetAt: now + 15 * 60 * 1000});
      return true;
    }
    if (entry.count >= maxAttempts) return false;
    entry.count += 1;
    return true;
  };

  app.post('/api/auth/register', async (req, res) => {
    const ip = String(req.ip || 'unknown');
    if (!checkAuthRateLimit(`reg:${ip}`, 60)) {
      res.status(429).json({error: 'تم إرسال طلبات كثيرة مؤقتاً، يرجى المحاولة بعد قليل.'});
      return;
    }
    try {
      const body = req.body as {
        email?: unknown;
        username?: unknown;
        name?: unknown;
        password?: unknown;
      };
      const email = typeof body.email === 'string' ? body.email : '';
      const username = typeof body.username === 'string' ? body.username : '';
      const name = typeof body.name === 'string' ? body.name : '';
      const password = typeof body.password === 'string' ? body.password : '';

      const {user, recoveryCode} = await registerPublicUser({
        email,
        username,
        name: name || username || email.split('@')[0],
        password,
      });
      if (user.approvalStatus === 'approved') {
        await logUserActivity(user.id, 'register', 'إنشاء حساب جديد وتفعيله تلقائياً');
        await broadcastAdminVaultUpdate(req, {
          userId: user.id,
          userName: user.name,
          email: user.email,
          username: user.username,
          isNewAccount: true,
          isNewPending: false,
        });
        const token = signAuthToken(user);
        setSessionCookie(req, res, token);
        res.status(201).json({
          pendingApproval: false,
          token,
          user,
          recoveryCode,
          message: 'تم إنشاء حسابك وتفعيله بنجاح!',
        });
        return;
      }
      await logUserActivity(user.id, 'register', 'طلب إنشاء حساب جديد (بانتظار موافقة المدير)');
      await broadcastAdminVaultUpdate(req, {
        userId: user.id,
        userName: user.name,
        email: user.email,
        username: user.username,
        isNewAccount: true,
        isNewPending: true,
      });
      res.status(201).json({
        pendingApproval: true,
        user,
        recoveryCode,
        message: 'تم إرسال طلب إنشاء حسابك إلى مدير المنصة؛ سيتم تفعيل دخولك فور الموافقة عليه.',
      });
    } catch (error) {
      const code = (error as Error).message || '';
      if (code === 'ALREADY_PENDING') {
        res.status(409).json({
          code: 'ALREADY_PENDING',
          error: 'تم استلام طلب هذا الحساب مسبقاً وهو الآن بانتظار موافقة مدير المنصة لتفعيله.',
        });
        return;
      }
      if (code === 'INVALID_REAL_NAME' || code === 'INVALID_NAME') {
        res.status(400).json({error: 'يرجى كتابة اسمك الحقيقي الكامل (الاسم الثنائي على الأقل مثل: أحمد علي).'});
        return;
      }
      if (code === 'SHORT_USERNAME' || code === 'INVALID_USERNAME') {
        res.status(400).json({error: 'اسم المستخدم قصير جداً أو غير صالح، يجب أن يتكون من 4 أحرف أو أرقام إنجليزية على الأقل.'});
        return;
      }
      if (code === 'INVALID_REAL_EMAIL' || code === 'INVALID_EMAIL') {
        res.status(400).json({error: 'يرجى إدخال بريد إلكتروني حقيقي وصالح (مثل name@gmail.com) لتفعيل واستعادة الحساب.'});
        return;
      }
      if (code === 'SIMPLE_PASSWORD' || code === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'كلمة المرور بسيطة جداً أو مكررة، يجب أن تتكون من 6 خانات على الأقل وتجمع بين الأحرف والأرقام.'});
        return;
      }
      if (code === 'EMAIL_TAKEN') {
        res.status(409).json({error: 'هذا البريد الإلكتروني مسجل مسبقاً.'});
        return;
      }
      if (code === 'USERNAME_TAKEN') {
        res.status(409).json({error: 'اسم المستخدم هذا محجوز لحساب آخر.'});
        return;
      }
      res.status(500).json({error: 'تعذر إنشاء الحساب حالياً.'});
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    const ip = String(req.ip || 'unknown');
    if (!checkAuthRateLimit(`rst:${ip}`, 10)) {
      res.status(429).json({error: 'محاولات متكررة كثيرة، يرجى الانتظار ١٥ دقيقة ثم المحاولة.'});
      return;
    }
    try {
      const body = req.body as {
        identifier?: unknown;
        recoveryCode?: unknown;
        newPassword?: unknown;
      };
      const identifier = typeof body.identifier === 'string' ? body.identifier : '';
      const recoveryCode = typeof body.recoveryCode === 'string' ? body.recoveryCode : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      const {user, nextRecoveryCode} = await resetPasswordWithRecoveryCode({
        identifier,
        recoveryCode,
        newPassword,
      });
      const token = signAuthToken(user);
      setSessionCookie(req, res, token);
      await logUserActivity(user.id, 'password_reset', 'استعادة كلمة المرور');
      res.json({token, user, nextRecoveryCode});
    } catch (error) {
      const code = (error as Error).message || '';
      if (code === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'رمز الدخول الجديد يجب أن يكون ٣ أحرف على الأقل.'});
        return;
      }
      if (code === 'ACCOUNT_DISABLED') {
        res.status(403).json({error: 'تم إيقاف هذا الحساب من قبل المدير.'});
        return;
      }
      res.status(400).json({error: 'البريد/اسم المستخدم أو رمز الاسترداد غير صحيح.'});
    }
  });

  app.post('/api/profile/recovery-code', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const recoveryCode = await regenerateRecoveryCode(user.id);
    if (!recoveryCode) {
      res.status(404).json({error: 'الحساب غير موجود.'});
      return;
    }
    await logUserActivity(user.id, 'recovery_code', 'إصدار رمز استرداد جديد');
    res.json({recoveryCode});
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    const user = (req as AuthedRequest).authUser!;
    const freshToken = signAuthToken(user);
    setSessionCookie(req, res, freshToken);
    res.json({user, token: freshToken});
  });

  // --- User Profile & Progress ---
  app.get('/api/profile/me', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const stats = await getUserProfileStats(user.id);
    res.json({user, ...stats});
  });

  app.patch('/api/profile/me', requireAuth, async (req, res) => {
    try {
      const user = (req as AuthedRequest).authUser!;
      const body = req.body as {
        name?: unknown;
        username?: unknown;
        bio?: unknown;
        specialty?: unknown;
        avatarUrl?: unknown;
        newPassword?: unknown;
      };
      const updated = await updateOwnProfile(user.id, {
        name: typeof body.name === 'string' ? body.name : undefined,
        username: typeof body.username === 'string' ? body.username : undefined,
        bio: typeof body.bio === 'string' ? body.bio : undefined,
        specialty: typeof body.specialty === 'string' ? body.specialty : undefined,
        avatarUrl:
          body.avatarUrl === null
            ? null
            : typeof body.avatarUrl === 'string'
            ? body.avatarUrl
            : undefined,
        newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
      });
      if (!updated) {
        res.status(404).json({error: 'الحساب غير موجود.'});
        return;
      }
      const token = signAuthToken(updated);
      setSessionCookie(req, res, token);
      await logUserActivity(updated.id, 'profile_update', 'تحديث الملف الشخصي');
      await broadcastAdminVaultUpdate(req);
      res.json({user: updated, token});
    } catch (error) {
      const msg = (error as Error).message || '';
      if (msg === 'INVALID_USERNAME') {
        res.status(400).json({error: 'اسم المستخدم يجب أن يكون بأحرف أو أرقام إنجليزية (٢–٤٠ حرف).'});
        return;
      }
      if (msg === 'USERNAME_TAKEN') {
        res.status(409).json({error: 'اسم المستخدم هذا محجوز لمستخدم آخر.'});
        return;
      }
      if (msg === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'الرمز الجديد يجب أن يكون ٣ أحرف على الأقل.'});
        return;
      }
      if (msg === 'INVALID_AVATAR') {
        res.status(400).json({error: 'صيغة الصورة غير مدعومة أو حجمها كبير جداً.'});
        return;
      }
      res.status(500).json({error: 'تعذر تحديث الملف الشخصي.'});
    }
  });

  app.delete('/api/profile/me', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    if (user.role === 'admin') {
      res.status(403).json({error: 'لا يمكن لمدير المنصة حذف حسابه.'});
      return;
    }
    const ok = await softDeleteUserAccount(user.id);
    if (!ok) {
      res.status(400).json({error: 'تعذر حذف الحساب.'});
      return;
    }
    clearSessionCookie(req, res);
    await broadcastAdminVaultUpdate(req);
    res.json({ok: true, message: 'تم جدولة حذف الحساب. يمكنك استرجاعه خلال أسبوع بمجرد تسجيل الدخول.'});
  });

  app.post('/api/profile/deactivate', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    if (user.role === 'admin') {
      res.status(403).json({error: 'لا يمكن لمدير المنصة إلغاء تنشيط حسابه.'});
      return;
    }
    const updated = await updateUserAccount(user.id, {isActive: false});
    if (!updated) {
      res.status(400).json({error: 'تعذر إلغاء تنشيط الحساب.'});
      return;
    }
    clearSessionCookie(req, res);
    await broadcastAdminVaultUpdate(req);
    res.json({ok: true, message: 'تم إلغاء تنشيط الحساب. يمكنك تفعيله مجدداً في أي وقت بمجرد تسجيل الدخول.'});
  });

  app.post('/api/activity/track', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      actionKey?: unknown;
      actionLabel?: unknown;
      section?: unknown;
      detail?: unknown;
    };
    const rawKey =
      typeof body.actionKey === 'string' && body.actionKey.trim()
        ? body.actionKey
        : typeof body.section === 'string' && body.section.trim()
        ? `open_${body.section}`
        : 'browse';
    const actionKey = rawKey.trim().slice(0, 60);
    const actionLabel =
      typeof body.actionLabel === 'string' && body.actionLabel.trim()
        ? body.actionLabel.trim().slice(0, 80)
        : 'تصفح قسم في المنصة';
    const detail = typeof body.detail === 'string' ? body.detail.trim().slice(0, 140) : undefined;
    await logUserActivity(user.id, actionKey, actionLabel, detail);
    res.json({ok: true});
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.json({users: await listUsersWithStats()});
  });

  app.post('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
    try {
      const body = req.body as {
        email?: unknown;
        username?: unknown;
        name?: unknown;
        password?: unknown;
        role?: unknown;
        subscriptionMonths?: unknown;
      };
      const email = typeof body.email === 'string' ? body.email : '';
      const username = typeof body.username === 'string' ? body.username : '';
      const name = typeof body.name === 'string' ? body.name : '';
      const password = typeof body.password === 'string' ? body.password : '';
      const role = body.role === 'admin' ? 'admin' : 'user';
      const subscriptionMonths =
        typeof body.subscriptionMonths === 'number' && Number.isFinite(body.subscriptionMonths)
          ? body.subscriptionMonths
          : null;

      const user = await createUserAccount({
        email,
        username,
        name,
        password,
        role,
        subscriptionMonths,
      });
      await broadcastAdminVaultUpdate(req, {
        userId: user.id,
        userName: user.name,
        email: user.email,
        username: user.username,
        isNewAccount: true,
        isNewPending: false,
      });
      res.status(201).json({user});
    } catch (error) {
      const msg = (error as Error).message || '';
      if (msg === 'INVALID_EMAIL') {
        res.status(400).json({error: 'البريد الإلكتروني غير صالح.'});
        return;
      }
      if (msg === 'INVALID_USERNAME') {
        res.status(400).json({error: 'اسم المستخدم يجب أن يكون بأحرف أو أرقام إنجليزية (٢–٤٠ حرف).'});
        return;
      }
      if (msg === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'يجب أن يكون الرمز من ٣ أحرف على الأقل.'});
        return;
      }
      if (msg.includes('UNIQUE')) {
        res.status(409).json({error: 'هذا البريد أو اسم المستخدم مسجّل مسبقاً.'});
        return;
      }
      res.status(500).json({error: 'تعذر إضافة المستخدم.'});
    }
  });

  app.get('/api/admin/events', async (req, res) => {
    try {
      const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
      const authHeader = req.headers.authorization || '';
      const bearer = /^Bearer\s+(.+)$/i.exec(authHeader)?.[1]?.trim() || '';
      const cookieToken = parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME] || '';
      const token = queryToken || bearer || cookieToken;
      const payload = token ? verifyAuthToken(token) : null;
      const user = payload
        ? (await findUserById(payload.sub)) || (await findUserByEmail(payload.email))
        : null;
      if (!user || user.role !== 'admin') {
        res.status(401).end();
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      const initialSummary = await listPendingUsersSummary();
      lastBroadcastPendingCount = initialSummary.count;
      lastBroadcastTotalUsers = initialSummary.totalUsersCount;
      lastBroadcastDigest = initialSummary.latestAccountsDigest;

      res.write(
        `event: pending-snapshot\ndata: ${JSON.stringify({
          pendingCount: initialSummary.count,
          latestPending: initialSummary.latestPending,
          totalUsersCount: initialSummary.totalUsersCount,
          latestAccountsDigest: initialSummary.latestAccountsDigest,
        })}\n\n`
      );
      adminSseClients.add(res);
      ensureAdminDigestWatcher();

      const keepalive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepalive);
          adminSseClients.delete(res);
          stopAdminDigestWatcherIfIdle();
        }
      }, 20000);

      req.on('close', () => {
        clearInterval(keepalive);
        adminSseClients.delete(res);
        stopAdminDigestWatcherIfIdle();
      });
    } catch {
      if (!res.headersSent) res.status(500).end();
    }
  });

  app.get('/api/admin/pending-count', requireAuth, requireAdmin, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    const summary = await listPendingUsersSummary();
    res.json({
      count: summary.count,
      latestPending: summary.latestPending,
      totalUsersCount: summary.totalUsersCount,
      latestAccountsDigest: summary.latestAccountsDigest,
    });
  });

  app.post('/api/admin/users/:id/approve', requireAuth, requireAdmin, async (req, res) => {
    const targetId = String(req.params.id || '');
    const body = (req.body || {}) as {subscriptionMonths?: unknown};
    const subscriptionMonths =
      typeof body.subscriptionMonths === 'number' && Number.isFinite(body.subscriptionMonths)
        ? body.subscriptionMonths
        : null;
    const user = await approveUserAccount(targetId, subscriptionMonths);
    if (!user) {
      res.status(404).json({error: 'المستخدم غير موجود.'});
      return;
    }
    await broadcastAdminVaultUpdate(req, {
      userId: user.id,
      userName: user.name,
      email: user.email,
      username: user.username,
      isNewAccount: true,
      isNewPending: false,
    });
    res.json({user});
  });

  app.post('/api/admin/users/:id/reject', requireAuth, requireAdmin, async (req, res) => {
    const targetId = String(req.params.id || '');
    const user = await rejectUserAccount(targetId);
    if (!user) {
      res.status(404).json({error: 'المستخدم غير موجود.'});
      return;
    }
    await broadcastAdminVaultUpdate(req);
    res.json({user});
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
    try {
      const targetId = String(req.params.id || '');
      const body = req.body as {
        addMonths?: unknown;
        setMonths?: unknown;
        isActive?: unknown;
        newPassword?: unknown;
        name?: unknown;
        username?: unknown;
        email?: unknown;
        role?: unknown;
        approvalStatus?: unknown;
        allowedSections?: unknown;
        allowHideBranding?: unknown;
      };
      const targetUser = await findUserById(targetId);
      if (!targetUser) {
        res.status(404).json({error: 'المستخدم غير موجود.'});
        return;
      }
      if (targetUser.role === 'admin' && body.isActive === false) {
        res.status(403).json({error: 'لا يمكن إلغاء تنشيط حساب المدير.'});
        return;
      }
      const updated = await updateUserAccount(targetId, {
        addMonths:
          typeof body.addMonths === 'number' && Number.isFinite(body.addMonths)
            ? body.addMonths
            : undefined,
        setMonths:
          body.setMonths === null
            ? null
            : typeof body.setMonths === 'number' && Number.isFinite(body.setMonths)
            ? body.setMonths
            : undefined,
        isActive: typeof body.isActive === 'boolean' ? body.isActive : undefined,
        newPassword: typeof body.newPassword === 'string' ? body.newPassword : undefined,
        name: typeof body.name === 'string' ? body.name : undefined,
        username: typeof body.username === 'string' ? body.username : undefined,
        email: typeof body.email === 'string' ? body.email : undefined,
        role: body.role === 'admin' || body.role === 'user' ? body.role : undefined,
        approvalStatus:
          body.approvalStatus === 'approved' ||
          body.approvalStatus === 'pending' ||
          body.approvalStatus === 'rejected'
            ? body.approvalStatus
            : undefined,
        allowedSections:
          body.allowedSections === null
            ? null
            : Array.isArray(body.allowedSections)
            ? body.allowedSections.filter((s): s is string => typeof s === 'string')
            : undefined,
        allowHideBranding:
          typeof body.allowHideBranding === 'boolean' ? body.allowHideBranding : undefined,
      });
      if (!updated) {
        res.status(404).json({error: 'المستخدم غير موجود.'});
        return;
      }
      await broadcastAdminVaultUpdate(req);
      res.json({user: updated});
    } catch (error) {
      const msg = (error as Error).message || '';
      if (msg === 'INVALID_PASSWORD') {
        res.status(400).json({error: 'يجب أن يكون الرمز الجديد ٣ أحرف على الأقل.'});
        return;
      }
      if (msg === 'INVALID_EMAIL') {
        res.status(400).json({error: 'البريد الإلكتروني غير صالح.'});
        return;
      }
      if (msg === 'INVALID_USERNAME') {
        res.status(400).json({error: 'اسم المستخدم يجب أن يكون بأحرف أو أرقام إنجليزية.'});
        return;
      }
      if (msg === 'EMAIL_TAKEN' || msg === 'USERNAME_TAKEN') {
        res.status(409).json({error: 'هذا البريد أو اسم المستخدم مستخدم مسبقاً.'});
        return;
      }
      res.status(500).json({error: 'تعذر تحديث بيانات المستخدم.'});
    }
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const targetId = String(req.params.id || '');
    if (targetId === authUser.id) {
      res.status(400).json({error: 'لا يمكنك حذف حسابك الحالي أثناء تسجيل الدخول.'});
      return;
    }
    const targetUser = await findUserById(targetId);
    if (targetUser?.role === 'admin') {
      res.status(403).json({error: 'لا يمكن حذف حساب المدير.'});
      return;
    }
    const deleted = await deleteUserAccount(targetId);
    if (!deleted) {
      res.status(404).json({error: 'المستخدم غير موجود.'});
      return;
    }
    await broadcastAdminVaultUpdate(req);
    res.json({ok: true});
  });

  // --- Site Settings (Full Admin Control) & Vault Backup/Restore ---
  app.get('/api/site-settings', requireAuth, async (_req, res) => {
    res.json({settings: await getSiteSettings()});
  });

  app.patch('/api/admin/site-settings', requireAuth, requireAdmin, async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as Record<string, unknown>;
    const updated = await updateSiteSettings({
      announcementBanner:
        typeof body.announcementBanner === 'string' ? body.announcementBanner : undefined,
      requireManualApproval:
        typeof body.requireManualApproval === 'boolean' ? body.requireManualApproval : undefined,
      maintenanceMode:
        typeof body.maintenanceMode === 'boolean' ? body.maintenanceMode : undefined,
      maintenanceMessage:
        typeof body.maintenanceMessage === 'string' ? body.maintenanceMessage : undefined,
      disabledBuiltInSections: Array.isArray(body.disabledBuiltInSections)
        ? body.disabledBuiltInSections.filter((s): s is string => typeof s === 'string')
        : undefined,
      siteTagline: typeof body.siteTagline === 'string' ? body.siteTagline : undefined,
    });
    await logUserActivity(authUser.id, 'admin_site_settings', 'تحديث إعدادات المنصة العامة');
    await broadcastAdminVaultUpdate(req);
    res.json({settings: updated});
  });

  app.get('/api/admin/vault/export', requireAuth, requireAdmin, async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.json({vault: await exportUsersVault()});
  });

  app.get('/api/admin/export-source-zip', requireAuth, requireAdmin, async (req, res) => {
    try {
      const authUser = (req as AuthedRequest).authUser!;
      const {default: JSZip} = await import('jszip');
      const zip = new JSZip();
      const rootDir = process.cwd();

      const excludedDirs = new Set([
        'node_modules',
        '.git',
        '.aistudio',
        'dist',
        'dev-dist',
        '.next',
        '.cache',
        'tmp',
        '.tmp',
        'coverage',
        // Runtime data: session signing secret, users backup, uploaded files.
        'eha-data',
      ]);

      const shouldSkipFile = (relPath: string, name: string, size: number) => {
        if (size > 20 * 1024 * 1024) return true;
        const lower = name.toLowerCase();
        if (lower.startsWith('.env') && lower !== '.env.example') return true;
        if (lower === '.hmac-secret' || lower === 'users-backup.json') return true;
        if (
          lower.endsWith('.db') ||
          lower.endsWith('.sqlite') ||
          lower.endsWith('.sqlite3') ||
          lower.endsWith('.zip') ||
          lower.endsWith('.log')
        ) {
          return true;
        }
        const normalized = relPath.replace(/\\/g, '/');
        if (normalized.startsWith('public/assets/aistudio/')) return true;
        return false;
      };

      const walkAndAdd = async (dirAbs: string, relPrefix: string) => {
        const entries = await fs.readdir(dirAbs, {withFileTypes: true});
        for (const entry of entries) {
          const abs = path.join(dirAbs, entry.name);
          const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            if (excludedDirs.has(entry.name)) continue;
            if (rel.replace(/\\/g, '/') === 'public/assets/aistudio') continue;
            await walkAndAdd(abs, rel);
          } else if (entry.isFile()) {
            const stat = await fs.stat(abs);
            if (shouldSkipFile(rel, entry.name, stat.size)) continue;
            const buf = await fs.readFile(abs);
            zip.file(`eha-app/${rel.replace(/\\/g, '/')}`, buf);
          }
        }
      };

      await walkAndAdd(rootDir, '');
      const zipBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: {level: 6},
      });

      await logUserActivity(authUser.id, 'admin_export_source', 'تنزيل كود البرنامج الكامل ZIP');
      const dateStr = new Date().toISOString().slice(0, 10);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="eha-source-code-${dateStr}.zip"`
      );
      res.send(zipBuffer);
    } catch (err) {
      console.error('Source zip export error:', err);
      res.status(500).json({error: 'تعذر ضغط كود البرنامج في ملف مضغوط حالياً.'});
    }
  });

  app.post('/api/admin/vault/import', requireAuth, requireAdmin, async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as {vault?: unknown};
    const vaultPayload =
      body.vault && typeof body.vault === 'object'
        ? (body.vault as Parameters<typeof importUsersVault>[0])
        : (req.body as Parameters<typeof importUsersVault>[0]);
    const stats = await importUsersVault(vaultPayload);
    await logUserActivity(
      authUser.id,
      'admin_vault_import',
      `استيراد خزنة المستخدمين (${stats.restoredUsers} مستخدم، ${stats.restoredFeatures} ميزة)`
    );
    await broadcastAdminVaultUpdate(req, {
      userName: stats.addedUserNames[0],
      isNewAccount: stats.addedUserNames.length > 0,
    });
    res.json({ok: true, ...stats, users: await listUsersWithStats()});
  });

  app.post('/api/admin/sync-signup-requests', requireAuth, requireAdmin, async (req, res) => {
    const body = (req.body || {}) as {
      requests?: Array<{
        email?: unknown;
        username?: unknown;
        name?: unknown;
        status?: unknown;
        createdAt?: unknown;
      }>;
    };
    const rawList = Array.isArray(body.requests) ? body.requests : [];
    const normalized = rawList
      .filter((r): r is NonNullable<typeof r> => Boolean(r && typeof r === 'object'))
      .slice(0, 100)
      .map((r) => ({
        email: typeof r.email === 'string' ? r.email : '',
        username: typeof r.username === 'string' ? r.username : null,
        name: typeof r.name === 'string' ? r.name : '',
        status: typeof r.status === 'string' ? r.status : 'pending',
        createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
      }));
    const stats = await importGoogleSignupRequests(normalized);
    if (stats.imported > 0) {
      await broadcastAdminVaultUpdate(req, {
        userName: normalized[0]?.name || undefined,
        isNewAccount: true,
        isNewPending: true,
      });
    }
    res.json({ok: true, ...stats});
  });

  app.post('/api/admin/sync-peer', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const summary = await listPendingUsersSummary();
      res.json({
        reachable: true,
        peerHost: 'shared-database',
        importedUsers: 0,
        addedUserNames: [],
        pendingCount: summary.count,
        latestPending: summary.latestPending,
        totalUsersCount: summary.totalUsersCount,
        latestAccountsDigest: summary.latestAccountsDigest,
      });
    } catch {
      res.json({reachable: false, reason: 'SYNC_ERROR'});
    }
  });

  // --- Admin Custom Features Manager & Visibility ---
  app.get('/api/features', requireAuth, async (_req, res) => {
    res.json({features: await listCustomFeatures()});
  });

  app.post('/api/admin/features', requireAuth, requireAdmin, async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const body = req.body as {
      titleAr?: unknown;
      titleEn?: unknown;
      description?: unknown;
      sectionUrl?: unknown;
      iconName?: unknown;
    };
    const titleAr = typeof body.titleAr === 'string' ? body.titleAr.trim() : '';
    const titleEn = typeof body.titleEn === 'string' ? body.titleEn.trim() : titleAr;
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const sectionUrl = typeof body.sectionUrl === 'string' ? body.sectionUrl.trim() : '';
    const iconName = typeof body.iconName === 'string' ? body.iconName.trim() : 'Sparkles';

    if (!titleAr || !sectionUrl) {
      res.status(400).json({error: 'يرجى إدخال اسم الميزة والرابط أو القسم.'});
      return;
    }
    if (
      sectionUrl.startsWith('http://') ||
      sectionUrl.startsWith('https://') ||
      sectionUrl.startsWith('#') ||
      sectionUrl.startsWith('/')
    ) {
      const feature = await createCustomFeature({
        titleAr,
        titleEn,
        description,
        sectionUrl,
        iconName,
        createdBy: authUser.id,
      });
      await broadcastAdminVaultUpdate(req);
      res.status(201).json({feature});
      return;
    }
    res.status(400).json({error: 'الرابط غير صالح؛ يجب أن يبدأ بـ https:// أو # أو /.'});
  });

  app.delete('/api/admin/features/:id', requireAuth, requireAdmin, async (req, res) => {
    const ok = await deleteCustomFeature(String(req.params.id || ''));
    if (!ok) {
      res.status(404).json({error: 'الميزة غير موجودة.'});
      return;
    }
    await broadcastAdminVaultUpdate(req);
    res.json({ok: true});
  });

  // --- EHA-D (19 Governmental / Royal Institutions Vault — Admin Only) ---
  app.get('/api/eha-d/summary', requireAuth, requireAdmin, async (_req, res) => {
    res.json({counts: await getEhaDCountsByDepartment()});
  });

  app.get('/api/eha-d/items', requireAuth, requireAdmin, async (req, res) => {
    const departmentId =
      typeof req.query.departmentId === 'string' ? req.query.departmentId.trim() : '';
    if (departmentId && !EHA_INSTITUTION_IDS.has(departmentId)) {
      res.status(400).json({error: 'الجهة المحددة غير صالحة.'});
      return;
    }
    res.json({items: await listEhaDItems(departmentId || undefined)});
  });

  app.post('/api/eha-d/items', requireAuth, requireAdmin, async (req, res) => {
    try {
      const body = req.body as {
        departmentId?: unknown;
        title?: unknown;
        fileName?: unknown;
        mimeType?: unknown;
        fileBase64?: unknown;
      };

      const departmentId =
        typeof body.departmentId === 'string' ? body.departmentId.trim() : '';
      if (!EHA_INSTITUTION_IDS.has(departmentId)) {
        res.status(400).json({error: 'يرجى اختيار جهة رسمية صالحة.'});
        return;
      }

      const fileName =
        typeof body.fileName === 'string' && body.fileName.trim()
          ? path.basename(body.fileName.trim())
          : 'document.bin';
      const mimeType =
        typeof body.mimeType === 'string' && body.mimeType.trim()
          ? body.mimeType.trim()
          : 'application/octet-stream';
      const fileBase64 =
        typeof body.fileBase64 === 'string'
          ? body.fileBase64.replace(/^data:[^;]+;base64,/, '').trim()
          : '';

      if (!fileBase64) {
        res.status(400).json({error: 'يرجى اختيار مستند أو صورة للرفع.'});
        return;
      }

      const buffer = Buffer.from(fileBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 500 * 1024 * 1024) {
        res.status(400).json({error: 'الملف فارغ أو غير صالح.'});
        return;
      }

      const title =
        typeof body.title === 'string' && body.title.trim()
          ? body.title.trim().slice(0, 180)
          : fileName;

      const user = (req as AuthedRequest).authUser!;
      const item = await saveEhaDItem({
        departmentId,
        title,
        originalName: fileName,
        mimeType,
        buffer,
        uploadedByEmail: user.email,
      });

      res.status(201).json({item});
    } catch (error) {
      console.error('EHA-D upload error:', error);
      res.status(500).json({error: 'تعذر حفظ الملف داخل الأرشيف.'});
    }
  });

  app.get('/api/eha-d/items/:id/file', requireAuth, requireAdmin, async (req, res) => {
    try {
      const item = await getEhaDItemById(String(req.params.id || ''));
      if (!item) {
        res.status(404).json({error: 'الملف غير موجود.'});
        return;
      }
      const filePath = resolveSafeUploadPath(item.storedFilename);
      if (!filePath) {
        res.status(400).json({error: 'مسار غير صالح.'});
        return;
      }
      const data = await fs.readFile(filePath);
      const isDownload = req.query.download === '1';
      const safeName = item.originalName.replace(/["\r\n]/g, '_');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', item.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(safeName)}`
      );
      res.send(data);
    } catch {
      res.status(404).json({error: 'تعذر قراءة الملف المحفوظ.'});
    }
  });

  app.delete('/api/eha-d/items/:id', requireAuth, requireAdmin, async (req, res) => {
    const authUser = (req as AuthedRequest).authUser!;
    const item = await getEhaDItemById(String(req.params.id || ''));
    if (!item) {
      res.status(404).json({error: 'العنصر غير موجود.'});
      return;
    }
    if (authUser.role !== 'admin' && item.uploadedByEmail !== authUser.email) {
      res.status(403).json({error: 'لا تملك صلاحية حذف هذا الملف.'});
      return;
    }
    await deleteEhaDItem(item.id);
    res.json({ok: true});
  });

  // --- Handwritten Photo -> Clean Digital Typed Text ---
  const runHandwritingOcr = async (
    body: {
      images?: Array<{base64?: unknown; mimeType?: unknown}>;
      languageHint?: unknown;
    },
    user?: PublicUser
  ) => {
    const images = Array.isArray(body.images)
      ? body.images.filter(
          (img) => typeof img?.base64 === 'string' && img.base64.trim().length > 0
        )
      : [];

    if (images.length === 0) {
      const err = new Error('يرجى رفع صورة واحدة على الأقل للكتابة اليدوية.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const languageHint =
      body.languageHint === 'en'
        ? 'English (left-to-right)'
        : body.languageHint === 'ar'
        ? 'Arabic (right-to-left)'
        : 'Auto-detect Arabic, English, or bilingual mixed handwritten notes';

    const ocrSchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        direction: {type: Type.STRING},
        blocks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: {type: Type.STRING},
              text: {type: Type.STRING},
            },
            required: ['type', 'text'],
          },
        },
        plainText: {type: Type.STRING},
      },
      required: ['title', 'subtitle', 'direction', 'blocks', 'plainText'],
    };

    const prompt = [
      'Carefully inspect EVERY line, heading, subheading, bullet list, numbering, formula, diagram label, and medical/scientific term in the attached handwritten image(s), and transcribe EVERYTHING faithfully with zero omissions into pristine typed digital text.',
      `Language guidance: ${languageHint}.`,
      'CRITICAL Rules:',
      '- Transcribe Arabic text cleanly with proper Arabic orthography and keep English medical/scientific terms, drug names, units, and abbreviations in crisp English script.',
      '- Preserve logical document hierarchy: titles as "heading", lists/enumerations as "bullet", and explanatory sentences or tables-as-rows as "paragraph".',
      '- Correct obvious pen-stroke ambiguities using clinical/academic context while NEVER inventing sentences that are not written.',
      '- Set `direction` to "ltr" if majority English, otherwise "rtl".',
      '- Include ALL content in `plainText` separated by clean newlines.',
    ].join('\n');

    const ai = createAiClient();
    const response = await generateTextWithFallback(ai, {
      contents: {
        parts: [
          ...images.slice(0, 6).map((img) => ({
            inlineData: {
              mimeType:
                typeof img.mimeType === 'string' && img.mimeType
                  ? img.mimeType
                  : 'image/jpeg',
              data: String(img.base64).replace(/^data:[^;]+;base64,/, ''),
            },
          })),
          {text: prompt},
        ],
      },
      systemInstruction:
        'You are a world-class multilingual medical & academic OCR transcription expert. You convert messy cursive Arabic, English, and mixed lecture notebooks into flawless structured digital documents.',
      responseMimeType: 'application/json',
      responseSchema: ocrSchema,
      maxOutputTokens: 8192,
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر استخراج الكتابة من الصورة، حاول بصورة أوضح.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<{
      title?: string;
      subtitle?: string;
      direction?: string;
      blocks?: Array<{type?: string; text?: string}>;
      plainText?: string;
    }>(jsonText);

    if (user) {
      logUserActivity(user.id, 'handwriting', 'تحويل الكتابة اليدوية', parsed.title || undefined);
    }

    return {
      document: {
        title: (parsed.title || 'مستند محوّل من خط اليد').trim(),
        subtitle: (parsed.subtitle || 'تحويل رقمي دقيق — EHA').trim(),
        direction: parsed.direction === 'ltr' ? 'ltr' : 'rtl',
        blocks: Array.isArray(parsed.blocks) ? parsed.blocks : [],
        plainText: (parsed.plainText || '').trim(),
      },
    };
  };

  app.post('/api/handwriting-ocr', requireAuth, async (req, res) => {
    try {
      const result = await runHandwritingOcr(
        req.body as {
          images?: Array<{base64?: unknown; mimeType?: unknown}>;
          languageHint?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/tts', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        text?: unknown;
        voiceName?: unknown;
        language?: unknown;
        dialect?: unknown;
        gender?: unknown;
        personaStyle?: unknown;
        deliveryStyle?: unknown;
      };

      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) {
        res.status(400).json({error: 'من فضلك اكتب النص المطلوب تحويله إلى تعليق صوتي.'});
        return;
      }
      if (text.length > 3500) {
        res.status(400).json({error: 'النص طويل جداً؛ الحد الأقصى ٣٥٠٠ حرف في المقطع الواحد.'});
        return;
      }

      const rawVoice = typeof body.voiceName === 'string' ? body.voiceName : 'Charon';
      const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : 'Charon';
      const language: LanguageId = ['ar', 'en', 'fr', 'es', 'tr', 'de'].includes(
        String(body.language)
      )
        ? (body.language as LanguageId)
        : 'ar';
      const dialect: DialectId =
        body.dialect === 'iraqi'
          ? 'iraqi'
          : body.dialect === 'msa'
          ? 'msa'
          : 'egyptian';
      const rawGender = String(body.gender || 'male');
      const genderLabel =
        rawGender === 'female'
          ? 'native adult female voice actor'
          : rawGender === 'child'
          ? 'authentic 7-year-old young child voice actor with bright high-pitched innocent childhood timbre'
          : rawGender === 'elder_male'
          ? 'authentic 75-year-old elderly grandfather voice actor with warm seasoned weathered aged voice'
          : rawGender === 'elder_female'
          ? 'authentic 72-year-old elderly grandmother voice actor with tender seasoned aged voice'
          : 'native adult male voice actor';

      const personaStyle =
        typeof body.personaStyle === 'string' && body.personaStyle.trim()
          ? body.personaStyle.trim()
          : `Warm, authentic ${genderLabel}`;
      const deliveryStyle =
        typeof body.deliveryStyle === 'string' && body.deliveryStyle.trim()
          ? body.deliveryStyle.trim()
          : 'Natural expressive narration cadence with clear articulation and human pauses';

      const langInstruction = buildLanguageStyleInstruction(language, dialect);
      const styleInstruction = `${genderLabel}. ${personaStyle}. ${deliveryStyle}. ${langInstruction}`;

      const cacheKey = crypto
        .createHash('sha256')
        .update(`${voiceName}|${language}|${dialect}|${rawGender}|${styleInstruction}|${text}`)
        .digest('hex');

      const cached = ttsAudioCache.get(cacheKey);
      if (cached) {
        const user = (req as AuthedRequest).authUser;
        if (user) {
          logUserActivity(user.id, 'voiceover', 'التعليق الصوتي TTS', text.slice(0, 50));
        }
        res.json(cached);
        return;
      }

      const ai = createAiClient();
      const requestConfig = {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {style: styleInstruction},
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {voiceName},
            },
          },
        },
      };

      const response = await runQueuedTts(async () => {
        const PRIMARY_TTS = 'gemini-3.8-flash-lite-tts';
        const SECONDARY_TTS = 'gemini-3.8-flash-tts';
        const firstTts = isModelInCooldown(PRIMARY_TTS) && !isModelInCooldown(SECONDARY_TTS)
          ? SECONDARY_TTS
          : PRIMARY_TTS;
        const secondTts = firstTts === PRIMARY_TTS ? SECONDARY_TTS : PRIMARY_TTS;
        try {
          const r = await ai.models.generateContent({
            model: firstTts,
            ...requestConfig,
          });
          clearModelCooldown(firstTts);
          return r;
        } catch (primaryErr) {
          if (!isTransientGeminiError(primaryErr)) {
            throw primaryErr;
          }
          tripModelCooldown(firstTts, primaryErr);
          return await withTransientRetry(async () => {
            const r = await ai.models.generateContent({
              model: secondTts,
              ...requestConfig,
            });
            clearModelCooldown(secondTts);
            return r;
          }, 3);
        }
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const base64Audio = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || 'audio/wav';

      if (!base64Audio) {
        res.status(502).json({
          error: 'لم يرد ملف صوتي من النموذج. جرّب تقصير النص قليلاً أو المحاولة مرة أخرى.',
        });
        return;
      }

      if (ttsAudioCache.size >= MAX_TTS_CACHE) {
        const oldestKey = ttsAudioCache.keys().next().value;
        if (oldestKey) ttsAudioCache.delete(oldestKey);
      }
      ttsAudioCache.set(cacheKey, {audioBase64: base64Audio, mimeType});

      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(user.id, 'voiceover', 'التعليق الصوتي TTS', text.slice(0, 50));
      }

      res.json({audioBase64: base64Audio, mimeType});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  const handleRewriteDialect = async (req: express.Request, res: express.Response) => {
    try {
      const body = req.body as {
        text?: unknown;
        tone?: unknown;
        language?: unknown;
        dialect?: unknown;
      };
      const text = typeof body.text === 'string' ? body.text.trim() : '';

      if (!text) {
        res.status(400).json({error: 'اكتب النص أولاً قبل صياغته.'});
        return;
      }
      if (text.length > 3500) {
        res.status(400).json({error: 'النص أطول من الحد المسموح للصياغة (٣٥٠٠ حرف).'});
        return;
      }

      const language = typeof body.language === 'string' ? body.language : 'ar';
      const dialect = body.dialect === 'iraqi' ? 'iraqi' : body.dialect === 'msa' ? 'msa' : 'egyptian';
      const tone =
        typeof body.tone === 'string' && body.tone.trim()
          ? body.tone.trim()
          : 'دافئ وإنساني';

      const targetMap: Record<string, string> = {
        en: 'اللغة الإنجليزية الطبيعية السلسة',
        fr: 'اللغة الفرنسية الطبيعية السلسة',
        es: 'اللغة الإسبانية الطبيعية السلسة',
        tr: 'اللغة التركية الطبيعية السلسة',
        de: 'اللغة الألمانية الطبيعية السلسة',
      };

      const targetLanguageDesc =
        language !== 'ar'
          ? targetMap[language] || 'اللغة المطلوبة'
          : dialect === 'iraqi'
          ? 'اللهجة العراقية البغدادية الأصيلة والطبيعية'
          : dialect === 'msa'
          ? 'اللغة العربية الفصحى السليمة والواضحة'
          : 'العامية المصرية القاهرية الأصيلة والطبيعية';

      const ai = createAiClient();
      const response = await generateTextWithFallback(ai, {
        contents: `ترجم أو أعد صياغة النص التالي ليكون جاهزاً للتعليق الصوتي بـ${targetLanguageDesc} بنبرة (${tone})، مع الحفاظ على المعنى كاملاً وإضافة علامات الترقيم والوقفات التنفسية المناسبة للإلقاء الصوتي دون أي مقدمات أو شروحات إضافية—أعد النص الجاهز للإلقاء فقط:\n\n${text}`,
        systemInstruction:
          'أنت كاتب سكريبتات ومعلّق صوتي محترف متعدد اللغات. مهمتك صياغة النصوص باللغة واللهجة المطلوبة بشكل طبيعي ومسموع دون حشو أو تعليقات جانبية.',
        fastMode: true,
      });

      const rewritten = (response.text ?? '').trim();
      if (!rewritten) {
        res.status(502).json({error: 'تعذر صياغة النص، حاول مرة أخرى.'});
        return;
      }

      res.json({text: rewritten});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  };

  app.post('/api/rewrite-dialect', requireAuth, handleRewriteDialect);
  app.post('/api/rewrite-egyptian', requireAuth, handleRewriteDialect);

  const translateArabicQueryToPubMedKeywords = async (
    arabicQuery: string
  ): Promise<string> => {
    const clean = arabicQuery.trim();
    if (!clean || !containsArabicText(clean)) return clean;
    try {
      const ai = createAiClient();
      const fastCall = runWithGeminiSlot(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: `Convert this medical/scientific search query into 2-5 concise English PubMed search keywords (MeSH/clinical terms only, NO punctuation, NO quotes, NO explanation):\n\n${clean}`,
          config: {
            systemInstruction:
              'Output strictly 2 to 5 English medical search keywords separated by spaces.',
            thinkingConfig: {thinkingLevel: ThinkingLevel.MINIMAL},
            maxOutputTokens: 60,
          },
        })
      );
      const resp = await Promise.race([
        fastCall,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);
      const text = (resp?.text ?? '')
        .replace(/[^\w\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return text || 'clinical medicine guideline';
    } catch {
      return 'clinical medicine guideline';
    }
  };

  const runMedicalSummary = async (
    body: {
      topic?: unknown;
      depth?: unknown;
      dialect?: unknown;
      language?: unknown;
      images?: unknown;
      includePubMed?: unknown;
      pubmedArticles?: unknown;
    },
    user?: PublicUser
  ) => {
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const rawImages = Array.isArray(body.images)
      ? (body.images as Array<{base64?: unknown; mimeType?: unknown}>).filter(
          (img) =>
            typeof img?.base64 === 'string' && img.base64.trim().length > 0
        )
      : [];

    if (!topic && rawImages.length === 0) {
      const err = new Error(
        'من فضلك اكتب الموضوع الطبي أو ارفع ملف PDF أو PPTX أو صورة طبية.'
      ) as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const depth = body.depth === 'detailed' ? 'detailed' : 'concise';
    const dialect =
      body.dialect === 'iraqi'
        ? 'iraqi'
        : body.dialect === 'msa'
        ? 'msa'
        : 'egyptian';
    const language =
      body.language === 'en'
        ? 'en'
        : body.language === 'bilingual'
        ? 'bilingual'
        : 'ar';

    const narrationLang =
      language === 'en'
        ? 'natural clear academic English suitable for an educational video'
        : dialect === 'iraqi'
        ? 'اللهجة العراقية البغدادية الواضحة والطبيعية'
        : dialect === 'msa'
        ? 'اللغة العربية الفصحى الواضحة والسلسة'
        : 'العامية المصرية الواضحة والطبيعية';

    const summaryLangRule =
      language === 'en'
        ? 'Write ALL fields (title, subtitle, overview, sections, comparisonTable, clinicalPearls, slides, disclaimer) strictly in clear, professional English.'
        : language === 'bilingual'
        ? 'اكتب العناوين والنقاط بالعربية الفصحى مع إبقاء المصطلحات الطبية والعلمية الإنجليزية الدقيقة بين قوسين، واكتب حقل (narration) داخل كل شريحة بـ' +
          narrationLang +
          '.'
        : 'اكتب جميع العناوين والنقاط بالعربية الفصحى الواضحة (مع إبقاء المصطلحات الإنجليزية الأساسية عند الحاجة)، واكتب حقل (narration) داخل كل شريحة بـ' +
          narrationLang +
          '.';

    const depthInstruction =
      depth === 'detailed'
        ? 'قدّم مرجعاً سريرياً شاملاً وموسعاً للغاية مناسب لطلبة الطب والاختصاص مع القيم الرقمية الدقيقة والبروتوكولات والآليات المرضية.'
        : 'قدّم ملخصاً سريرياً منظماً ومتكاملاً عالي الفائدة يغطي كل المحاور الرئيسية بدقة دون إطالة مملة.';

    const requiredMedicalSectionsRule = [
      'AUTHORITATIVE LATEST EDITIONS & CLINICAL GUIDELINES REQUIRED:',
      '- Obstetrics & Gynecology: Obstetrics & Gynaecology by Ten Teachers (Latest 21st Edition) & Williams Obstetrics (26th Edition) + RCOG/ACOG/FIGO updates (e.g., E-MOTIVE PPH bundle + TXA 1g IV, Aspirin 150mg preeclampsia prophylaxis)',
      '- Internal Medicine: Davidson’s Principles and Practice of Medicine (Latest 24th Edition) + Macleod’s Clinical Examination (15th Edition) + ESC/GINA/GOLD/ADA/KDIGO updates (e.g., 4-pillar HFrEF ARNI/BB/MRA/SGLT2i, GOLD ABE, DOACs, LVO thrombectomy up to 24h)',
      '- General Surgery & Orthopedics: Bailey & Love’s Short Practice of Surgery (Latest 28th Edition) + ATLS updates (e.g., CRASH-2 TXA 1g IV within 3h, 1:1:1 balanced transfusion)',
      '- Pediatrics: Nelson Textbook of Pediatrics (Latest 22nd Edition) + AAP/WHO updates (updated AAP hyperbilirubinemia thresholds, RSV Nirsevimab/supportive bronchiolitis, WHO Plans A/B/C, Iraqi EPI)',
      '',
      'MUST organize `sections` rigorously to cover ALL 10 clinical textbook pillars in logical order:',
      '1. Introduction & Epidemiology (المقدمة والوبائيات)',
      '2. Definition & Classification (التعريف والتصنيف)',
      '3. Etiology & Risk Factors (الأسباب وعوامل الخطورة)',
      '4. Pathophysiology (الفيزيولوجيا المرضية)',
      '5. Clinical Presentation & Signs (الأعراض والعلامات السريرية)',
      '6. Investigations — Labs, Imaging & Diagnostic Criteria (الفحوصات المختبرية والشعاعية والتشخيص)',
      '7. Differential Diagnosis (التشخيص التفريقي)',
      '8. Treatment & Drug Regimen — Acute, Chronic, Medical & Surgical (العلاج الكامل وفق أحدث الإرشادات: اسم الدواء + الجرعة الدقيقة Dose + طريقة الإعطاء Route + المدة Duration عند وجود أدوية)',
      '9. Prophylaxis & Prevention (الوقاية والاحتراز)',
      '10. Prognosis & Complications (الإنذار والمضاعفات)',
      'Each section MUST include 4-7 substantive clinical bullet points and a high-yield `highlight` takeaway.',
      'Whenever treatment includes medications, explicitly state Drug Name, Exact Dose, Route of Administration (IV/IM/PO/SC/Topical/Inhalation), and Duration in BOTH section 8 AND as a clear schedule or in `comparisonTable`.',
      'Include a rich multi-row `comparisonTable` comparing key differentials, severity grades, or drug regimens (Drug | Dose | Route | Duration | Key Notes), at least 5 high-yield `clinicalPearls`, and 5-7 structured `slides` for educational playback.',
    ].join('\n');

    const ai = createAiClient();

    let workingTopic = topic;
    if (workingTopic.length > 34000) {
      const chunkSize = 30000;
      const chunks: string[] = [];
      for (let i = 0; i < Math.min(workingTopic.length, 300000); i += chunkSize) {
        chunks.push(workingTopic.slice(i, i + chunkSize));
      }
      const condensed = await Promise.all(
        chunks.map(async (chunk, idx) => {
          const r = await generateTextWithFallback(ai, {
            contents: `لخّص الجزء (${idx + 1}/${chunks.length}) من المادة الطبية التالية مع الحفاظ التام على جميع المعطيات: Introduction, Definition, Etiology, Pathophysiology, Clinical features, Investigations, DDx, Treatment (Drugs, Exact Doses, Routes, Durations), Prophylaxis:\n\n${chunk}`,
            systemInstruction:
              'أنت تلخص محتوى طبياً سريرياً بدقة مرجعية عالية وفق أحدث طبعات Ten Teachers 21st و Williams 26th و Davidson 24th و Bailey & Love 28th و Nelson 22nd و Macleod 15th.',
            fastMode: true,
          });
          return (r.text ?? '').trim();
        })
      );
      workingTopic = condensed.filter(Boolean).join('\n\n---\n\n');
    }

    const summarySchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        overview: {type: Type.STRING},
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              heading: {type: Type.STRING},
              points: {type: Type.ARRAY, items: {type: Type.STRING}},
              highlight: {type: Type.STRING},
            },
            required: ['heading', 'points', 'highlight'],
          },
        },
        comparisonTable: {
          type: Type.OBJECT,
          properties: {
            title: {type: Type.STRING},
            headers: {type: Type.ARRAY, items: {type: Type.STRING}},
            rows: {
              type: Type.ARRAY,
              items: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
          },
          required: ['title', 'headers', 'rows'],
        },
        clinicalPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
        slides: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
              takeaway: {type: Type.STRING},
              narration: {type: Type.STRING},
            },
            required: ['title', 'bullets', 'takeaway', 'narration'],
          },
        },
        disclaimer: {type: Type.STRING},
      },
      required: [
        'title',
        'subtitle',
        'overview',
        'sections',
        'comparisonTable',
        'clinicalPearls',
        'slides',
        'disclaimer',
      ],
    };

    const wantPubMed = Boolean(body.includePubMed);
    const providedArticles = Array.isArray(body.pubmedArticles)
      ? (body.pubmedArticles as ResearchArticle[]).filter(
          (a) => a && typeof a.title === 'string' && typeof a.abstract === 'string'
        )
      : [];

    let attachedArticles: ResearchArticle[] = providedArticles.slice(0, 8);
    if (wantPubMed && attachedArticles.length === 0 && topic) {
      try {
        const searchRes = await searchScientificLiterature({
          query: topic.slice(0, 140),
          source: 'all',
          sort: 'date',
          limit: 6,
          translateArabicQuery: translateArabicQueryToPubMedKeywords,
        });
        attachedArticles = searchRes.articles.slice(0, 6);
      } catch {
        // Non-fatal: proceed with textbook synthesis if PubMed is momentarily unreachable
      }
    }

    const pubmedContextBlock =
      attachedArticles.length > 0
        ? [
            '\n\n=== LATEST PEER-REVIEWED PUBMED & JOURNAL EVIDENCE (MUST INTEGRATE & CITE [PMID / Journal / Year]) ===',
            ...attachedArticles.map((art, idx) => {
              const citeTag = art.pmid ? `PMID: ${art.pmid}` : art.doi ? `DOI: ${art.doi}` : 'Peer-Reviewed';
              return `[Study ${idx + 1}] (${citeTag} · ${art.journal} · ${art.pubYear || art.pubDate})\nTitle: ${art.title}\nAuthors: ${art.authors}\nAbstract: ${art.abstract.slice(0, 1400)}`;
            }),
            'IMPORTANT PUBMED RULE: Integrate findings from these peer-reviewed studies throughout the clinical summary (especially Investigations, Treatment, Prognosis, and Clinical Pearls), cite exact [PMID: ...] numbers inline, and include a final section titled "أحدث الأبحاث والمراجع العلمية (PubMed)" (or "Latest PubMed Evidence & References" in EN) listing each study takeaway and PMID/DOI.',
          ].join('\n\n')
        : '';

    const promptText = `أنشئ ملخصاً طبياً سريرياً احترافياً بمستوى أحدث طبعات الكتب المرجعية وشرائح فيديو تعليمي.\n${depthInstruction}\n${summaryLangRule}\n${requiredMedicalSectionsRule}\n\nالموضوع أو النص المستخرج:\n${(workingTopic || 'حلّل الصورة الطبية المرفقة واستخرج ملخصاً سريرياً وتعليمياً كاملاً بجميع المحاور الطبية العشرة.').slice(0, 42000)}${pubmedContextBlock}`;

    const contentsPayload =
      rawImages.length > 0
        ? {
            parts: [
              ...rawImages.slice(0, 6).map((img) => ({
                inlineData: {
                  mimeType:
                    typeof img.mimeType === 'string' && img.mimeType
                      ? img.mimeType
                      : 'image/png',
                  data: String(img.base64).replace(/^data:[^;]+;base64,/, ''),
                },
              })),
              {text: promptText},
            ],
          }
        : promptText;

    const response = await generateTextWithFallback(ai, {
      contents: contentsPayload,
      systemInstruction:
        'أنت بروفيسور طب سريري ومؤلف مراجع طبية وفق أحدث الطبعات المعتمدة: Ten Teachers 21st و Williams Obstetrics 26th للنسائية والتوليد، Davidson 24th للباطنية، Bailey & Love 28th للجراحة والعظام، Nelson 22nd للأطفال، و Macleod 15th للفحص السريري والأوسكي. تُنتج ملخصات شاملة ومحدثة وفق أحدث البروتوكولات السريرية تغطي المقدمة والتعريف والفيزيولوجيا المرضية والأسباب والفحوصات والتشخيص التفريقي والعلاج الكامل والوقاية، مع ذكر جرعة الدواء وطريقة الإعطاء ومدة العلاج بدقة متى وُجدت أدوية، وجدول مقارنة سريري.',
      responseMimeType: 'application/json',
      responseSchema: summarySchema,
      maxOutputTokens: 8192,
      retryOptions: {backgroundWaitOn429: true},
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر توليد الملخص، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<Record<string, unknown>>(jsonText);
    parsed.direction = language === 'en' ? 'ltr' : 'rtl';
    if (user) {
      logUserActivity(
        user.id,
        'medical',
        'الملخصات الطبية',
        typeof parsed.title === 'string' ? parsed.title : topic.slice(0, 50)
      );
    }
    return {summary: parsed};
  };

  app.post('/api/medical-summary', requireAuth, async (req, res) => {
    try {
      const result = await runMedicalSummary(
        req.body as {
          topic?: unknown;
          depth?: unknown;
          dialect?: unknown;
          language?: unknown;
          images?: unknown;
          includePubMed?: unknown;
          pubmedArticles?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  // --- PubMed & Peer-Reviewed Scientific Research Routes ---
  app.get('/api/research/search', requireAuth, async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const sourceRaw = typeof req.query.source === 'string' ? req.query.source.trim() : 'all';
      const source = (
        sourceRaw in RESEARCH_SOURCE_LABELS ? sourceRaw : 'all'
      ) as ResearchSourceId;
      const sort = req.query.sort === 'citations' ? 'citations' : 'date';
      const limit = Math.min(20, Math.max(4, Number(req.query.limit) || 12));

      const data = await searchScientificLiterature({
        query: q,
        source,
        sort,
        limit,
        translateArabicQuery: translateArabicQueryToPubMedKeywords,
      });

      const user = (req as AuthedRequest).authUser;
      if (user && q) {
        logUserActivity(user.id, 'research', 'أحدث الأبحاث (PubMed)', q.slice(0, 60));
      }

      res.json({
        ...data,
        sourceLabel: RESEARCH_SOURCE_LABELS[source],
      });
    } catch (error) {
      res.status(502).json({
        error:
          error instanceof Error
            ? `تعذر الاتصال بقاعدة PubMed الآن: ${error.message}`
            : 'تعذر جلب الأبحاث العلمية حالياً.',
      });
    }
  });

  const researchTranslationCache = new Map<
    string,
    {expiresAt: number; data: Record<string, string>}
  >();

  app.post('/api/research/translate-batch', requireAuth, async (req, res) => {
    try {
      const body = (req.body || {}) as {
        articles?: Array<{id?: unknown; title?: unknown; abstract?: unknown}>;
      };
      const items = Array.isArray(body.articles)
        ? body.articles
            .filter(
              (a) =>
                a &&
                typeof a.id === 'string' &&
                typeof a.title === 'string' &&
                typeof a.abstract === 'string'
            )
            .slice(0, 10)
        : [];
      if (items.length === 0) {
        res.status(400).json({error: 'لا توجد أبحاث صالحة للترجمة.'});
        return;
      }

      const cachedResults: Array<Record<string, string>> = [];
      const toTranslate: typeof items = [];
      const now = Date.now();
      for (const item of items) {
        const key = String(item.id);
        const hit = researchTranslationCache.get(key);
        if (hit && hit.expiresAt > now) {
          cachedResults.push(hit.data);
        } else {
          toTranslate.push(item);
        }
      }

      if (toTranslate.length === 0) {
        res.json({translations: cachedResults});
        return;
      }

      const ai = createAiClient();
      const translationSchema = {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: {type: Type.STRING},
            titleAr: {type: Type.STRING},
            abstractAr: {type: Type.STRING},
            keyTakeawayAr: {type: Type.STRING},
            titleMixed: {type: Type.STRING},
            abstractMixed: {type: Type.STRING},
            keyTakeawayMixed: {type: Type.STRING},
          },
          required: [
            'id',
            'titleAr',
            'abstractAr',
            'keyTakeawayAr',
            'titleMixed',
            'abstractMixed',
            'keyTakeawayMixed',
          ],
        },
      };

      const freshTranslations: Array<Record<string, string>> = [];
      // Translate in compact chunks of 3 sequentially to keep token count small and prevent burst limits
      for (let i = 0; i < toTranslate.length; i += 3) {
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 450));
        }
        const chunk = toTranslate.slice(i, i + 3).map((a) => ({
          id: String(a.id),
          title: String(a.title).slice(0, 360),
          abstract: String(a.abstract).slice(0, 1600),
        }));

        const resp = await generateTextWithFallback(ai, {
          contents: `Translate and clinically distill each research article below into TWO formats while preserving the exact "id" for each item:
1) Pure Arabic ("titleAr", "abstractAr", "keyTakeawayAr"): Clear, accurate, fluent academic Arabic translation of the title, full abstract, and a 1-sentence clinical takeaway.
2) Mixed Bilingual ("titleMixed", "abstractMixed", "keyTakeawayMixed"): Clear Arabic explanation that naturally keeps essential English medical/pharmacological terms, biomarkers, study names, and exact statistics/p-values/HR/CI in English inside the Arabic text.

Articles JSON:
${JSON.stringify(chunk)}`,
          systemInstruction:
            'You are an academic medical translator and clinical research editor. Preserve exact numbers, p-values, confidence intervals, drug names, and clinical accuracy. Return strictly valid JSON matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: translationSchema,
          maxOutputTokens: 4096,
          retryOptions: {backgroundWaitOn429: true},
        });

        const rawText = (resp.text ?? '').trim();
        if (rawText) {
          const parsedChunk = safeParseModelJson<Array<Record<string, string>>>(rawText);
          if (Array.isArray(parsedChunk)) {
            for (const entry of parsedChunk) {
              if (entry && entry.id) {
                researchTranslationCache.set(String(entry.id), {
                  expiresAt: Date.now() + 12 * 60 * 60 * 1000,
                  data: entry,
                });
                freshTranslations.push(entry);
              }
            }
          }
        }
      }

      res.json({translations: [...cachedResults, ...freshTranslations]});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/research/summarize-evidence', requireAuth, async (req, res) => {
    try {
      const body = (req.body || {}) as {
        topic?: unknown;
        articles?: ResearchArticle[];
        source?: ResearchSourceId;
        language?: unknown;
        depth?: unknown;
      };
      const topicRaw = typeof body.topic === 'string' ? body.topic.trim() : '';
      let selectedArticles = Array.isArray(body.articles)
        ? body.articles.filter((a) => a && a.title && a.abstract).slice(0, 8)
        : [];

      if (selectedArticles.length === 0) {
        const searchRes = await searchScientificLiterature({
          query: topicRaw || 'latest clinical practice guideline update',
          source: body.source || 'all',
          sort: 'date',
          limit: 6,
          translateArabicQuery: translateArabicQueryToPubMedKeywords,
        });
        selectedArticles = searchRes.articles.slice(0, 6);
      }

      if (selectedArticles.length === 0) {
        res.status(404).json({
          error: 'لم يُعثر على أبحاث PubMed مطابقة لهذا الموضوع، جرّب مصطلحاً طبياً آخر.',
        });
        return;
      }

      const synthesizedTopic =
        topicRaw ||
        selectedArticles
          .slice(0, 3)
          .map((a) => a.title)
          .join(' / ');

      const result = await runMedicalSummary(
        {
          topic: `Evidence-Based Research Synthesis on: ${synthesizedTopic}`,
          depth: body.depth === 'detailed' ? 'detailed' : 'concise',
          dialect: 'iraqi',
          language:
            body.language === 'en'
              ? 'en'
              : body.language === 'ar'
              ? 'ar'
              : 'bilingual',
          includePubMed: true,
          pubmedArticles: selectedArticles,
        },
        (req as AuthedRequest).authUser
      );

      res.json({
        ...result,
        references: selectedArticles.map((a) => ({
          id: a.id,
          pmid: a.pmid,
          doi: a.doi,
          title: a.title,
          journal: a.journal,
          pubDate: a.pubDate || a.pubYear,
          pubmedUrl: a.pubmedUrl,
          doiUrl: a.doiUrl,
          pmcUrl: a.pmcUrl,
        })),
      });
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  const runHandoutSummary = async (
    body: {
      extractedText?: unknown;
      fileName?: unknown;
      includeBullets?: unknown;
      includeVisual?: unknown;
      includeQuiz?: unknown;
      questionCount?: unknown;
      outputLanguage?: unknown;
      detailLevel?: unknown;
      medicalBranch?: unknown;
    },
    user?: PublicUser
  ) => {
    const rawText = typeof body.extractedText === 'string' ? body.extractedText.trim() : '';
    if (!rawText) {
      const err = new Error('لم يُعثر على نص داخل الملف المرفوع للملزمة.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const fileName = typeof body.fileName === 'string' ? body.fileName : 'الملزمة';
    const includeBullets = body.includeBullets !== false;
    const includeVisual = body.includeVisual !== false;
    const includeQuiz = body.includeQuiz !== false;
    const questionCount = Math.min(20, Math.max(4, Number(body.questionCount) || 8));
    const medicalBranch =
      body.medicalBranch === 'surgery' ||
      body.medicalBranch === 'medicine' ||
      body.medicalBranch === 'obgyn' ||
      body.medicalBranch === 'pediatrics'
        ? body.medicalBranch
        : 'auto';
    const detailLevel: 'brief' | 'medium' | 'comprehensive' =
      body.detailLevel === 'brief'
        ? 'brief'
        : body.detailLevel === 'comprehensive'
        ? 'comprehensive'
        : 'medium';
    const outputLanguage =
      body.outputLanguage === 'en'
        ? 'English'
        : body.outputLanguage === 'bilingual'
        ? 'العربية الفصحى مع إبقاء المصطلحات العلمية الإنجليزية بين قوسين'
        : 'العربية الفصحى الواضحة';

    const ai = createAiClient();

    let condensedSource = rawText;
    if (rawText.length > 30000) {
      let workingText = rawText;
      if (workingText.length > 420000) {
        const windowCount = 16;
        const windowSize = 26000;
        const step = Math.floor((rawText.length - windowSize) / (windowCount - 1));
        const windows: string[] = [];
        for (let w = 0; w < windowCount; w++) {
          const start = w * step;
          windows.push(rawText.slice(start, start + windowSize));
        }
        workingText = windows.join('\n\n[... فصل / قسم تالٍ ...]\n\n');
      }

      const chunkSize = 26000;
      const chunks: string[] = [];
      for (let i = 0; i < workingText.length; i += chunkSize) {
        chunks.push(workingText.slice(i, i + chunkSize));
      }

      const chunkSummaries: string[] = [];
      const batchSize = 5;
      const chunkDetailRule =
        detailLevel === 'comprehensive'
          ? 'استخرج كافة التفاصيل والأرقام والتصنيفات والمعايير والتفريقات والنقاط السريرية من هذا الجزء دون اختصار مخل.'
          : detailLevel === 'brief'
          ? 'لخّص أهم الأفكار والمفاهيم الأساسية في هذا الجزء بإيجاز مركز.'
          : 'استخرج جميع المفاهيم والتعريفات والأرقام والنقاط الأساسية بوضوح وتوازن.';

      for (let b = 0; b < chunks.length; b += batchSize) {
        const batch = chunks.slice(b, b + batchSize);
        const batchResults = await Promise.all(
          batch.map(async (chunk, offset) => {
            const idx = b + offset;
            const r = await generateTextWithFallback(ai, {
              contents: `${chunkDetailRule}\nالجزء (${idx + 1}/${chunks.length}) من الملزمة:\n\n${chunk}`,
              systemInstruction:
                'أنت تلخص أجزاء من ملزمة دراسية بدقة أكاديمية عالية دون ضياع الحقائق أو الأرقام العلمية.',
              maxOutputTokens: detailLevel === 'comprehensive' ? 4096 : 2500,
              fastMode: detailLevel !== 'comprehensive',
            });
            return (r.text ?? '').trim();
          })
        );
        chunkSummaries.push(...batchResults);
      }
      condensedSource = chunkSummaries.filter(Boolean).join('\n\n---\n\n');
    }

    const handoutSchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        overview: {type: Type.STRING},
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              heading: {type: Type.STRING},
              points: {type: Type.ARRAY, items: {type: Type.STRING}},
              highlight: {type: Type.STRING},
            },
            required: ['heading', 'points', 'highlight'],
          },
        },
        comparisonTable: {
          type: Type.OBJECT,
          properties: {
            title: {type: Type.STRING},
            headers: {type: Type.ARRAY, items: {type: Type.STRING}},
            rows: {
              type: Type.ARRAY,
              items: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
          },
          required: ['title', 'headers', 'rows'],
        },
        clinicalPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
        slides: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
              takeaway: {type: Type.STRING},
              narration: {type: Type.STRING},
            },
            required: ['title', 'bullets', 'takeaway', 'narration'],
          },
        },
        mcqs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: {type: Type.STRING},
              options: {type: Type.ARRAY, items: {type: Type.STRING}},
              correctIndex: {type: Type.INTEGER},
              explanation: {type: Type.STRING},
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
        shortQuestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: {type: Type.STRING},
              answer: {type: Type.STRING},
            },
            required: ['question', 'answer'],
          },
        },
        disclaimer: {type: Type.STRING},
      },
      required: [
        'title',
        'subtitle',
        'overview',
        'sections',
        'comparisonTable',
        'clinicalPearls',
        'slides',
        'mcqs',
        'shortQuestions',
        'disclaimer',
      ],
    };

    const depthDirective =
      detailLevel === 'brief'
        ? 'مستوى التلخيص: تلخيص قليل ومركّز (٤ إلى ٥ أقسام رئيسية مركزة، في كل قسم ٣–٤ نقاط موجزة وعالية التركيز، وجدول مقارنة مختصر من ٣–٤ صفوف، و٤ نقاط ذهبية).'
        : detailLevel === 'comprehensive'
        ? 'مستوى التلخيص: تلخيص كثير ومفصّل وشامل لكل مادة الملف (١٠ إلى ١٤ قسماً تغطي كل فصول ومحاور الملزمة من البداية حتى النهاية، مع ٥–٨ نقاط غنية بالتفاصيل والأرقام والآليات في كل قسم، وجدول مقارنة شامل من ٦–١٠ صفوف، و٨–١٠ نقاط ذهبية، و٦–٨ شرائح عرض). لا تختصر المعلومات الأساسية أبداً.'
        : 'مستوى التلخيص: تلخيص متوسط متوازن (٧ إلى ٩ أقسام تغطي كامل الملف، في كل قسم ٤–٥ نقاط واضحة، وجدول مقارنة من ٥ صفوف، و٦ نقاط ذهبية، و٥–٦ شرائح عرض).';

    const branchEditionRule =
      medicalBranch === 'surgery'
        ? 'مرجع التخصص المُلزِم لهذه الملزمة: الجراحة العامة والعظام وفق أحدث إصدار من Bailey & Love’s Short Practice of Surgery (28th Edition) وتحديثات ATLS.'
        : medicalBranch === 'medicine'
        ? 'مرجع التخصص المُلزِم لهذه الملزمة: الطب الباطني وفق أحدث إصدار من Davidson’s Principles and Practice of Medicine (24th Edition) و Macleod’s (15th Edition) وإرشادات ESC/GOLD/GINA/ADA.'
        : medicalBranch === 'obgyn'
        ? 'مرجع التخصص المُلزِم لهذه الملزمة: النسائية والتوليد وفق أحدث إصدار من Obstetrics & Gynaecology by Ten Teachers (21st Edition) و Williams Obstetrics (26th Edition) وإرشادات RCOG/ACOG.'
        : medicalBranch === 'pediatrics'
        ? 'مرجع التخصص المُلزِم لهذه الملزمة: طب الأطفال وفق أحدث إصدار من Nelson Textbook of Pediatrics (22nd Edition) وإرشادات AAP/WHO و EPI.'
        : 'كشف تلقائي للمصدر المعتمد: إذا كانت الملزمة طبية التزم في تدقيق وتحديث كل المعلومة بأحدث إصدار من مصدرها (Bailey & Love 28th للجراحة، Davidson 24th & Macleod 15th للباطنية، Ten Teachers 21st & Williams 26th للنسائية والتوليد، Nelson 22nd للأطفال).';

    const clinicalCompletenessRule = [
      branchEditionRule,
      'إذا كانت الملزمة طبية أو صيدلانية أو سريرية، التزم بصرامة بهيكلة التلخيص التالية قدر الإمكان وحسب محتوى الملف:',
      '- المقدمة والتعريف (Introduction & Definition)',
      '- الفيزيولوجيا المرضية والأسباب وعوامل الخطورة (Pathophysiology & Causes)',
      '- الفحوصات المختبرية والشعاعية (Investigations)',
      '- التشخيص التفريقي مع جدول مقارنة أو مخطط مقارن في comparisonTable (Differential Diagnosis & Comparison Table)',
      '- العلاج والوقاية (Treatment & Prophylaxis): عند ذكر أي دواء، اذكر بدقة اسم الدواء والجرعة (Dose) وطريقة الإعطاء (Route of Administration) ومدة العلاج (Duration).',
      'إذا احتوى النص المرفوع على معايير أو علاجات قديمة أو مختصرة، صحّحها أو أضف التحديث المعتمد في طبعات Bailey & Love 28th / Davidson 24th / Ten Teachers 21st & Williams 26th / Nelson 22nd بوضوح.',
    ].join('\n');

    const instructions = [
      `اسم الملف: ${fileName}`,
      `لغة الإخراج المطلوبة: ${outputLanguage}`,
      depthDirective,
      clinicalCompletenessRule,
      includeBullets || includeVisual
        ? 'أنشئ تلخيصاً منظماً ودقيقاً على شكل أقسام ونقاط (sections) مع جدول مقارنة (comparisonTable) ونقاط ذهبية (clinicalPearls) وشرائح عرض (slides).'
        : 'أدرج ملخصاً تمهيدياً مختصراً.',
      includeQuiz
        ? `أنشئ بنك أسئلة امتحانية يتضمن ${questionCount} أسئلة اختيار من متعدد (mcqs) كل سؤال بأربعة خيارات ورقم الإجابة الصحيحة (correctIndex من 0 إلى 3) مع شرح سبب الإجابة، بالإضافة إلى ٥ أسئلة مقالية/قصيرة مع إجاباتها النموذجية (shortQuestions).`
        : 'اترك مصفوفات الأسئلة فارغة إذا لم تُطلب.',
    ].join('\n');

    const response = await generateTextWithFallback(ai, {
      contents: `${instructions}\n\nمحتوى الملزمة:\n${condensedSource.slice(0, 56000)}`,
      systemInstruction:
        'أنت أستاذ جامعي ومصمم ملازم واختبارات أكاديمية محترف. تستخرج أدق التفاصيل العلمية والطبية وتطابقها وتحدّثها تلقائياً وفق أحدث إصدارات المراجع الطبية (Bailey & Love 28th، Davidson 24th، Macleod 15th، Ten Teachers 21st & Williams 26th، Nelson 22nd) مع الجرعات وطرق الإعطاء والمدد وجداول المقارنة.',
      responseMimeType: 'application/json',
      responseSchema: handoutSchema,
      maxOutputTokens: detailLevel === 'comprehensive' ? 8192 : 6144,
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر تلخيص الملزمة، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<Record<string, unknown>>(jsonText);
    parsed.direction = body.outputLanguage === 'en' ? 'ltr' : 'rtl';
    if (user) {
      logUserActivity(
        user.id,
        'handout',
        'تلخيص الملازم',
        typeof body.fileName === 'string' ? body.fileName : undefined
      );
    }
    return {result: parsed};
  };

  app.post('/api/summarize-handout', requireAuth, async (req, res) => {
    try {
      const result = await runHandoutSummary(
        req.body as {
          extractedText?: unknown;
          fileName?: unknown;
          includeBullets?: unknown;
          includeVisual?: unknown;
          includeQuiz?: unknown;
          questionCount?: unknown;
          outputLanguage?: unknown;
          detailLevel?: unknown;
          medicalBranch?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/render-educational-video', requireAuth, async (req, res) => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'edu-video-'));
    try {
      const body = req.body as {
        title?: unknown;
        slides?: Array<{imageBase64?: string; audioBase64?: string}>;
      };

      const slides = Array.isArray(body.slides) ? body.slides : [];
      if (slides.length === 0 || slides.length > 40) {
        res.status(400).json({error: 'عدد الشرائح يجب أن يكون بين 1 و 40 شريحة.'});
        return;
      }

      const segmentPaths: string[] = [];

      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        if (!slide?.imageBase64 || !slide?.audioBase64) {
          res.status(400).json({error: `بيانات الشريحة رقم ${i + 1} غير مكتملة.`});
          return;
        }

        const cleanImgB64 = slide.imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const imgBuffer = Buffer.from(cleanImgB64, 'base64');
        const wavBuffer = Buffer.from(slide.audioBase64, 'base64');

        const imgPath = path.join(tmpDir, `slide_${i}.png`);
        const wavPath = path.join(tmpDir, `audio_${i}.wav`);
        const segPath = path.join(tmpDir, `seg_${i}.mp4`);

        await fs.writeFile(imgPath, imgBuffer);
        await fs.writeFile(wavPath, wavBuffer);

        await execFileAsync('ffmpeg', [
          '-y',
          '-loop',
          '1',
          '-framerate',
          '24',
          '-i',
          imgPath,
          '-i',
          wavPath,
          '-vf',
          'scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0B1120,format=yuv420p,fade=t=in:st=0:d=0.35',
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '18',
          '-pix_fmt',
          'yuv420p',
          '-r',
          '24',
          '-c:a',
          'aac',
          '-ar',
          '24000',
          '-ac',
          '1',
          '-b:a',
          '256k',
          '-shortest',
          segPath,
        ]);

        segmentPaths.push(segPath);
      }

      const finalPath = path.join(tmpDir, 'educational_video.mp4');

      if (segmentPaths.length === 1) {
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          segmentPaths[0],
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          finalPath,
        ]);
      } else {
        const concatList = segmentPaths
          .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
          .join('\n');
        const concatFilePath = path.join(tmpDir, 'concat.txt');
        await fs.writeFile(concatFilePath, concatList, 'utf8');

        await execFileAsync('ffmpeg', [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatFilePath,
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          finalPath,
        ]);
      }

      const videoBuffer = await fs.readFile(finalPath);
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(
          user.id,
          'video',
          'إنتاج فيديو تعليمي MP4',
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 60)
            : `${slides.length} شرائح`
        );
      }
      const disp = sanitizeDownloadFilename(body.title, 'فيديو-تعليمي', 'mp4');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', disp.header);
      res.send(videoBuffer);
    } catch (error) {
      console.error('Educational video render error:', error);
      res.status(500).json({
        error: 'تعذر دمج الشرائح والصوت في الفيديو التعليمي، حاول مرة أخرى.',
      });
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  app.post('/api/export-audio', requireAuth, async (req, res) => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'voiceover-export-'));
    try {
      const body = req.body as {audioBase64?: unknown; format?: unknown; title?: unknown};
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const format = body.format === 'mp4' ? 'mp4' : body.format === 'mp3' ? 'mp3' : null;

      if (!audioBase64 || !format) {
        res.status(400).json({error: 'بيانات الصوت أو الصيغة المطلوبة غير صالحة.'});
        return;
      }

      const wavBuffer = Buffer.from(audioBase64, 'base64');
      if (wavBuffer.length < 44) {
        res.status(400).json({error: 'ملف الصوت غير مكتمل.'});
        return;
      }

      const inputPath = path.join(tmpDir, 'input.wav');
      const outputPath = path.join(tmpDir, `output.${format}`);
      await fs.writeFile(inputPath, wavBuffer);

      const disp = sanitizeDownloadFilename(body.title, 'التعليق-الصوتي', format);
      if (format === 'mp3') {
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          inputPath,
          '-codec:a',
          'libmp3lame',
          '-b:a',
          '256k',
          outputPath,
        ]);
        const outBuffer = await fs.readFile(outputPath);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Disposition', disp.header);
        res.send(outBuffer);
      } else {
        await execFileAsync('ffmpeg', [
          '-y',
          '-f',
          'lavfi',
          '-i',
          'color=c=0x0F172A:s=1920x1080:r=1',
          '-i',
          inputPath,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '18',
          '-tune',
          'stillimage',
          '-pix_fmt',
          'yuv420p',
          '-c:a',
          'aac',
          '-b:a',
          '256k',
          '-shortest',
          '-movflags',
          '+faststart',
          outputPath,
        ]);
        const outBuffer = await fs.readFile(outputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Disposition', disp.header);
        res.send(outBuffer);
      }
    } catch (error) {
      console.error('Audio export error:', error);
      res.status(500).json({error: 'تعذر تحويل الملف إلى الصيغة المطلوبة، حاول مرة أخرى.'});
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  const cleanTranscriptionOutput = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const stripped = trimmed.replace(/^[\s*`[\]()]+|[\s*`[\]()]+$/g, '').trim();
    if (
      /^NO_SPEECH$/i.test(stripped) ||
      /^\[?NO_SPEECH\]?$/i.test(trimmed) ||
      /^\[?لا يوجد كلام واضح\]?$/.test(trimmed)
    ) {
      return '';
    }
    return trimmed;
  };

  const buildTranscriptionPrompt = (
    languageMode: string,
    startSec: number
  ): string => {
    const startMin = Math.floor(startSec / 60);
    const startRem = startSec % 60;
    const offsetStr = `${String(startMin).padStart(2, '0')}:${String(startRem).padStart(2, '0')}`;

    const langRule =
      languageMode === 'ar'
        ? 'Transcribe strictly in clear Arabic matching the spoken words.'
        : languageMode === 'en'
        ? 'Transcribe strictly in clear English matching the spoken words.'
        : 'Transcribe faithfully preserving natural code-switching (Arabic mixed with English scientific/medical/technical terms exactly as spoken—keep Arabic words in Arabic script and English terminology in English script).';

    return [
      'Transcribe EVERY SINGLE spoken word in this audio segment completely and verbatim from start to finish.',
      langRule,
      `Start timestamps relative to offset [${offsetStr}] (e.g. [${offsetStr}] ...). Create a timestamped paragraph every ~15-25 seconds or at natural topic shifts.`,
      'STRICT VERBATIM RULE: NEVER summarize, NEVER skip spoken sentences, NEVER paraphrase, and NEVER condense speech. Capture every explanation, example, number, and side remark word-for-word.',
      'SILENCE RULE: Output ONLY real human speech that you genuinely hear in the audio. NEVER invent, guess, or fabricate words. If the audio contains only silence, tones, background noise, or music with no intelligible spoken words, output strictly [NO_SPEECH] and nothing else.',
    ].join('\n');
  };

  const transcribeInlineAudio = async (
    ai: GoogleGenAI,
    base64Audio: string,
    mimeType: string,
    prompt: string,
    retryOptions?: TransientRetryOptions
  ): Promise<string> => {
    const cleanMime = normalizeAudioMimeType(mimeType);
    const partsPayload = {
      parts: [
        {
          inlineData: {
            mimeType: cleanMime,
            data: base64Audio,
          },
        },
        {text: prompt},
      ],
    };

    const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
    let primaryErrCaptured: unknown = null;
    if (!isModelInCooldown(TRANSCRIBE_MODEL)) {
      try {
        const resp = await withTransientRetry(
          async () =>
            await runWithGeminiSlot(async () => {
              const r = await ai.models.generateContent({
                model: TRANSCRIBE_MODEL,
                contents: partsPayload,
                config: {
                  maxOutputTokens: 32768,
                  temperature: 0,
                  seed: AI_SEED,
                },
              });
              clearModelCooldown(TRANSCRIBE_MODEL);
              return r;
            }),
          retryOptions?.backgroundWaitOn429 ? 4 : 1,
          retryOptions
        );
        const raw = (resp.text ?? '').trim();
        if (raw) {
          return cleanTranscriptionOutput(raw);
        }
      } catch (primaryErr) {
        primaryErrCaptured = primaryErr;
        const errObj = primaryErr as {status?: number; code?: string};
        if (errObj?.code === 'MISSING_API_KEY' || errObj?.status === 403) {
          throw primaryErr;
        }
        tripModelCooldown(TRANSCRIBE_MODEL, primaryErr);
      }
    }

    try {
      const fallbackResp = await generateTextWithFallback(ai, {
        contents: partsPayload,
        systemInstruction:
          'You are a strict verbatim multilingual audio transcription engine. Output every single spoken Arabic and English word verbatim without summarizing. If there is no intelligible human speech (only silence, tones, or music), output strictly [NO_SPEECH].',
        maxOutputTokens: 32768,
        retryOptions,
        fastMode: true,
      });
      const rawFallback = (fallbackResp.text ?? '').trim();
      if (rawFallback) {
        return cleanTranscriptionOutput(rawFallback);
      }
    } catch (fallbackErr) {
      throw isTransientGeminiError(fallbackErr) ? fallbackErr : primaryErrCaptured || fallbackErr;
    }

    if (primaryErrCaptured) throw primaryErrCaptured;
    return '';
  };

  // Helper to sanitize sessionId and keep temp directories strictly inside os.tmpdir()
  const getAudioSessionDir = (rawId: string): string | null => {
    if (!/^[a-zA-Z0-9_-]{6,64}$/.test(rawId)) return null;
    return path.join(os.tmpdir(), `eha-audio-${rawId}`);
  };

  app.post('/api/transcribe-chunk', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        languageMode?: unknown;
        startSec?: unknown;
      };
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const mimeType = normalizeAudioMimeType(body.mimeType);
      const languageMode = typeof body.languageMode === 'string' ? body.languageMode : 'mixed';
      const startSec = Math.max(0, Number(body.startSec) || 0);

      if (!audioBase64) {
        res.status(400).json({error: 'بيانات الجزء الصوتي غير موجودة.'});
        return;
      }

      const ai = createAiClient();
      const prompt = buildTranscriptionPrompt(languageMode, startSec);
      const transcript = await transcribeInlineAudio(ai, audioBase64, mimeType, prompt);
      res.json({transcript});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post(
    '/api/audio-session/upload-full',
    requireAuth,
    express.raw({type: () => true, limit: '200mb'}),
    async (req, res) => {
      try {
        const sessionId = String(req.query.sessionId || '');
        const rawFileName = String(req.query.fileName || 'lecture.mp3');
        const ext = path.extname(rawFileName).replace(/[^a-zA-Z0-9.]/g, '') || '.mp3';
        const sessionDir = getAudioSessionDir(sessionId);
        if (!sessionDir || !Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({error: 'بيانات الملف الصوتي غير صالحة أو فارغة.'});
          return;
        }
        await fs.mkdir(sessionDir, {recursive: true});
        const sourcePath = path.join(sessionDir, `source${ext}`);
        await fs.writeFile(sourcePath, req.body);
        res.json({ok: true, bytesWritten: req.body.length});
      } catch (error) {
        console.error('Audio full upload error:', error);
        res.status(500).json({error: 'تعذر حفظ الملف الصوتي على الخادم.'});
      }
    }
  );

  app.post(
    '/api/audio-session/append',
    requireAuth,
    express.raw({type: () => true, limit: '25mb'}),
    async (req, res) => {
      try {
        const sessionId = String(req.query.sessionId || '');
        const rawFileName = String(req.query.fileName || 'lecture.bin');
        const ext = path.extname(rawFileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
        const sessionDir = getAudioSessionDir(sessionId);

        if (!sessionDir || !Buffer.isBuffer(req.body)) {
          res.status(400).json({error: 'معرّف الجلسة أو بيانات الجزء الصوتي غير صالحة.'});
          return;
        }

        await fs.mkdir(sessionDir, {recursive: true});
        const partIndexRaw = req.query.partIndex;
        const partIdx = typeof partIndexRaw === 'string' && /^\d+$/.test(partIndexRaw) ? Number(partIndexRaw) : -1;
        if (partIdx >= 0) {
          const partPath = path.join(sessionDir, `part_${String(partIdx).padStart(5, '0')}.bin`);
          await fs.writeFile(partPath, req.body);
        } else {
          const sourcePath = path.join(sessionDir, `source${ext}`);
          await fs.appendFile(sourcePath, req.body);
        }
        res.json({ok: true, bytesWritten: req.body.length});
      } catch (error) {
        console.error('Audio chunk append error:', error);
        res.status(500).json({error: 'تعذر حفظ جزء من الملف الصوتي.'});
      }
    }
  );

  app.post('/api/audio-session/append-b64', requireAuth, async (req, res) => {
    try {
      const body = (req.body || {}) as {
        sessionId?: unknown;
        partIndex?: unknown;
        fileName?: unknown;
        base64?: unknown;
      };
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const rawFileName = typeof body.fileName === 'string' ? body.fileName : 'lecture.bin';
      const b64 = typeof body.base64 === 'string' ? body.base64 : '';
      const sessionDir = getAudioSessionDir(sessionId);
      if (!sessionDir || !b64) {
        res.status(400).json({error: 'بيانات الجزء الصوتي غير صالحة.'});
        return;
      }
      const buf = Buffer.from(b64, 'base64');
      await fs.mkdir(sessionDir, {recursive: true});
      const partIdx =
        typeof body.partIndex === 'number' && Number.isInteger(body.partIndex) && body.partIndex >= 0
          ? body.partIndex
          : -1;
      if (partIdx >= 0) {
        const partPath = path.join(sessionDir, `part_${String(partIdx).padStart(5, '0')}.bin`);
        await fs.writeFile(partPath, buf);
      } else {
        const ext = path.extname(rawFileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
        await fs.appendFile(path.join(sessionDir, `source${ext}`), buf);
      }
      res.json({ok: true, bytesWritten: buf.length});
    } catch (error) {
      console.error('Audio b64 append error:', error);
      res.status(500).json({error: 'تعذر حفظ جزء من الملف الصوتي.'});
    }
  });

  const assembleAudioSessionFile = async (
    sessionDir: string,
    rawFileName: string
  ): Promise<string> => {
    const ext = path.extname(rawFileName).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const sourcePath = path.join(sessionDir, `source${ext}`);

    const entries = await fs.readdir(sessionDir).catch(() => [] as string[]);
    const partFiles = entries
      .filter((f) => /^part_\d+\.bin$/.test(f))
      .sort((a, b) => a.localeCompare(b));
    if (partFiles.length > 0) {
      const fh = await fs.open(sourcePath, 'w');
      try {
        for (const pf of partFiles) {
          const pPath = path.join(sessionDir, pf);
          const buf = await fs.readFile(pPath);
          await fh.write(buf);
          await fs.rm(pPath, {force: true}).catch(() => {});
        }
      } finally {
        await fh.close();
      }
    }

    const st = await fs.stat(sourcePath).catch(() => null);
    if (!st || st.size === 0) {
      const err = new Error('لم تصل بيانات الملف إلى الخادم، يرجى إعادة الرفع.') as Error & {
        status?: number;
      };
      err.status = 400;
      throw err;
    }
    return sourcePath;
  };

  const splitAudioSessionOnDisk = async (
    sessionDir: string,
    rawFileName: string,
    segmentSeconds = 75
  ) => {
    const sourcePath = await assembleAudioSessionFile(sessionDir, rawFileName);
    const cleanWavPath = path.join(sessionDir, 'normalized_clean.wav');
    const segPattern = path.join(sessionDir, 'seg_%03d.mp3');

    // Step 1: Normalize any WebM/Opus/M4A/MP4/OGG stream to a clean continuous 16kHz mono PCM WAV
    // so long MediaRecorder streams never suffer missing cues or early truncation during segmentation.
    let wavReady = false;
    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-err_detect',
          'ignore_err',
          '-fflags',
          '+genpts+discardcorrupt',
          '-i',
          sourcePath,
          '-vn',
          '-map',
          '0:a:0?',
          '-af',
          'aresample=async=1:first_pts=0',
          '-ar',
          '16000',
          '-ac',
          '1',
          '-c:a',
          'pcm_s16le',
          cleanWavPath,
        ],
        {timeout: LONG_MEDIA_TIMEOUT_MS}
      );
      const wavStat = await fs.stat(cleanWavPath).catch(() => null);
      if (wavStat && wavStat.size > 1000) wavReady = true;
    } catch {
      wavReady = false;
    }

    if (!wavReady) {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-err_detect',
          'ignore_err',
          '-i',
          sourcePath,
          '-vn',
          '-ar',
          '16000',
          '-ac',
          '1',
          '-c:a',
          'pcm_s16le',
          cleanWavPath,
        ],
        {timeout: LONG_MEDIA_TIMEOUT_MS}
      ).catch(() => {});
      const wavStat = await fs.stat(cleanWavPath).catch(() => null);
      if (wavStat && wavStat.size > 1000) wavReady = true;
    }

    const segInput = wavReady ? cleanWavPath : sourcePath;

    let probedDuration = 0;
    try {
      const {stdout: durOut} = await execFileAsync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        segInput,
      ]);
      const d = Number(durOut.trim());
      if (Number.isFinite(d) && d > 0) probedDuration = d;
    } catch {
      probedDuration = 0;
    }

    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-err_detect',
          'ignore_err',
          '-i',
          segInput,
          '-vn',
          '-ar',
          '16000',
          '-ac',
          '1',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '64k',
          '-f',
          'segment',
          '-segment_time',
          String(segmentSeconds),
          '-reset_timestamps',
          '1',
          segPattern,
        ],
        {timeout: LONG_MEDIA_TIMEOUT_MS}
      );
    } catch {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-err_detect',
          'ignore_err',
          '-i',
          sourcePath,
          '-vn',
          '-ar',
          '16000',
          '-ac',
          '1',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '64k',
          '-f',
          'segment',
          '-segment_time',
          String(segmentSeconds),
          '-reset_timestamps',
          '1',
          segPattern,
        ],
        {timeout: LONG_MEDIA_TIMEOUT_MS}
      ).catch(() => {});
    }

    const collectSegments = async () => {
      const allSegs = (await fs.readdir(sessionDir))
        .filter((f) => /^seg_\d+\.mp3$/.test(f))
        .sort();
      const valid: string[] = [];
      for (const f of allSegs) {
        const st = await fs.stat(path.join(sessionDir, f)).catch(() => null);
        if (st && st.size > 400) {
          valid.push(f);
        }
      }
      return valid;
    };

    let files = await collectSegments();

    // Single-file non-segmented fallback for short/edge voice notes
    if (files.length === 0) {
      try {
        await execFileAsync('ffmpeg', [
          '-y',
          '-err_detect',
          'ignore_err',
          '-i',
          segInput,
          '-vn',
          '-ar',
          '16000',
          '-ac',
          '1',
          '-c:a',
          'libmp3lame',
          '-b:a',
          '64k',
          path.join(sessionDir, 'seg_000.mp3'),
        ]);
        files = await collectSegments();
      } catch {
        // handled below
      }
    }

    await fs.rm(cleanWavPath, {force: true}).catch(() => {});
    await fs.rm(sourcePath, {force: true}).catch(() => {});

    if (files.length === 0) {
      const err = new Error('لم يُعثر على مسار صوتي قابل للتفريغ داخل هذا الملف.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const segments = files.map((name, idx) => ({
      name,
      startSec: idx * segmentSeconds,
      endSec: (idx + 1) * segmentSeconds,
    }));

    return {
      segments,
      totalDurationSec: probedDuration > 0 ? probedDuration : files.length * segmentSeconds,
    };
  };

  app.post('/api/audio-session/split', requireAuth, async (req, res) => {
    try {
      const body = req.body as {sessionId?: unknown; fileName?: unknown};
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const rawFileName = typeof body.fileName === 'string' ? body.fileName : 'lecture.bin';
      const sessionDir = getAudioSessionDir(sessionId);

      if (!sessionDir) {
        res.status(400).json({error: 'معرّف الجلسة غير صالح.'});
        return;
      }

      const splitResult = await splitAudioSessionOnDisk(sessionDir, rawFileName, 40);
      res.json(splitResult);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400) {
        res.status(400).json({error: errObj.message});
        return;
      }
      console.error('Audio session split error:', error);
      res.status(500).json({
        error: 'تعذر معالجة هذا الملف الصوتي/المرئي. تأكد من سلامة الملف وحاول مجدداً.',
      });
    }
  });

  app.post('/api/audio-session/transcribe-segment', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        sessionId?: unknown;
        segmentName?: unknown;
        languageMode?: unknown;
        startSec?: unknown;
      };
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
      const segmentName = typeof body.segmentName === 'string' ? body.segmentName : '';
      const languageMode = typeof body.languageMode === 'string' ? body.languageMode : 'mixed';
      const startSec = Math.max(0, Number(body.startSec) || 0);

      const sessionDir = getAudioSessionDir(sessionId);
      if (!sessionDir || !/^seg_\d+\.mp3$/.test(segmentName)) {
        res.status(400).json({error: 'بيانات الجزء المطلوب تفريغه غير صالحة.'});
        return;
      }

      const segPath = path.join(sessionDir, segmentName);
      const mp3Buf = await fs.readFile(segPath);
      const base64Audio = mp3Buf.toString('base64');

      const ai = createAiClient();
      const prompt = buildTranscriptionPrompt(languageMode, startSec);
      const transcript = await transcribeInlineAudio(ai, base64Audio, 'audio/mp3', prompt);

      await fs.rm(segPath, {force: true}).catch(() => {});

      res.json({transcript});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.delete('/api/audio-session/:sessionId', requireAuth, async (req, res) => {
    const sessionDir = getAudioSessionDir(req.params.sessionId);
    if (sessionDir) {
      await fs.rm(sessionDir, {recursive: true, force: true}).catch(() => {});
    }
    res.json({ok: true});
  });

  const buildDeterministicTranscriptAnalysis = (
    rawTranscript: string,
    title: string,
    languageMode: string
  ): Record<string, unknown> => {
    const paragraphs = rawTranscript
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const annotatedSegments = (paragraphs.length > 0 ? paragraphs : [rawTranscript]).map((p) => {
      const tsMatch = /^\[(\d{2}:\d{2}(?::\d{2})?)\]\s*/.exec(p);
      return {
        timestamp: tsMatch?.[1] || '00:00',
        text: p,
        highlights: [] as string[],
        category: 'normal',
      };
    });
    return {
      title,
      subtitle: 'تفريغ نصي كامل محفوظ بدون فقدان',
      overview:
        paragraphs[0]?.slice(0, 320) ||
        rawTranscript.slice(0, 320),
      annotatedSegments,
      sections: [
        {
          heading: 'النص المفرّغ الكامل',
          points: annotatedSegments.slice(0, 8).map((s) => s.text.slice(0, 240)),
          highlight: annotatedSegments[0]?.text.slice(0, 180) || '',
        },
      ],
      comparisonTable: {title: 'جدول المحاور', headers: [], rows: []},
      clinicalPearls: [],
      slides: [],
      mcqs: [],
      shortQuestions: [],
      disclaimer:
        'اكتمل التفريغ الصوتي الكامل وحُفظ النص الحرفي بالكامل. يمكنك الضغط على زر التحليل لاحقاً عند استقرار حصة المفتاح لاستخراج التظليل والأسئلة الإضافية.',
      fullTranscript: rawTranscript,
      direction: languageMode === 'en' ? 'ltr' : 'rtl',
    };
  };

  const runAnalyzeTranscript = async (
    body: {
      transcript?: unknown;
      title?: unknown;
      languageMode?: unknown;
      includeHighlights?: unknown;
      includeBullets?: unknown;
      includeQuiz?: unknown;
      questionCount?: unknown;
    },
    user?: PublicUser,
    retryOptions?: TransientRetryOptions
  ) => {
    const rawTranscript =
      typeof body.transcript === 'string' ? body.transcript.trim() : '';
    if (!rawTranscript) {
      const err = new Error('النص المفرّغ فارغ؛ فرّغ الصوت أولاً.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : 'محاضرة صوتية مفرّغة';
    const languageMode =
      typeof body.languageMode === 'string' ? body.languageMode : 'mixed';
    const includeHighlights = body.includeHighlights !== false;
    const includeBullets = body.includeBullets !== false;
    const includeQuiz = body.includeQuiz !== false;
    const questionCount = Math.min(
      50,
      Math.max(1, Number(body.questionCount) || 8)
    );

    const ai = createAiClient();

    const langNote =
      languageMode === 'ar'
        ? 'اكتب التحليل والملخص بالعربية الفصحى الواضحة مع الحفاظ على كلام المحاضرة الكامل.'
        : languageMode === 'en'
        ? 'Write segments, highlights, bullet points, and quiz in clear academic English.'
        : 'حافظ على الأسلوب ثنائي اللغة (العربية مع المصطلحات الإنجليزية العلمية الدقيقة كما وردت في المحاضرة).';

    const transcriptChunks: string[] = [];
    const annotChunkSize = 4500;
    const rawParas = rawTranscript
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    let currentBuf = '';
    for (const para of rawParas) {
      if (currentBuf && currentBuf.length + para.length + 2 > annotChunkSize) {
        transcriptChunks.push(currentBuf);
        currentBuf = para;
      } else {
        currentBuf = currentBuf ? `${currentBuf}\n\n${para}` : para;
      }
    }
    if (currentBuf) {
      transcriptChunks.push(currentBuf);
    }
    if (transcriptChunks.length === 0) {
      for (let i = 0; i < rawTranscript.length; i += annotChunkSize) {
        transcriptChunks.push(rawTranscript.slice(i, i + annotChunkSize));
      }
    }

    const allAnnotatedSegments: Array<{
      timestamp: string;
      text: string;
      highlights: string[];
      category: string;
      note?: string;
    }> = [];

    const runSegmentsAnnotation = async () => {
      if (!(includeHighlights || transcriptChunks.length > 1 || rawTranscript.length > 3500)) {
        return;
      }
      const segmentSchema = {
        type: Type.OBJECT,
        properties: {
          annotatedSegments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: {type: Type.STRING},
                text: {type: Type.STRING},
                highlights: {type: Type.ARRAY, items: {type: Type.STRING}},
                category: {type: Type.STRING},
                note: {type: Type.STRING},
              },
              required: ['timestamp', 'text', 'highlights', 'category'],
            },
          },
        },
        required: ['annotatedSegments'],
      };

      for (let b = 0; b < transcriptChunks.length; b += 3) {
        if (b > 0) await new Promise((r) => setTimeout(r, 120));
        const batch = transcriptChunks.slice(b, b + 3);
        const batchRes = await Promise.all(
          batch.map(async (chunkText, off) => {
            const verbatimFallback = () =>
              chunkText
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((p) => {
                  const ts = /^\[(\d{2}:\d{2}(?::\d{2})?)\]\s*/.exec(p);
                  return {
                    timestamp: ts?.[1] || '00:00',
                    text: p,
                    highlights: [] as string[],
                    category: 'normal',
                  };
                });

            if (!includeHighlights) {
              return verbatimFallback();
            }

            try {
              const segResp = await generateTextWithFallback(ai, {
                contents: `قسّم وأشّر الجزء (${b + off + 1}/${transcriptChunks.length}) من النص المفرّغ التالي بالكامل 100% حرفياً دون حذف أو تلخيص أي سطر أو كلمة. ضع في (highlights) المصطلحات والعبارات المفتاحية المطابقة حرفياً لنفس النص داخل (text)، وحدد (category) من ("normal" | "high_yield" | "definition" | "exam_hint")، مع ملاحظة (note) عند الحاجة.\n${langNote}\n\nالنص:\n${chunkText}`,
                systemInstruction:
                  'أنت محلل محاضرات أكاديمي: تحفظ كامل النص المفرّغ بنسبة 100% دون اختصار وتؤشّر وتظلّل أهم المفاهيم والأسئلة المتوقعة فيه.',
                responseMimeType: 'application/json',
                responseSchema: segmentSchema,
                maxOutputTokens: 32768,
                retryOptions,
              });
              const segParsed = safeParseModelJson<{
                annotatedSegments?: Array<{
                  timestamp: string;
                  text: string;
                  highlights: string[];
                  category: string;
                  note?: string;
                }>;
              }>((segResp.text ?? '{}').trim());
              if (Array.isArray(segParsed.annotatedSegments) && segParsed.annotatedSegments.length > 0) {
                const segChars = segParsed.annotatedSegments.reduce(
                  (acc, s) => acc + String(s.text || '').length,
                  0
                );
                if (segChars >= chunkText.length * 0.68) {
                  return segParsed.annotatedSegments;
                }
              }
            } catch {
              // Fall through to verbatim preservation fallback
            }
            return verbatimFallback();
          })
        );
        for (const arr of batchRes) {
          allAnnotatedSegments.push(...arr);
        }
      }
    };

    const runSummaryCondensation = async (): Promise<string> => {
      if (rawTranscript.length <= 35000) return rawTranscript;
      const chunkSize = 26000;
      const chunks: string[] = [];
      for (let i = 0; i < rawTranscript.length; i += chunkSize) {
        chunks.push(rawTranscript.slice(i, i + chunkSize));
      }
      const condensedParts: string[] = [];
      for (let b = 0; b < chunks.length; b += 3) {
        if (b > 0) await new Promise((r) => setTimeout(r, 120));
        const resBatch = await Promise.all(
          chunks.slice(b, b + 3).map(async (c, off) => {
            const r = await generateTextWithFallback(ai, {
              contents: `لخّص وحافظ على جميع الأفكار والتعريفات والأرقام والتنبيهات الامتحانية من الجزء (${b + off + 1}/${chunks.length}) من تفريغ المحاضرة:\n\n${c}`,
              systemInstruction:
                'أنت مساعد أكاديمي تحافظ على المصطلحات العربية والإنجليزية الدقيقة من المحاضرات الصوتية.',
              retryOptions,
              fastMode: true,
            });
            return (r.text ?? '').trim();
          })
        );
        condensedParts.push(...resBatch);
      }
      return condensedParts.filter(Boolean).join('\n\n---\n\n');
    };

    const [, summarySource] = await Promise.all([
      runSegmentsAnnotation(),
      runSummaryCondensation(),
    ]);

    const analysisSchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        overview: {type: Type.STRING},
        annotatedSegments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              timestamp: {type: Type.STRING},
              text: {type: Type.STRING},
              highlights: {type: Type.ARRAY, items: {type: Type.STRING}},
              category: {type: Type.STRING},
              note: {type: Type.STRING},
            },
            required: ['timestamp', 'text', 'highlights', 'category'],
          },
        },
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              heading: {type: Type.STRING},
              points: {type: Type.ARRAY, items: {type: Type.STRING}},
              highlight: {type: Type.STRING},
            },
            required: ['heading', 'points', 'highlight'],
          },
        },
        comparisonTable: {
          type: Type.OBJECT,
          properties: {
            title: {type: Type.STRING},
            headers: {type: Type.ARRAY, items: {type: Type.STRING}},
            rows: {
              type: Type.ARRAY,
              items: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
          },
          required: ['title', 'headers', 'rows'],
        },
        clinicalPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
        slides: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
              takeaway: {type: Type.STRING},
              narration: {type: Type.STRING},
            },
            required: ['title', 'bullets', 'takeaway', 'narration'],
          },
        },
        mcqs: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: {type: Type.STRING},
              options: {type: Type.ARRAY, items: {type: Type.STRING}},
              correctIndex: {type: Type.INTEGER},
              explanation: {type: Type.STRING},
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
        shortQuestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: {type: Type.STRING},
              answer: {type: Type.STRING},
            },
            required: ['question', 'answer'],
          },
        },
        disclaimer: {type: Type.STRING},
      },
      required: [
        'title',
        'subtitle',
        'overview',
        'annotatedSegments',
        'sections',
        'comparisonTable',
        'clinicalPearls',
        'slides',
        'mcqs',
        'shortQuestions',
        'disclaimer',
      ],
    };

    const skipSegmentsInGlobal = allAnnotatedSegments.length > 0;
    const prompt = [
      `عنوان المحاضرة: ${title}`,
      langNote,
      skipSegmentsInGlobal
        ? '1) اترك annotatedSegments فارغة [] لأنه تم استخراج الفقرات المؤشّرة بالكامل على دفعات، وركّز على التلخيص العميق والشامل للمحاضرة كلها.'
        : includeHighlights
        ? '1) قسّم النص المفرّغ إلى فقرات شاملة تحفظ كل كلام المحاضرة (annotatedSegments) مع timestamp مثل "00:00"، وضع في (highlights) الكلمات والعبارات المفتاحية المطابقة حرفياً لنفس النص داخل (text) ليتم تظليلها، وحدد (category) كأحد القيم فقط: "normal" أو "high_yield" أو "definition" أو "exam_hint"، مع ملاحظة (note) للفقرات المهمة.'
        : 'أدرج annotatedSegments الأساسية بنص منسق.',
      includeBullets
        ? '2) استخرج ملخص النقاط الكامل والمفصل (sections — ٨ إلى ١٢ قسماً تغطي المحاضرة كاملة) وجدول مقارنة (comparisonTable) ونقاط ذهبية (clinicalPearls) و٥–٦ شرائح تعليمية (slides).'
        : 'أدرج قسماً تمهيدياً مختصراً فقط في sections.',
      includeQuiz
        ? `3) أنشئ ${questionCount} أسئلة اختيار من متعدد (mcqs) بأربعة خيارات ورقم الإجابة الصحيحة (correctIndex 0-3) وشرح، بالإضافة إلى ٥ أسئلة مقالية قصيرة مع الإجابة النموذجية (shortQuestions) مما ذُكر في المحاضرة.`
        : 'اترك مصفوفات الأسئلة فارغة إذا لم تُطلب.',
      `\n\nمحتوى المحاضرة:\n${summarySource.slice(0, 48000)}`,
    ].join('\n');

    const response = await generateTextWithFallback(ai, {
      contents: prompt,
      systemInstruction:
        'أنت أستاذ جامعي ومحلل محاضرات صوتية محترف. مهمتك استخراج النص المنسق بالكامل مع تأشير وتظليل المصطلحات المهمة والأسئلة المتوقعة في الامتحان والملخص الشامل بدقة عالية.',
      responseMimeType: 'application/json',
      responseSchema: analysisSchema,
      maxOutputTokens: 8192,
      retryOptions,
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر تحليل النص المفرّغ، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<Record<string, unknown>>(jsonText);
    if (allAnnotatedSegments.length > 0) {
      parsed.annotatedSegments = allAnnotatedSegments;
    } else if (!Array.isArray(parsed.annotatedSegments) || parsed.annotatedSegments.length === 0) {
      parsed.annotatedSegments = rawTranscript
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => ({timestamp: '00:00', text: p, highlights: [], category: 'normal'}));
    }
    parsed.fullTranscript = rawTranscript;
    parsed.direction = languageMode === 'en' ? 'ltr' : 'rtl';
    if (user) {
      logUserActivity(user.id, 'transcribe', 'تفريغ المحاضرات الصوتية', title);
    }
    return {analysis: parsed};
  };

  app.post('/api/analyze-transcript', requireAuth, async (req, res) => {
    try {
      const result = await runAnalyzeTranscript(
        req.body as {
          transcript?: unknown;
          title?: unknown;
          languageMode?: unknown;
          includeHighlights?: unknown;
          includeBullets?: unknown;
          includeQuiz?: unknown;
          questionCount?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  const runGenerateImage = async (
    body: {
      prompt?: unknown;
      aspectRatio?: unknown;
      style?: unknown;
      referenceImageBase64?: unknown;
      referenceMimeType?: unknown;
    },
    user?: PublicUser
  ) => {
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!rawPrompt) {
      const err = new Error('من فضلك اكتب وصف الصورة المطلوب توليدها.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const ratioDims: Record<string, {w: number; h: number}> = {
      '1:1': {w: 1024, h: 1024},
      '16:9': {w: 1280, h: 720},
      '4:3': {w: 1200, h: 900},
      '3:4': {w: 900, h: 1200},
      '9:16': {w: 720, h: 1280},
    };
    const aspectRatio = ratioDims[String(body.aspectRatio)]
      ? String(body.aspectRatio)
      : '1:1';
    const {w, h} = ratioDims[aspectRatio];

    const stylePrompts: Record<string, string> = {
      drawn:
        'Expressive hand-drawn editorial & fine-art illustration style with delicate ink linework, warm shading washes, organic cross-hatching, and classic parchment/studio tones',
      human_organs:
        'Detailed scientific anatomical illustration of human body organs (heart, brain, lungs, liver, kidneys, skeleton, or requested organ) with accurate anatomical proportions, cross-sectional clarity, vascular branches, and bilingual callout labels',
      realistic:
        'Hyper-detailed photorealistic-style editorial studio visual composition with layered volumetric lighting, realistic depth of field, atmospheric shadows, rich material reflections, and lifelike proportions',
      medical_illustration:
        'Clean luxury scientific & medical anatomical diagram illustration with multi-layered gradients, clear glowing structures, callout labels, and crisp editorial typography',
      infographic:
        'Modern visual educational infographic diagram with structured cards, directional arrows, icons, rich multi-color accents, and clear visual hierarchy',
      digital_art:
        'High-end editorial digital art vector composition with luminous gradients, layered geometric depth, and vibrant color harmony',
    };
    const styleInstruction =
      stylePrompts[String(body.style)] || stylePrompts.drawn;

    const svgSchema = {
      type: Type.OBJECT,
      properties: {
        svgMarkup: {
          type: Type.STRING,
          description: `Complete standalone valid <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"> markup with rich <defs> linear/radial gradients, detailed shapes, paths, labels, and refined visual design. Do NOT include <script> tags.`,
        },
        captionText: {
          type: Type.STRING,
          description: 'Short description of the generated visual in Arabic or English.',
        },
      },
      required: ['svgMarkup', 'captionText'],
    };

    const fullPrompt = [
      `Create a museum-grade, deeply detailed editorial illustration as standalone SVG artwork at viewBox="0 0 ${w} ${h}" width="${w}" height="${h}".`,
      `Art Style: ${styleInstruction}.`,
      `Subject / Prompt: ${rawPrompt}`,
      'Strict Visual Quality Standards:',
      '- Layer at least 5 visual depth planes: atmospheric backdrop gradient, ambient light halos/rays (<radialGradient>), architectural or anatomical main subject composed of refined cubic Bézier paths with highlight & shadow shading stops, secondary fine details (vessels, textures, glow particles), and crisp callout framing.',
      '- Use <defs> with multi-stop <linearGradient>, <radialGradient>, and subtle <filter id="softGlow"> / <feDropShadow> for true studio dimensionality instead of flat basic geometric circles or blocks.',
      '- Keep typography/callout badges neatly aligned with generous padding inside rounded pills or callout lines so text NEVER overlaps or clips outside the canvas.',
      '- Avoid generic black-box backgrounds; match palette harmoniously to the subject.',
      '- Never include external image URLs or <script> tags.',
    ].join('\n');

    const parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> =
      [];

    if (
      typeof body.referenceImageBase64 === 'string' &&
      body.referenceImageBase64.trim()
    ) {
      parts.push({
        inlineData: {
          data: body.referenceImageBase64.replace(/^data:[^;]+;base64,/, ''),
          mimeType:
            typeof body.referenceMimeType === 'string' && body.referenceMimeType
              ? body.referenceMimeType
              : 'image/png',
        },
      });
    }
    parts.push({text: fullPrompt});

    const ai = createAiClient();

    // 1) Real picture from Gemini's image model (best quality, correct text, true shading).
    const rasterPrompt = [
      `Create a high-quality ${aspectRatio} image.`,
      `Style: ${styleInstruction}.`,
      `Subject: ${rawPrompt}`,
      'Scientific accuracy matters: correct anatomy and proportions, clean composition, no watermark.',
      'Keep any text labels short, correctly spelled and clearly legible; avoid paragraphs of text.',
    ].join('\n');
    const rasterParts = parts.length > 1 ? [...parts.slice(0, -1), {text: rasterPrompt}] : [{text: rasterPrompt}];
    const raster = await generateRasterImage(ai, rasterParts, aspectRatio);
    if (raster) {
      if (user) {
        logUserActivity(user.id, 'images', 'توليد الصور الإبداعية', rawPrompt.slice(0, 60));
      }
      return {imageUrl: raster.dataUrl, aspectRatio, captionText: raster.caption};
    }

    // 2) Fallback: SVG illustration written by the text model.
    const response = await generateTextWithFallback(ai, {
      contents: {parts},
      systemInstruction:
        'You are an award-winning medical & scientific editorial illustrator specializing in ultra-detailed layered vector illustrations with anatomical precision, cinematic shading, and clean composition.',
      responseMimeType: 'application/json',
      responseSchema: svgSchema,
      maxOutputTokens: 16384,
    });

    const rawJson = (response.text ?? '').trim();
    if (!rawJson) {
      const err = new Error('تعذر توليد التصميم، جرّب توضيح الوصف قليلاً.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<{
      svgMarkup?: string;
      captionText?: string;
    }>(rawJson);

    let svgMarkup = (parsed.svgMarkup ?? '').trim();
    const svgStart = svgMarkup.indexOf('<svg');
    const svgEnd = svgMarkup.lastIndexOf('</svg>');
    if (svgStart === -1 || svgEnd === -1) {
      const err = new Error('تعذر إخراج الرسم بشكل سليم، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }
    svgMarkup = svgMarkup
      .slice(svgStart, svgEnd + 6)
      .replace(/<script[\s\S]*?<\/script>/gi, '');

    if (user) {
      logUserActivity(user.id, 'images', 'توليد الصور الإبداعية', rawPrompt.slice(0, 60));
    }

    return {
      svgMarkup,
      aspectRatio,
      captionText: (parsed.captionText ?? '').trim(),
    };
  };

  app.post('/api/generate-image', requireAuth, async (req, res) => {
    try {
      const result = await runGenerateImage(
        req.body as {
          prompt?: unknown;
          aspectRatio?: unknown;
          style?: unknown;
          referenceImageBase64?: unknown;
          referenceMimeType?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  const runFlashcardsGenerate = async (
    body: {
      title?: unknown;
      sourceText?: unknown;
      fileDataBase64?: unknown;
      mimeType?: unknown;
      count?: unknown;
      languageMode?: unknown;
      focusStyle?: unknown;
    },
    user?: PublicUser
  ) => {
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : 'بطاقات المراجعة الدراسية';
    const sourceText =
      typeof body.sourceText === 'string' ? body.sourceText.trim() : '';
    const fileDataBase64 =
      typeof body.fileDataBase64 === 'string' ? body.fileDataBase64.trim() : '';
    const mimeType =
      typeof body.mimeType === 'string' && body.mimeType.trim()
        ? body.mimeType.trim()
        : 'application/pdf';
    const count = Math.min(200, Math.max(5, Number(body.count) || 12));
    const languageMode =
      body.languageMode === 'en' || body.languageMode === 'mixed'
        ? body.languageMode
        : 'ar';
    const focusStyle =
      body.focusStyle === 'exam_traps' || body.focusStyle === 'clinical_cases'
        ? body.focusStyle
        : 'high_yield';

    if (!sourceText && !fileDataBase64) {
      const err = new Error('أدخل الموضوع أو النص أو ارفع ملفاً لتوليد البطاقات التعليمية.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const flashcardsSchema = {
      type: Type.OBJECT,
      properties: {
        deckTitle: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        cards: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: {type: Type.STRING},
              category: {type: Type.STRING},
              front: {type: Type.STRING},
              back: {type: Type.STRING},
              hint: {type: Type.STRING},
              pearl: {type: Type.STRING},
            },
            required: ['id', 'category', 'front', 'back', 'hint', 'pearl'],
          },
        },
      },
      required: ['deckTitle', 'subtitle', 'cards'],
    };

    const atomicCardRule = [
      'STRICT ONE-CONCEPT-PER-CARD RULE (MANDATORY):',
      '- Put STRICTLY ONE single, focused question or concept on "front" (1 concise question ONLY).',
      '- Put ONE direct, crisp, high-yield answer on "back".',
      '- NEVER pack 2 or 3 questions into a single card, NEVER output multi-part numbered sub-questions (no "1)... 2)... 3)...") in "front", and NEVER merge unrelated facts into one card.',
      '- Split every distinct fact into its own separate flashcard.',
    ].join('\n');

    const langDirective =
      languageMode === 'en'
        ? 'Write all card fronts, backs, hints, and pearls in crisp academic English.'
        : languageMode === 'mixed'
        ? 'اكتب الشرح بالعربية الواضحة المبسطة مع إبقاء المصطلحات العلمية والطبية الدقيقة بالإنجليزية.'
        : 'اكتب جميع البطاقات باللغة العربية الفصحى الواضحة والمبسطة مع المصطلحات العلمية المهمة.';

    const focusDirective =
      focusStyle === 'exam_traps'
        ? 'Focus on high-yield exam traps, classic distractors, numerical cutoffs, and "Next Best Step" clinical exam distinctions — one question per card.'
        : focusStyle === 'clinical_cases'
        ? 'Format fronts as concise single-question clinical vignettes and backs as the direct diagnosis, best test, or first-line management.'
        : 'Focus on active-recall atomic concepts, definitions, mechanisms, and classic clinical pearls — strictly 1 question per card.';

    const ai = createAiClient();

    type RawCard = {
      id?: string;
      category?: string;
      front?: string;
      back?: string;
      hint?: string;
      pearl?: string;
    };
    const allCards: RawCard[] = [];
    let deckTitle = title;
    let subtitle = 'بطاقات استذكار نشط — EHA';

    const batchCount =
      count > 20 || (sourceText && sourceText.length > 26000)
        ? Math.min(8, Math.max(2, Math.ceil(count / 18)))
        : 1;

    if (batchCount === 1) {
      const prompt = [
        `الموضوع أو العنوان: ${title}`,
        `أنشئ ${count} بطاقة فلاش كارد (Flashcards) تعليمية دقيقة جداً ومرتبة للاستذكار النشط تغطي كامل المحتوى.`,
        atomicCardRule,
        langDirective,
        focusDirective,
        sourceText
          ? `\nالمحتوى المرجعي:\n${sourceText.slice(0, 36000)}`
          : '\nاستخرج البطاقات بدقة من الملف المرفق.',
      ].join('\n');

      const parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> = [];
      if (fileDataBase64) {
        parts.push({
          inlineData: {
            data: fileDataBase64.replace(/^data:[^;]+;base64,/, ''),
            mimeType,
          },
        });
      }
      parts.push({text: prompt});

      const response = await generateTextWithFallback(ai, {
        contents: {parts},
        systemInstruction:
          'أنت أستاذ طب وتربية محترف في إعداد بطاقات الاستذكار النشط (Active Recall Flashcards). كل بطاقة يجب أن تحتوي على سؤال واحد فقط ومفهوم واحد فقط في الواجهة الأمامية وإجابة مركزة مباشرة في الواجهة الخلفية.',
        responseMimeType: 'application/json',
        responseSchema: flashcardsSchema,
        maxOutputTokens: 8192,
        retryOptions: {backgroundWaitOn429: true},
      });

      const jsonText = (response.text ?? '').trim();
      if (!jsonText) {
        const err = new Error('تعذر توليد البطاقات، حاول مرة أخرى.') as Error & {status?: number};
        err.status = 502;
        throw err;
      }
      const parsed = safeParseModelJson<{
        deckTitle?: string;
        subtitle?: string;
        cards?: RawCard[];
      }>(jsonText);
      if (parsed.deckTitle) deckTitle = parsed.deckTitle;
      if (parsed.subtitle) subtitle = parsed.subtitle;
      if (Array.isArray(parsed.cards)) allCards.push(...parsed.cards);
    } else {
      const perBatch = Math.ceil(count / batchCount);
      const totalLen = sourceText.length;
      const windows: string[] = [];
      if (sourceText) {
        const winSize = Math.max(12000, Math.min(28000, Math.ceil(totalLen / batchCount) + 1500));
        for (let b = 0; b < batchCount; b++) {
          const start = Math.floor((b * Math.max(0, totalLen - winSize)) / Math.max(1, batchCount - 1));
          windows.push(sourceText.slice(start, start + winSize));
        }
      } else {
        for (let b = 0; b < batchCount; b++) {
          windows.push('');
        }
      }

      const results = await Promise.all(
        windows.map(async (chunkText, idx) => {
          const p = [
            `الموضوع: ${title} — الدفعة (${idx + 1}/${batchCount})`,
            `أنشئ ${perBatch} بطاقة فلاش كارد مميزة غير مكررة. التزم بصرامة بوضع سؤال واحد فقط ومعلومة واحدة فقط في كل بطاقة.`,
            atomicCardRule,
            langDirective,
            focusDirective,
            chunkText
              ? `\nالمحتوى المرجعي لهذا الجزء:\n${chunkText}`
              : `\nاستخرج ${perBatch} بطاقة مختلفة غير مكررة من الجزء رقم ${idx + 1} من الملف المرفق.`,
          ].join('\n');
          const parts: Array<{text?: string; inlineData?: {data: string; mimeType: string}}> = [];
          if (fileDataBase64 && !chunkText) {
            parts.push({
              inlineData: {
                data: fileDataBase64.replace(/^data:[^;]+;base64,/, ''),
                mimeType,
              },
            });
          }
          parts.push({text: p});
          const r = await generateTextWithFallback(ai, {
            contents: fileDataBase64 && !chunkText ? {parts} : p,
            systemInstruction:
              'أنت أستاذ طب وتربية محترف في إعداد بطاقات الاستذكار النشط. أخرج بطاقات دقيقة غير مكررة وبسؤال واحد فقط في كل بطاقة.',
            responseMimeType: 'application/json',
            responseSchema: flashcardsSchema,
            maxOutputTokens: 6144,
            retryOptions: {backgroundWaitOn429: true},
          });
          const parsed = safeParseModelJson<{
            deckTitle?: string;
            subtitle?: string;
            cards?: RawCard[];
          }>((r.text ?? '{}').trim());
          return parsed;
        })
      );

      const seenFronts = new Set<string>();
      results.forEach((parsed, rIdx) => {
        if (rIdx === 0 && parsed.deckTitle) deckTitle = parsed.deckTitle;
        if (rIdx === 0 && parsed.subtitle) subtitle = parsed.subtitle;
        for (const c of parsed.cards || []) {
          const norm = (c.front || '').trim().toLowerCase().slice(0, 80);
          if (!norm || seenFronts.has(norm)) continue;
          seenFronts.add(norm);
          allCards.push({
            ...c,
            id: c.id || `card-${allCards.length + 1}`,
          });
        }
      });
    }

    const finalCards = allCards.slice(0, count);
    if (user) {
      logUserActivity(user.id, 'flashcards', 'فلاش كارد', deckTitle || title);
    }

    return {
      deck: {
        deckTitle,
        subtitle,
        direction: languageMode === 'en' ? 'ltr' : 'rtl',
        cards: finalCards,
      },
    };
  };

  app.post('/api/flashcards/generate', requireAuth, async (req, res) => {
    try {
      const result = await runFlashcardsGenerate(
        req.body as {
          title?: unknown;
          sourceText?: unknown;
          fileDataBase64?: unknown;
          mimeType?: unknown;
          count?: unknown;
          languageMode?: unknown;
          focusStyle?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/flashcards/export-apkg', requireAuth, async (req, res) => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-apkg-'));
    try {
      const body = req.body as {
        deckTitle?: unknown;
        direction?: unknown;
        cards?: Array<{
          id?: unknown;
          front?: unknown;
          back?: unknown;
          category?: unknown;
          hint?: unknown;
          pearl?: unknown;
        }>;
      };

      const deckTitleRaw = typeof body.deckTitle === 'string' ? body.deckTitle.trim() : '';
      const deckTitle = deckTitleRaw || 'EHA Medical Flashcards';
      const direction = body.direction === 'ltr' ? 'ltr' : 'rtl';
      const rawCards = Array.isArray(body.cards) ? body.cards : [];
      const cards = rawCards
        .map((c) => ({
          front: typeof c?.front === 'string' ? c.front.trim() : '',
          back: typeof c?.back === 'string' ? c.back.trim() : '',
          category: typeof c?.category === 'string' ? c.category.trim() : '',
          hint: typeof c?.hint === 'string' ? c.hint.trim() : '',
          pearl: typeof c?.pearl === 'string' ? c.pearl.trim() : '',
        }))
        .filter((c) => c.front && c.back);

      if (cards.length === 0) {
        res.status(400).json({error: 'لا توجد بطاقات صالحة للتصدير بصيغة Anki (.apkg).'});
        return;
      }

      const escapeHtml = (s: string) =>
        s
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\r?\n/g, '<br>');

      const nowMs = Date.now();
      const nowSec = Math.floor(nowMs / 1000);
      const dayEpochSec = Math.floor(nowSec / 86400) * 86400;
      const modelId = nowMs;
      const deckId = nowMs + 1;
      const isRtlField = direction !== 'ltr';

      const dbPath = path.join(tmpDir, 'collection.anki2');
      const {DatabaseSync} = await import('node:sqlite');
      const ankiDb = new DatabaseSync(dbPath);

      ankiDb.exec(`
        CREATE TABLE col (
          id integer primary key,
          crt integer not null,
          mod integer not null,
          scm integer not null,
          ver integer not null,
          dty integer not null,
          usn integer not null,
          ls integer not null,
          conf text not null,
          models text not null,
          decks text not null,
          dconf text not null,
          tags text not null
        );
        CREATE TABLE notes (
          id integer primary key,
          guid text not null,
          mid integer not null,
          mod integer not null,
          usn integer not null,
          tags text not null,
          flds text not null,
          sfld text not null,
          csum integer not null,
          flags integer not null,
          data text not null
        );
        CREATE TABLE cards (
          id integer primary key,
          nid integer not null,
          did integer not null,
          ord integer not null,
          mod integer not null,
          usn integer not null,
          type integer not null,
          queue integer not null,
          due integer not null,
          ivl integer not null,
          factor integer not null,
          reps integer not null,
          lapses integer not null,
          left integer not null,
          odue integer not null,
          odid integer not null,
          flags integer not null,
          data text not null
        );
        CREATE TABLE revlog (
          id integer primary key,
          cid integer not null,
          usn integer not null,
          ease integer not null,
          ivl integer not null,
          lastIvl integer not null,
          factor integer not null,
          time integer not null,
          type integer not null
        );
        CREATE TABLE graves (
          usn integer not null,
          oid integer not null,
          type integer not null
        );
        CREATE INDEX ix_notes_usn on notes (usn);
        CREATE INDEX ix_cards_usn on cards (usn);
        CREATE INDEX ix_revlog_usn on revlog (usn);
        CREATE INDEX ix_cards_nid on cards (nid);
        CREATE INDEX ix_cards_sched on cards (did, queue, due);
        CREATE INDEX ix_revlog_cid on revlog (cid);
        CREATE INDEX ix_notes_csum on notes (csum);
      `);

      const confJson = JSON.stringify({
        nextPos: 1,
        estTimes: true,
        activeDecks: [deckId],
        sortType: 'noteFld',
        timeLim: 0,
        sortBackwards: false,
        addToCur: true,
        curDeck: deckId,
        newBury: true,
        newSpread: 0,
        dueCounts: true,
        curModel: String(modelId),
        collapseTime: 1200,
      });

      const modelsJson = JSON.stringify({
        [String(modelId)]: {
          id: modelId,
          name: 'EHA Study Card',
          type: 0,
          mod: nowSec,
          usn: 0,
          sortf: 0,
          did: deckId,
          tmpls: [
            {
              name: 'Card 1',
              ord: 0,
              qfmt: `<div dir="${direction}" class="eha-front">{{Front}}</div>`,
              afmt: `<div dir="${direction}" class="eha-front">{{Front}}</div>\n\n<hr id=answer>\n\n<div dir="${direction}" class="eha-back">{{Back}}</div>`,
              bqfmt: '',
              bafmt: '',
              did: null,
              bfont: '',
              bsize: 0,
            },
          ],
          flds: [
            {name: 'Front', ord: 0, sticky: false, rtl: isRtlField, font: 'Arial', size: 20, media: []},
            {name: 'Back', ord: 1, sticky: false, rtl: isRtlField, font: 'Arial', size: 20, media: []},
          ],
          css: `.card { font-family: Cairo, Arial, sans-serif; font-size: 20px; text-align: center; line-height: 1.6; padding: 14px; }
.eha-front { font-weight: 700; margin-bottom: 10px; }
.eha-hint { font-size: 14px; opacity: 0.78; margin-top: 8px; }
.eha-back { font-weight: 600; margin-top: 10px; }
.eha-pearl { font-size: 14px; margin-top: 12px; padding-top: 8px; border-top: 1px solid rgba(148,163,184,0.35); opacity: 0.92; }`,
          latexPre:
            '\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n',
          latexPost: '\\end{document}',
          req: [[0, 'any', [0]]],
        },
      });

      const decksJson = JSON.stringify({
        '1': {
          id: 1,
          name: 'Default',
          mod: nowSec,
          usn: 0,
          lrnToday: [0, 0],
          revToday: [0, 0],
          newToday: [0, 0],
          timeToday: [0, 0],
          collapsed: false,
          desc: '',
          dyn: 0,
          extendNew: 10,
          extendRev: 50,
          conf: 1,
        },
        [String(deckId)]: {
          id: deckId,
          name: deckTitle,
          mod: nowSec,
          usn: 0,
          lrnToday: [0, 0],
          revToday: [0, 0],
          newToday: [0, 0],
          timeToday: [0, 0],
          collapsed: false,
          desc: 'Exported from EHA Medical Platform',
          dyn: 0,
          extendNew: 10,
          extendRev: 50,
          conf: 1,
        },
      });

      const dconfJson = JSON.stringify({
        '1': {
          id: 1,
          name: 'Default',
          replayq: true,
          lapse: {leechFails: 8, delays: [10], minInt: 1, leechAction: 0, mult: 0},
          rev: {perDay: 200, ivlFct: 1, maxIvl: 36500, minSpace: 1, ease4: 1.3, bury: true, fuzz: 0.05},
          timer: 0,
          maxTaken: 60,
          usn: 0,
          new: {perDay: 20, delays: [1, 10], separate: true, ints: [1, 4, 7], initialFactor: 2500, bury: true, order: 1},
          mod: 0,
          autoplay: true,
        },
      });

      ankiDb
        .prepare(
          `INSERT INTO col (id, crt, mod, scm, ver, dty, usn, ls, conf, models, decks, dconf, tags)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(1, dayEpochSec, nowMs, nowMs, 11, 0, 0, 0, confJson, modelsJson, decksJson, dconfJson, '{}');

      const insertNote = ankiDb.prepare(
        `INSERT INTO notes (id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const insertCard = ankiDb.prepare(
        `INSERT INTO cards (id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      const baseId = nowMs + 10;
      cards.forEach((c, idx) => {
        const noteId = baseId + idx * 2;
        const cardId = baseId + idx * 2 + 1;
        const guid = crypto.randomBytes(8).toString('base64url').slice(0, 10);

        const frontHtml =
          escapeHtml(c.front) +
          (c.hint ? `<div class="eha-hint">${escapeHtml(c.hint)}</div>` : '');
        const backHtml =
          escapeHtml(c.back) +
          (c.pearl ? `<div class="eha-pearl">★ ${escapeHtml(c.pearl)}</div>` : '');
        const flds = `${frontHtml}\x1f${backHtml}`;

        const sfld = c.front.replace(/\s+/g, ' ').trim();
        const shaHex = crypto.createHash('sha1').update(sfld, 'utf8').digest('hex').slice(0, 8);
        const csum = Number.parseInt(shaHex, 16);
        const tagToken = c.category
          .trim()
          .replace(/\s+/g, '_')
          .replace(/[^\p{L}\p{N}_-]+/gu, '');
        const tagsStr = tagToken ? ` ${tagToken} ` : '';

        insertNote.run(noteId, guid, modelId, nowSec, 0, tagsStr, flds, sfld, csum, 0, '');
        insertCard.run(cardId, noteId, deckId, 0, nowSec, 0, 0, 0, idx + 1, 0, 0, 0, 0, 0, 0, 0, 0, '');
      });

      ankiDb.close();

      const sqliteBytes = await fs.readFile(dbPath);
      const {default: JSZip} = await import('jszip');
      const zip = new JSZip();
      zip.file('collection.anki2', sqliteBytes);
      zip.file('media', '{}');
      const apkgBuf = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: {level: 6},
      });

      const safeFilename =
        deckTitle
          .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
          .replace(/\s+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 60) || 'EHA-Anki-Deck';

      res.setHeader('Content-Type', 'application/apkg');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="eha-anki.apkg"; filename*=UTF-8''${encodeURIComponent(`${safeFilename}.apkg`)}`
      );
      res.send(apkgBuf);
    } catch (error) {
      console.error('Anki .apkg export error:', error);
      res.status(500).json({error: 'تعذر إنشاء ملف Anki (.apkg)، حاول مرة أخرى.'});
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  app.post('/api/curriculum/tutor', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        discipline?: unknown;
        topic?: unknown;
        question?: unknown;
        languageMode?: unknown;
        includeDiagram?: unknown;
      };

      const discipline = String(body.discipline || 'medicine');
      const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
      const question = typeof body.question === 'string' ? body.question.trim() : '';
      const languageMode: 'en' | 'ar' | 'mixed' =
        body.languageMode === 'en' || body.languageMode === 'ar'
          ? body.languageMode
          : 'mixed';
      const includeDiagram = body.includeDiagram !== false;

      if (!topic && !question) {
        res.status(400).json({error: 'اختر موضوعاً أو اكتب سؤالك أولاً.'});
        return;
      }

      const disciplineContexts: Record<string, string> = {
        pharmacology:
          'Pharmacology professor (Katzung & Goodman & Gilman latest ed.) explaining Pharmacokinetics, Pharmacodynamics, Mechanism of Action, Indications, Side Effects, Contraindications, Drug Interactions, Exact Doses/Routes/Durations, and Antidotes simply with clinical pearls.',
        english:
          'Expert bilingual English language teacher for Arabic speakers explaining grammar, tenses, medical English terminology, pronunciation, sentence building, and common mistakes step by step.',
        obgyn:
          'Senior Obstetrics & Gynecology professor teaching strictly from Obstetrics & Gynaecology by Ten Teachers (Latest 21st Edition) and Williams Obstetrics (26th Edition), plus latest RCOG/ACOG/FIGO clinical guidelines for clinical rotations, OSCE, and Long Case.',
        medicine:
          'Senior Internal Medicine professor teaching strictly from Davidson’s Principles and Practice of Medicine (Latest 24th Edition) and Macleod’s Clinical Examination (Latest 15th Edition), plus ESC/GINA/GOLD/ADA/KDIGO guidelines for clinical rotations, OSCE, Long Case, and exact drug dosing/route/duration.',
        surgery:
          'Senior General Surgery & Orthopedics professor teaching strictly from Bailey & Love’s Short Practice of Surgery (Latest 28th Edition — covering both General Surgery and Orthopedics/Trauma), ATLS, Acute Abdomen, OSCE, and Long Case.',
        pediatrics:
          'Senior Pediatrics professor teaching strictly from Nelson Textbook of Pediatrics (Latest 22nd Edition), AAP/WHO updates, EPI Vaccination Schedule, clinical rotations, and weight-based drug dosing/route/duration.',
        ecg:
          'Expert Cardiologist & Electrophysiologist teaching systematic 12-lead ECG interpretation, rate, axis, intervals, arrhythmias, AV blocks, bundle branch blocks, ACS/STEMI territories, and electrolyte patterns.',
      };

      const tutorSchema = {
        type: Type.OBJECT,
        properties: {
          title: {type: Type.STRING},
          subtitle: {type: Type.STRING},
          simplifiedExplanation: {type: Type.STRING},
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: {type: Type.STRING},
                points: {type: Type.ARRAY, items: {type: Type.STRING}},
                highlight: {type: Type.STRING},
              },
              required: ['heading', 'points', 'highlight'],
            },
          },
          comparisonTable: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              headers: {type: Type.ARRAY, items: {type: Type.STRING}},
              rows: {
                type: Type.ARRAY,
                items: {type: Type.ARRAY, items: {type: Type.STRING}},
              },
            },
            required: ['title', 'headers', 'rows'],
          },
          examPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
          mnemonics: {type: Type.ARRAY, items: {type: Type.STRING}},
          quickQuiz: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: {type: Type.STRING},
                options: {type: Type.ARRAY, items: {type: Type.STRING}},
                correctIndex: {type: Type.INTEGER},
                explanation: {type: Type.STRING},
              },
              required: ['question', 'options', 'correctIndex', 'explanation'],
            },
          },
          svgDiagram: {type: Type.STRING},
          diagramCaption: {type: Type.STRING},
        },
        required: [
          'title',
          'subtitle',
          'simplifiedExplanation',
          'sections',
          'comparisonTable',
          'examPearls',
          'mnemonics',
          'quickQuiz',
          'svgDiagram',
          'diagramCaption',
        ],
      };

      const langNote =
        languageMode === 'en'
          ? 'Write in clear, structured academic English.'
          : languageMode === 'ar'
          ? 'اكتب الشرح بالعربية الواضحة المبسطة السلسة مع توضيح المصطلحات العلمية.'
          : 'اشرح بالعربية المبسطة والواضحة جداً مع إبقاء المصطلحات الطبية/العلمية بالإنجليزية كما تدرس في المناهج الطبية والامتحانات السريرية.';

      const diagramNote = includeDiagram
        ? 'Also generate a clean, high-contrast explanatory vector diagram in svgDiagram: valid standalone <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 460" width="920" height="460"> illustrating the mechanism, anatomical/clinical pathway, timeline, or ECG waveform on a warm ivory background (#FFFDF6) with crisp labeled boxes, arrows, or ECG grid waves. Never include <script> tags.'
        : 'Leave svgDiagram as an empty string "".';

      const prompt = [
        `Role & Curriculum: ${disciplineContexts[discipline] || disciplineContexts.medicine}`,
        `Topic: ${topic || question}`,
        question ? `Specific Student Request / Question: ${question}` : '',
        langNote,
        'Include: 1) Clear simplified overview, 2) Detailed well-organized sections (Etiology/Mechanism, Clinical/Practical details, Investigations/Approach, Management/Rules), 3) Comparison/Differential table, 4) High-yield Exam Pearls, 5) Easy Memory Mnemonics, 6) 3 Exam MCQs with explanations.',
        diagramNote,
      ]
        .filter(Boolean)
        .join('\n\n');

      const ai = createAiClient();
      const response = await generateTextWithFallback(ai, {
        contents: prompt,
        systemInstruction:
          'You are an exceptional Medical & Language Educator and bilingual visual tutor. Make complex topics crystal clear, systematic, and exam-ready.',
        responseMimeType: 'application/json',
        responseSchema: tutorSchema,
        maxOutputTokens: 8192,
      });

      const jsonText = (response.text ?? '').trim();
      if (!jsonText) {
        res.status(502).json({error: 'تعذر إعداد الشرح، حاول مرة أخرى.'});
        return;
      }

      const parsed = safeParseModelJson<Record<string, unknown>>(jsonText);
      let svgDiagram = typeof parsed.svgDiagram === 'string' ? parsed.svgDiagram.trim() : '';
      if (svgDiagram) {
        const s = svgDiagram.indexOf('<svg');
        const e = svgDiagram.lastIndexOf('</svg>');
        if (s !== -1 && e !== -1) {
          svgDiagram = svgDiagram
            .slice(s, e + 6)
            .replace(/<script[\s\S]*?<\/script>/gi, '');
        } else {
          svgDiagram = '';
        }
      }
      parsed.svgDiagram = svgDiagram;
      parsed.direction = languageMode === 'en' ? 'ltr' : 'rtl';
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(
          user.id,
          `curriculum:${discipline}`,
          `المناهج (${discipline})`,
          topic || question.slice(0, 50)
        );
      }
      res.json({lesson: parsed});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  // --- Comprehensive Searchable OSCE Taking History Generator ---
  app.post('/api/osce/history-taking', requireAuth, async (req, res) => {
    try {
      const body = (req.body || {}) as {query?: unknown; isEn?: unknown};
      const query = typeof body.query === 'string' ? body.query.trim() : '';
      if (!query) {
        res.status(400).json({error: 'يرجى كتابة اسم المرض أو الشكوى السريرية للبحث.'});
        return;
      }

      const historySchema = {
        type: Type.OBJECT,
        properties: {
          diseaseTitleEn: {type: Type.STRING},
          diseaseTitleAr: {type: Type.STRING},
          disciplineLabelEn: {type: Type.STRING},
          disciplineLabelAr: {type: Type.STRING},
          textbookSourceEn: {type: Type.STRING},
          textbookSourceAr: {type: Type.STRING},
          overviewEn: {type: Type.STRING},
          overviewAr: {type: Type.STRING},
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                headingEn: {type: Type.STRING},
                headingAr: {type: Type.STRING},
                rows: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      whatEn: {type: Type.STRING},
                      whatAr: {type: Type.STRING},
                      whyEn: {type: Type.STRING},
                      whyAr: {type: Type.STRING},
                      howEn: {type: Type.STRING},
                      howAr: {type: Type.STRING},
                    },
                    required: ['whatEn', 'whatAr', 'whyEn', 'whyAr', 'howEn', 'howAr'],
                  },
                },
              },
              required: ['headingEn', 'headingAr', 'rows'],
            },
          },
          checklistEn: {type: Type.ARRAY, items: {type: Type.STRING}},
          checklistAr: {type: Type.ARRAY, items: {type: Type.STRING}},
          redFlagsEn: {type: Type.ARRAY, items: {type: Type.STRING}},
          redFlagsAr: {type: Type.ARRAY, items: {type: Type.STRING}},
          examFocusEn: {type: Type.ARRAY, items: {type: Type.STRING}},
          examFocusAr: {type: Type.ARRAY, items: {type: Type.STRING}},
        },
        required: [
          'diseaseTitleEn',
          'diseaseTitleAr',
          'disciplineLabelEn',
          'disciplineLabelAr',
          'textbookSourceEn',
          'textbookSourceAr',
          'overviewEn',
          'overviewAr',
          'sections',
          'checklistEn',
          'checklistAr',
          'redFlagsEn',
          'redFlagsAr',
          'examFocusEn',
          'examFocusAr',
        ],
      };

      const ai = createAiClient();
      const prompt = [
        `Build a high-yield, concise OSCE History Taking Station for: "${query}".`,
        'Ground strictly in: Macleod’s Clinical Examination (15th ed), Davidson’s (24th ed), Bailey & Love’s (28th ed), Ten Teachers (21st ed) & Williams Obstetrics (26th ed), and Nelson Pediatrics (22nd ed).',
        'Keep values crisp (1-2 short sentences each) so generation is fast and exam-focused:',
        '1) 3-4 clinical sections (Presenting History SOCRATES, Differential/Etiology, Past/Risk/Drug History, Systems/Complications) with 3-4 focused rows per section.',
        '2) Every row: WHAT to ask (En & Ar), WHY we ask / clinical clue (En & Ar), and HOW to ask naturally (clear English quote + empathetic Iraqi/Arabic patient phrasing).',
        '3) 6-8 crisp OSCE Checklist steps (`checklistEn` & `checklistAr`), 4-5 urgent Red Flags, and 4-5 Focused Exam steps.',
      ].join('\n');

      const response = await generateTextWithFallback(ai, {
        contents: prompt,
        systemInstruction:
          'You are a Senior Clinical OSCE Examiner teaching medical students how to take a concise, textbook-grade History across all clinical specialties.',
        responseMimeType: 'application/json',
        responseSchema: historySchema,
        maxOutputTokens: 4096,
      });

      const jsonText = (response.text ?? '').trim();
      if (!jsonText) {
        res.status(502).json({error: 'تعذر تجهيز نموذج الهستري لهذا المرض، حاول مجدداً.'});
        return;
      }

      const parsed = safeParseModelJson<Record<string, unknown>>(jsonText);
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(user.id, 'site_search', 'بحث هستري OSCE', query.slice(0, 80));
      }
      res.json({guide: parsed});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/curriculum/diagram', requireAuth, async (req, res) => {
    try {
      const body = req.body as {
        concept?: unknown;
        discipline?: unknown;
      };
      const concept = typeof body.concept === 'string' ? body.concept.trim() : '';
      const discipline = String(body.discipline || 'medicine');
      if (!concept) {
        res.status(400).json({error: 'اكتب المفهوم المراد رسمه.'});
        return;
      }

      const diagramSchema = {
        type: Type.OBJECT,
        properties: {
          svgMarkup: {type: Type.STRING},
          caption: {type: Type.STRING},
        },
        required: ['svgMarkup', 'caption'],
      };

      const ai = createAiClient();
      const response = await generateTextWithFallback(ai, {
        contents: `Create a super clear, well-labeled educational explanatory <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 480" width="920" height="480"> diagram for (${discipline}) illustrating: ${concept}. Use a warm cream/ivory canvas (#FFFDF6), clean gold/olive/navy/crimson medical accents, crisp typography (Cairo, IBM Plex Mono, sans-serif), arrows, labeled structures or ECG grid waves, and zero external images or <script> tags.`,
        systemInstruction:
          'You are an expert medical & educational vector illustrator creating crystal-clear textbook diagrams.',
        responseMimeType: 'application/json',
        responseSchema: diagramSchema,
      });

      const jsonText = (response.text ?? '').trim();
      const parsed = safeParseModelJson<{svgMarkup?: string; caption?: string}>(jsonText);
      let svgMarkup = (parsed.svgMarkup ?? '').trim();
      const s = svgMarkup.indexOf('<svg');
      const e = svgMarkup.lastIndexOf('</svg>');
      if (s === -1 || e === -1) {
        res.status(502).json({error: 'تعذر توليد الرسم التوضيحي، حاول مجدداً.'});
        return;
      }
      svgMarkup = svgMarkup
        .slice(s, e + 6)
        .replace(/<script[\s\S]*?<\/script>/gi, '');

      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(user.id, `diagram:${discipline}`, 'توليد رسم توضيحي', concept.slice(0, 50));
      }
      res.json({svgMarkup, caption: (parsed.caption ?? '').trim()});
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  // --- Educational Cartoon Movies Generator & Animated MP4 Renderer ---
  const runCartoonGenerate = async (
    body: {
      topic?: unknown;
      style?: unknown;
      ageGroup?: unknown;
      language?: unknown;
      dialect?: unknown;
      sceneCount?: unknown;
      images?: unknown;
    },
    user?: PublicUser
  ) => {
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const rawImages = Array.isArray(body.images)
      ? (body.images as Array<{base64?: unknown; mimeType?: unknown}>).filter(
          (img) => typeof img?.base64 === 'string' && img.base64.trim().length > 0
        )
      : [];

    if (!topic && rawImages.length === 0) {
      const err = new Error('يرجى كتابة قصة أو موضوع الكارتون التعليمي أو رفع ملف.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const styleMap: Record<string, string> = {
      kids_2d:
        'Playful colorful 2D storybook cartoon animation with rounded friendly characters, big expressive eyes, bright classroom/park/science-lab scenery, bold outlines, and comic speech bubbles',
      anime_edu:
        'Vibrant educational anime series style with stylized expressive characters, dynamic cel-shaded colors, glowing chalkboards/holograms, and crisp action poses',
      medical_toon:
        'Charming medical cartoon animation featuring friendly anthropomorphic organs/cells (e.g. Dr. Heart, Captain Red Cell, Detective Neuron) explaining human biology simply',
      science_adventure:
        'Exciting science expedition cartoon with young explorers, microscopes, planets/atoms, warm lighting, and visual discovery scenes',
    };
    const styleKey = typeof body.style === 'string' && styleMap[body.style] ? body.style : 'kids_2d';
    const styleDesc = styleMap[styleKey];

    const ageGroup =
      body.ageGroup === 'kids'
        ? 'children (6–12 years old): fun, simple, imaginative'
        : body.ageGroup === 'teens'
        ? 'students & teens: engaging, clear, humorous'
        : 'university & medical learners: clear visual storytelling with memorable characters';

    const sceneCount = Math.min(6, Math.max(3, Number(body.sceneCount) || 5));
    const language = typeof body.language === 'string' ? body.language : 'ar';
    const dialect =
      body.dialect === 'iraqi' ? 'iraqi' : body.dialect === 'msa' ? 'msa' : 'egyptian';

    const narrationLang =
      language === 'en'
        ? 'natural, lively spoken English dialogue suitable for cartoon voice acting'
        : language === 'fr'
        ? 'natural, lively spoken French dialogue'
        : language === 'es'
        ? 'natural, lively spoken Spanish dialogue'
        : language === 'tr'
        ? 'natural, lively spoken Turkish dialogue'
        : language === 'de'
        ? 'natural, lively spoken German dialogue'
        : dialect === 'iraqi'
        ? 'لهجة عراقية بغدادية محببة وممتعة وواضحة جداً مناسبة لحوار الكارتون التعليمي'
        : dialect === 'msa'
        ? 'العربية الفصحى السلسة والمشوقة بأسلوب حوار أفلام الكارتون التعليمية'
        : 'العامية المصرية الخفيفة والممتعة بأسلوب الكارتون التعليمي';

    const cartoonSchema = {
      type: Type.OBJECT,
      properties: {
        movieTitle: {type: Type.STRING},
        tagline: {type: Type.STRING},
        characters: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: {type: Type.STRING},
              role: {type: Type.STRING},
              gender: {type: Type.STRING},
            },
            required: ['name', 'role', 'gender'],
          },
        },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              sceneNumber: {type: Type.INTEGER},
              title: {type: Type.STRING},
              speakerName: {type: Type.STRING},
              speakerGender: {type: Type.STRING},
              dialogue: {type: Type.STRING},
              subtitleText: {type: Type.STRING},
              cameraMotion: {type: Type.STRING},
              svgScene: {type: Type.STRING},
            },
            required: [
              'sceneNumber',
              'title',
              'speakerName',
              'speakerGender',
              'dialogue',
              'subtitleText',
              'cameraMotion',
              'svgScene',
            ],
          },
        },
      },
      required: ['movieTitle', 'tagline', 'characters', 'scenes'],
    };

    const prompt = [
      `Create an engaging ${sceneCount}-scene Educational Cartoon Movie script and rich illustrated vector cartoon frames.`,
      `Cartoon Art Style: ${styleDesc}`,
      `Target Audience: ${ageGroup}`,
      `Dialogue / Narration Language: ${narrationLang}`,
      `Topic / Source Material:\n${topic.slice(0, 24000)}`,
      'CRITICAL Visual & Script Rules:',
      '1. Invent 2–3 recurring memorable cartoon characters with consistent outfits and colors across all scenes.',
      '2. `speakerGender` MUST be strictly "male" or "female".',
      '3. `cameraMotion` MUST be one of: "zoom_in", "pan_right", "pan_left", "zoom_out".',
      '4. `dialogue` should be expressive, short (25–55 words per scene), easy to speak naturally in TTS.',
      '5. `svgScene` MUST be a studio-grade, rich 2D cartoon vector scene inside <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">: use rich <defs> multi-stop gradients, soft drop shadows, full multi-plane environment scenery (classroom/clinic/lab/nature), expressive detailed cartoon characters with clear proportions, facial expressions, and anatomical/scientific props — DO NOT put overlapping speech bubble text inside the bottom caption zone (bottom 110px stays open for cinema subtitles), and NEVER include <script> or external URLs.',
    ].join('\n\n');

    const ai = createAiClient();
    const contentsPayload =
      rawImages.length > 0
        ? {
            parts: [
              ...rawImages.slice(0, 3).map((img) => ({
                inlineData: {
                  mimeType:
                    typeof img.mimeType === 'string' && img.mimeType
                      ? img.mimeType
                      : 'image/png',
                  data: String(img.base64).replace(/^data:[^;]+;base64,/, ''),
                },
              })),
              {text: prompt},
            ],
          }
        : prompt;

    const response = await generateTextWithFallback(ai, {
      contents: contentsPayload,
      systemInstruction:
        'You are a Pixar/2D educational animation director and master vector illustrator. Create vivid, character-consistent, layered 2D cartoon scenes with captivating storytelling.',
      responseMimeType: 'application/json',
      responseSchema: cartoonSchema,
      maxOutputTokens: 8192,
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر توليد مشاهد الكارتون، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<{
      movieTitle?: string;
      tagline?: string;
      characters?: Array<{name?: string; role?: string; gender?: string}>;
      scenes?: Array<{
        sceneNumber?: number;
        title?: string;
        speakerName?: string;
        speakerGender?: string;
        dialogue?: string;
        subtitleText?: string;
        cameraMotion?: string;
        svgScene?: string;
      }>;
    }>(jsonText);

    const scenes = (Array.isArray(parsed.scenes) ? parsed.scenes : []).map((sc, idx) => {
      let svg = typeof sc.svgScene === 'string' ? sc.svgScene.trim() : '';
      const sIdx = svg.indexOf('<svg');
      const eIdx = svg.lastIndexOf('</svg>');
      if (sIdx !== -1 && eIdx !== -1) {
        svg = svg
          .slice(sIdx, eIdx + 6)
          .replace(/<script[\s\S]*?<\/script>/gi, '')
          .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
          .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
          .replace(/javascript:/gi, '');
      } else {
        svg = '';
      }
      return {
        sceneNumber: sc.sceneNumber || idx + 1,
        title: (sc.title || `المشهد ${idx + 1}`).trim(),
        speakerName: (sc.speakerName || 'الراوي').trim(),
        speakerGender: sc.speakerGender === 'female' ? 'female' : 'male',
        dialogue: (sc.dialogue || '').trim(),
        subtitleText: (sc.subtitleText || sc.title || '').trim(),
        cameraMotion: ['zoom_in', 'pan_right', 'pan_left', 'zoom_out'].includes(
          String(sc.cameraMotion)
        )
          ? String(sc.cameraMotion)
          : 'zoom_in',
        svgScene: svg,
      };
    });

    if (user) {
      logUserActivity(
        user.id,
        'cartoon',
        'أفلام الكارتون التعليمية',
        parsed.movieTitle || topic.slice(0, 50)
      );
    }

    return {
      cartoon: {
        movieTitle: (parsed.movieTitle || 'فيلم كارتون تعليمي — EHA').trim(),
        tagline: (parsed.tagline || '').trim(),
        direction: ['en', 'fr', 'es', 'tr', 'de'].includes(language) ? 'ltr' : 'rtl',
        characters: Array.isArray(parsed.characters) ? parsed.characters : [],
        scenes,
      },
    };
  };

  app.post('/api/cartoon/generate', requireAuth, async (req, res) => {
    try {
      const result = await runCartoonGenerate(
        req.body as {
          topic?: unknown;
          style?: unknown;
          ageGroup?: unknown;
          language?: unknown;
          dialect?: unknown;
          sceneCount?: unknown;
          images?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  const runPptGenerate = async (
    body: {
      text?: unknown;
      template?: unknown;
      includeThankYou?: unknown;
      language?: unknown;
      slideCount?: unknown;
    },
    user?: PublicUser
  ) => {
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text) {
      const err = new Error('يرجى إدخال النص أو المحتوى المراد عمل عرض تقديمي له.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const language: 'ar' | 'en' = body.language === 'en' ? 'en' : 'ar';
    const rawCount = Number(body.slideCount);
    const slideCount = Number.isFinite(rawCount)
      ? Math.max(1, Math.min(PPT_MAX_SLIDES, Math.round(rawCount)))
      : 8;
    // Long decks are generated in batches so a single answer never gets cut off.
    const firstCount = Math.min(slideCount, PPT_BATCH_SIZE);

    const summarySchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        subtitle: {type: Type.STRING},
        overview: {type: Type.STRING},
        sections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              heading: {type: Type.STRING},
              points: {type: Type.ARRAY, items: {type: Type.STRING}},
              highlight: {type: Type.STRING},
            },
            required: ['heading', 'points', 'highlight'],
          },
        },
        comparisonTable: {
          type: Type.OBJECT,
          properties: {
            title: {type: Type.STRING},
            headers: {type: Type.ARRAY, items: {type: Type.STRING}},
            rows: {
              type: Type.ARRAY,
              items: {type: Type.ARRAY, items: {type: Type.STRING}},
            },
          },
          required: ['title', 'headers', 'rows'],
        },
        clinicalPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
        slides: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              layout: {type: Type.STRING},
              bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
              takeaway: {type: Type.STRING},
              narration: {type: Type.STRING},
              leftTitle: {type: Type.STRING},
              leftPoints: {type: Type.ARRAY, items: {type: Type.STRING}},
              rightTitle: {type: Type.STRING},
              rightPoints: {type: Type.ARRAY, items: {type: Type.STRING}},
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {title: {type: Type.STRING}, text: {type: Type.STRING}},
                  required: ['title', 'text'],
                },
              },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {title: {type: Type.STRING}, text: {type: Type.STRING}},
                  required: ['title', 'text'],
                },
              },
              stats: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {value: {type: Type.STRING}, label: {type: Type.STRING}},
                  required: ['value', 'label'],
                },
              },
              tableHeaders: {type: Type.ARRAY, items: {type: Type.STRING}},
              tableRows: {
                type: Type.ARRAY,
                items: {type: Type.ARRAY, items: {type: Type.STRING}},
              },
              quote: {type: Type.STRING},
            },
            required: ['title', 'layout', 'bullets', 'takeaway', 'narration'],
          },
        },
        disclaimer: {type: Type.STRING},
      },
      required: ['title', 'subtitle', 'overview', 'sections', 'comparisonTable', 'clinicalPearls', 'slides', 'disclaimer'],
    };

    const ai = createAiClient();
    const prompt =
      language === 'en'
        ? [
            `Analyze the following reference content and design a polished Canva-style academic PowerPoint deck with EXACTLY ${firstCount} content slides inside the "slides" array:`,
            'IMPORTANT LANGUAGE RULE: Write 100% of titles, subtitles, bullets, takeaways, narration, and headings in clear, concise, professional ENGLISH.',
            `1) Generate EXACTLY ${firstCount} slides in "slides" (do NOT add a Thank You slide because the app appends it cleanly).`,
            '2) Slide 1 must use layout "title": a compelling main title, 3 concise agenda/key-focus bullets, and a punchy takeaway.',
            '3) Every slide ALWAYS fills "bullets" (3-5 crisp bullets, max 14 words each) plus a 1-sentence "takeaway" and a 2-3 sentence spoken "narration". "bullets" is the plain-text version of the slide.',
            ...PPT_LAYOUT_RULES_EN,
            '4) If comparisons or data exist, also structure a clean comparisonTable.',
            ...(slideCount > firstCount ? [`This deck has ${slideCount} slides in total and will be written in several parts. Write ONLY the first ${firstCount} now, covering the beginning of the reference content at an unhurried pace so the remaining slides can continue from where you stop.`] : []),
            '5) Use only facts present in the reference content. Never invent numbers, doses or statistics. Keep medical terms accurate.',
            `\n\nReference Content:\n${text.slice(0, slideCount > firstCount ? 90000 : 32000)}`,
          ].join('\n')
        : [
            `قم بتحليل النص التالي وتصميم عرض تقديمي احترافي بمستوى تصاميم Canva مكون من ${firstCount} شريحة محتوى بالضبط داخل مصفوفة "slides":`,
            'قاعدة اللغة: اكتب جميع العناوين والنقاط والخلاصات وملاحظات الإلقاء باللغة العربية الفصحى الواضحة والمركزة (مع الإبقاء على المصطلحات الطبية/العلمية بالإنجليزية بين قوسين فقط عند الضرورة).',
            `1) أنشئ ${firstCount} شريحة محتوى بالضبط داخل "slides" (ولا تضف شريحة Thank You لأن المنصة تضيفها تلقائياً).`,
            '2) الشريحة الأولى layout="title": عنوان جذاب و٣ نقاط محورية قصيرة وخلاصة.',
            '3) كل شريحة تملأ دائماً "bullets" (٣ إلى ٥ نقاط قصيرة، بحد أقصى ١٤ كلمة للنقطة) و"takeaway" بجملة واحدة و"narration" بجملتين أو ثلاث للإلقاء. "bullets" هي النسخة النصية البسيطة للشريحة.',
            ...PPT_LAYOUT_RULES_AR,
            '4) إذا وجدت مقارنات أو جداول بيانات، ضمّنها أيضاً في comparisonTable.',
            ...(slideCount > firstCount ? [`هذا العرض مكوّن من ${slideCount} شريحة في المجموع وسيُكتب على عدة أجزاء. اكتب الآن أول ${firstCount} شرائح فقط تغطي بداية المحتوى المرجعي بتمهّل حتى تكمل الأجزاء التالية من حيث تتوقف.`] : []),
            '5) استخدم فقط المعلومات الموجودة في المحتوى المرجعي. لا تخترع أرقاماً أو جرعات أو إحصائيات، وحافظ على دقة المصطلحات الطبية.',
            `\n\nالمحتوى المرجعي:\n${text.slice(0, slideCount > firstCount ? 90000 : 32000)}`,
          ].join('\n');

    const response = await generateTextWithFallback(ai, {
      contents: prompt,
      systemInstruction:
        language === 'en'
          ? 'You are a world-class presentation designer and academic educator. Output structured, ultra-clean English slides tailored for modern executive/Canva-grade slide layouts.'
          : 'أنت مصمم عروض تقديمية عالمي وخبير أكاديمي محترف. صمم شرائح عرض عربية مركزة وأنيقة ومتوازنة بصرياً بمستوى قوالب Canva الاحترافية.',
      responseMimeType: 'application/json',
      responseSchema: summarySchema,
      maxOutputTokens: 12288,
      retryOptions: {backgroundWaitOn429: true},
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر توليد تفاصيل الشرائح، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<MedicalSummaryData>(jsonText);
    parsed.direction = language === 'en' ? 'ltr' : 'rtl';
    if (Array.isArray(parsed.slides) && parsed.slides.length > firstCount) {
      parsed.slides = parsed.slides.slice(0, firstCount);
    }
    parsed.slides = (Array.isArray(parsed.slides) ? parsed.slides : []).map((slide, i) =>
      normalizePptSlide(slide as unknown as Record<string, unknown>, i)
    ) as unknown as typeof parsed.slides;
    // Continuation batches for decks longer than one batch.
    if (slideCount > firstCount) {
      const slidesOnlySchema = {
        type: Type.OBJECT,
        properties: {slides: summarySchema.properties.slides},
        required: ['slides'],
      };
      let guard = 0;
      while ((parsed.slides?.length || 0) < slideCount && guard++ < 8) {
        const have = parsed.slides.length;
        const need = Math.min(PPT_BATCH_SIZE, slideCount - have);
        const doneTitles = (parsed.slides as unknown as Array<{title?: string}>)
          .map((sl, k) => `${k + 1}. ${String(sl.title || '').slice(0, 80)}`)
          .join('\n');
        const contPrompt =
          language === 'en'
            ? [
                `Continue the same ${slideCount}-slide deck. Slides 1-${have} already exist:`,
                doneTitles,
                `Now write EXACTLY ${need} NEW slides (slides ${have + 1}-${have + need} of ${slideCount}) in "slides". Continue the material from where the previous slides stopped; never repeat a covered topic${have + need >= slideCount ? '; this is the final part, so close with a summary/key-takeaways slide' : ''}. Do NOT use layout "title" and do NOT add a Thank You slide.`,
                'Every slide fills "bullets" (3-5 bullets, max 14 words), a 1-sentence "takeaway" and a 2-3 sentence "narration". Write 100% in English.',
                ...PPT_LAYOUT_RULES_EN,
                'Use only facts present in the reference content. Never invent numbers, doses or statistics.',
                `\n\nReference Content:\n${text.slice(0, 90000)}`,
              ].join('\n')
            : [
                `أكمل نفس العرض المكوّن من ${slideCount} شريحة. الشرائح 1-${have} موجودة مسبقاً:`,
                doneTitles,
                `اكتب الآن ${need} شريحة جديدة بالضبط (الشرائح ${have + 1}-${have + need} من ${slideCount}) داخل "slides". تابع المحتوى من حيث توقفت الشرائح السابقة ولا تكرر موضوعاً سبق${have + need >= slideCount ? '، وهذا هو الجزء الأخير فاختمه بشريحة ملخص/أهم الخلاصات' : ''}. لا تستخدم layout="title" ولا تضف شريحة Thank You.`,
                'كل شريحة تملأ "bullets" (٣ إلى ٥ نقاط بحد أقصى ١٤ كلمة) و"takeaway" بجملة و"narration" بجملتين أو ثلاث. اكتب كل شيء بالعربية الفصحى مع إبقاء المصطلحات الطبية بالإنجليزية.',
                ...PPT_LAYOUT_RULES_AR,
                'استخدم فقط المعلومات الموجودة في المحتوى المرجعي ولا تخترع أرقاماً أو جرعات.',
                `\n\nالمحتوى المرجعي:\n${text.slice(0, 90000)}`,
              ].join('\n');
        const contResp = await generateTextWithFallback(ai, {
          contents: contPrompt,
          systemInstruction:
            language === 'en'
              ? 'You are a world-class presentation designer and academic educator continuing a deck.'
              : 'أنت مصمم عروض تقديمية عالمي وخبير أكاديمي تكمل عرضاً تقديمياً.',
          responseMimeType: 'application/json',
          responseSchema: slidesOnlySchema,
          maxOutputTokens: 12288,
          retryOptions: {backgroundWaitOn429: true},
        });
        const more = safeParseModelJson<{slides?: unknown[]}>((contResp.text ?? '').trim());
        const extra = (Array.isArray(more.slides) ? more.slides : [])
          .slice(0, need)
          .map((sl, k) => normalizePptSlide(sl as Record<string, unknown>, have + k));
        if (extra.length === 0) break;
        (parsed.slides as unknown as unknown[]).push(...extra);
      }
    }
    if (user) {
      logUserActivity(user.id, 'ppt_studio', 'مولد العروض التقديمية PPT', parsed.title || 'عرض تقديمي');
    }

    return {summary: parsed};
  };

  app.post('/api/ppt/generate', requireAuth, async (req, res) => {
    try {
      const result = await runPptGenerate(
        req.body as {
          text?: unknown;
          template?: unknown;
          includeThankYou?: unknown;
          language?: unknown;
          slideCount?: unknown;
        },
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/cartoon/render-mp4', requireAuth, async (req, res) => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cartoon-movie-'));
    try {
      const body = req.body as {
        title?: unknown;
        scenes?: Array<{
          imageBase64?: string;
          audioBase64?: string;
          cameraMotion?: string;
        }>;
      };
      const scenes = Array.isArray(body.scenes) ? body.scenes : [];
      if (scenes.length === 0 || scenes.length > 10) {
        res.status(400).json({error: 'عدد مشاهد الكارتون يجب أن يكون بين ١ و ١٠ مشاهد.'});
        return;
      }

      const segmentPaths: string[] = [];

      for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        if (!sc?.imageBase64 || !sc?.audioBase64) {
          res.status(400).json({error: `بيانات المشهد رقم ${i + 1} غير مكتملة.`});
          return;
        }

        const cleanImgB64 = sc.imageBase64.replace(/^data:image\/\w+;base64,/, '');
        const imgBuffer = Buffer.from(cleanImgB64, 'base64');
        const wavBuffer = Buffer.from(sc.audioBase64, 'base64');

        let durationSec = 4;
        if (wavBuffer.length > 44) {
          const byteRate = wavBuffer.readUInt32LE(28);
          const dataBytes = wavBuffer.length - 44;
          const computed = byteRate > 0 ? dataBytes / byteRate : dataBytes / 48000;
          durationSec = Math.min(35, Math.max(2, computed + 0.35));
        }
        const totalFrames = Math.max(48, Math.round(durationSec * 24));

        const imgPath = path.join(tmpDir, `scene_${i}.png`);
        const wavPath = path.join(tmpDir, `audio_${i}.wav`);
        const segPath = path.join(tmpDir, `seg_${i}.mp4`);

        await fs.writeFile(imgPath, imgBuffer);
        await fs.writeFile(wavPath, wavBuffer);

        const motion = sc.cameraMotion || (i % 2 === 0 ? 'zoom_in' : 'pan_right');
        let zoomExpr = `scale=2400:-1:flags=lanczos,zoompan=z='min(zoom+0.0008,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=1920x1080:fps=24`;
        if (motion === 'zoom_out') {
          zoomExpr = `scale=2400:-1:flags=lanczos,zoompan=z='if(lte(zoom,1.0),1.12,max(1.001,zoom-0.0008))':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=1920x1080:fps=24`;
        } else if (motion === 'pan_right') {
          zoomExpr = `scale=2400:-1:flags=lanczos,zoompan=z='1.08':x='min(max((iw-iw/zoom)*(on/${totalFrames}),0),iw-iw/zoom)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=1920x1080:fps=24`;
        } else if (motion === 'pan_left') {
          zoomExpr = `scale=2400:-1:flags=lanczos,zoompan=z='1.08':x='max((iw-iw/zoom)*(1-on/${totalFrames}),0)':y='ih/2-(ih/zoom/2)':d=${totalFrames}:s=1920x1080:fps=24`;
        }

        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          imgPath,
          '-i',
          wavPath,
          '-vf',
          `${zoomExpr},fade=t=in:st=0:d=0.35`,
          '-c:v',
          'libx264',
          '-preset',
          'fast',
          '-crf',
          '18',
          '-pix_fmt',
          'yuv420p',
          '-r',
          '24',
          '-c:a',
          'aac',
          '-ar',
          '24000',
          '-ac',
          '1',
          '-b:a',
          '256k',
          '-shortest',
          segPath,
        ]);

        segmentPaths.push(segPath);
      }

      const finalPath = path.join(tmpDir, 'eha_cartoon_movie.mp4');
      if (segmentPaths.length === 1) {
        await execFileAsync('ffmpeg', [
          '-y',
          '-i',
          segmentPaths[0],
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          finalPath,
        ]);
      } else {
        const concatList = segmentPaths
          .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
          .join('\n');
        const concatFilePath = path.join(tmpDir, 'concat.txt');
        await fs.writeFile(concatFilePath, concatList, 'utf8');
        await execFileAsync('ffmpeg', [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatFilePath,
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          finalPath,
        ]);
      }

      const videoBuffer = await fs.readFile(finalPath);
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(
          user.id,
          'cartoon_mp4',
          'تصدير فيلم كارتون MP4',
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 60)
            : `${scenes.length} مشاهد متحركة`
        );
      }

      const disp = sanitizeDownloadFilename(body.title, 'فيلم-كارتون', 'mp4');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Disposition', disp.header);
      res.send(videoBuffer);
    } catch (error) {
      console.error('Cartoon movie render error:', error);
      res.status(500).json({
        error: 'تعذر دمج مشاهد الكارتون والصوت في الفيلم، حاول مرة أخرى.',
      });
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  // --- Study Space API Routes (Tasks, Schedule, Pomodoro, Quran, Adhkar, Meetings) ---
  app.get('/api/study/tasks', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json({tasks: await listStudyTasks(user.id)});
  });

  app.post('/api/study/tasks', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      title?: unknown;
      subject?: unknown;
      dueDate?: unknown;
      priority?: unknown;
    };
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({error: 'يرجى كتابة عنوان المهمة الدراسية.'});
      return;
    }
    const task = await createStudyTask(user.id, {
      title,
      subject: typeof body.subject === 'string' ? body.subject : '',
      dueDate: typeof body.dueDate === 'string' ? body.dueDate : '',
      priority: typeof body.priority === 'string' ? body.priority : 'medium',
    });
    await logUserActivity(user.id, 'study_task', 'إضافة مهمة دراسية', title.slice(0, 40));
    res.status(201).json({task});
  });

  app.patch('/api/study/tasks/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {completed?: unknown};
    const ok = await toggleStudyTask(user.id, String(req.params.id || ''), Boolean(body.completed));
    if (!ok) {
      res.status(404).json({error: 'المهمة غير موجودة.'});
      return;
    }
    res.json({ok: true});
  });

  app.delete('/api/study/tasks/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteStudyTask(user.id, String(req.params.id || ''));
    res.json({ok: true});
  });

  app.get('/api/study/schedule', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json({slots: await listStudySchedule(user.id)});
  });

  app.post('/api/study/schedule', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      dayOfWeek?: unknown;
      startTime?: unknown;
      endTime?: unknown;
      title?: unknown;
      subject?: unknown;
    };
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) {
      res.status(400).json({error: 'يرجى كتابة عنوان الحصة أو المحاضرة.'});
      return;
    }
    const slot = await createStudyScheduleSlot(user.id, {
      dayOfWeek: typeof body.dayOfWeek === 'string' ? body.dayOfWeek : 'السبت',
      startTime: typeof body.startTime === 'string' ? body.startTime : '09:00',
      endTime: typeof body.endTime === 'string' ? body.endTime : '10:30',
      title,
      subject: typeof body.subject === 'string' ? body.subject : '',
    });
    res.status(201).json({slot});
  });

  app.delete('/api/study/schedule/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteStudyScheduleSlot(user.id, String(req.params.id || ''));
    res.json({ok: true});
  });

  app.get('/api/study/schedule-image', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const meta = await getStudyScheduleImage(user.id);
    if (req.query.raw === '1') {
      if (!meta) {
        res.status(404).json({error: 'لا توجد صورة جدول محفوظة.'});
        return;
      }
      const target = resolveSafeUploadPath(meta.storedFilename);
      if (!target) {
        res.status(404).json({error: 'الملف غير موجود.'});
        return;
      }
      try {
        const bytes = await fs.readFile(target);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Type', meta.mimeType || 'image/png');
        res.send(bytes);
      } catch {
        res.status(404).json({error: 'تعذر قراءة صورة الجدول.'});
      }
      return;
    }
    res.json({
      hasImage: Boolean(meta),
      originalName: meta?.originalName || null,
      mimeType: meta?.mimeType || null,
      updatedAt: meta?.updatedAt || null,
    });
  });

  app.post('/api/study/schedule-image', requireAuth, async (req, res) => {
    try {
      const user = (req as AuthedRequest).authUser!;
      const body = req.body as {
        fileName?: unknown;
        mimeType?: unknown;
        fileBase64?: unknown;
      };
      const rawB64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
      if (!rawB64) {
        res.status(400).json({error: 'يرجى اختيار صورة الجدول الأسبوعي أولاً.'});
        return;
      }
      const cleanB64 = rawB64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleanB64, 'base64');
      if (buf.length < 64 || buf.length > 200 * 1024 * 1024) {
        res.status(400).json({error: 'حجم الصورة يجب أن يكون أقل من ٢٠٠ ميجابايت.'});
        return;
      }
      const saved = await saveStudyScheduleImage({
        userId: user.id,
        originalName: typeof body.fileName === 'string' ? body.fileName : 'schedule.png',
        mimeType: typeof body.mimeType === 'string' ? body.mimeType : 'image/png',
        buffer: buf,
      });
      res.status(201).json({
        hasImage: true,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        updatedAt: saved.updatedAt,
      });
    } catch {
      res.status(500).json({error: 'تعذر حفظ صورة الجدول الدراسي.'});
    }
  });

  app.delete('/api/study/schedule-image', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteStudyScheduleImage(user.id);
    res.json({ok: true});
  });

  // --- Universal Media Extractor & Proxy Downloader (Video / Audio / Image) ---
  app.post('/api/universal-download', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as {url?: unknown; mode?: unknown};
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    const mode: 'auto' | 'video_audio' | 'image' =
      body.mode === 'image' ? 'image' : body.mode === 'video_audio' ? 'video_audio' : 'auto';

    if (!rawUrl) {
      res.status(400).json({error: 'يرجى إدخال رابط الفيديو أو الصوت أو الصورة.'});
      return;
    }

    try {
      const parsed = await validateSafeExternalUrl(rawUrl);

      // 1. YouTube extractor (verifies live stream availability BEFORE returning download URLs)
      const ytId = extractYouTubeVideoId(parsed.toString());
      if (ytId) {
        const probe = await checkYouTubeStreamAvailable(ytId);
        const ytTitle = probe.title || `YouTube-${ytId}`;
        const thumbUrl = probe.thumbnailUrl || `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`;
        let durationNote = '';
        if (typeof probe.durationSec === 'number' && probe.durationSec > 0) {
          const m = Math.floor(probe.durationSec / 60);
          const s = probe.durationSec % 60;
          durationNote = `المدة ${m}:${String(s).padStart(2, '0')}`;
        }

        if (mode === 'image') {
          const imgEntryId = registerProxyMediaEntry({
            url: thumbUrl,
            title: ytTitle.slice(0, 90),
            mimeType: 'image/jpeg',
            ext: 'jpg',
            userId: user.id,
          });
          const imgTok = signMediaToken(user.id, imgEntryId);
          logUserActivity(user.id, 'universal_download', 'تنزيل صورة يوتيوب', ytTitle.slice(0, 60));
          res.json({
            title: ytTitle,
            mediaType: 'image',
            downloadUrl: thumbUrl,
            proxyDownloadUrl: `/api/universal-download/proxy/${encodeURIComponent(imgEntryId)}?token=${encodeURIComponent(imgTok)}`,
            thumbnailUrl: thumbUrl,
            note: 'صورة غلاف الفيديو عالية الدقة جاهزة للتنزيل.',
          });
          return;
        }

        if (!probe.available) {
          res.status(422).json({
            error:
              'تعذر استخراج بث الفيديو المباشر من هذا الرابط في يوتيوب (حماية بوتات مؤقتة على هذا المقطع). جرّب رابط فيديو آخر أو استخدم أداة تلخيص الفيديو.',
          });
          return;
        }

        const videoEntryId = registerProxyMediaEntry({
          url: parsed.toString(),
          youtubeVideoId: ytId,
          youtubeKind: 'video',
          title: ytTitle.slice(0, 90),
          mimeType: 'video/mp4',
          ext: 'mp4',
          userId: user.id,
        });
        const audioEntryId = registerProxyMediaEntry({
          url: parsed.toString(),
          youtubeVideoId: ytId,
          youtubeKind: 'audio',
          title: `${ytTitle.slice(0, 80)} - Audio`,
          mimeType: 'audio/mpeg',
          ext: 'mp3',
          userId: user.id,
        });
        const vTok = signMediaToken(user.id, videoEntryId);
        const aTok = signMediaToken(user.id, audioEntryId);
        const proxyDownloadUrl = `/api/universal-download/yt-stream/${encodeURIComponent(videoEntryId)}?token=${encodeURIComponent(vTok)}`;
        const audioDownloadUrl = `/api/universal-download/yt-stream/${encodeURIComponent(audioEntryId)}?token=${encodeURIComponent(aTok)}`;

        logUserActivity(user.id, 'universal_download', 'استخراج فيديو وصوت يوتيوب', ytTitle.slice(0, 60));
        res.json({
          title: ytTitle,
          mediaType: 'video',
          downloadUrl: parsed.toString(),
          proxyDownloadUrl,
          audioDownloadUrl,
          thumbnailUrl: thumbUrl,
          note: `${durationNote ? `${durationNote} · ` : ''}الفيديو الكامل (MP4) والملف الصوتي (MP3) جاهزان للتنزيل المباشر.`,
        });
        return;

      }

      // 2. Social Platform Extractors (TikTok HD + MP3, Vimeo, Dailymotion HLS->MP4, X/Twitter, Google Drive, FB/IG + yt-dlp fallback)
      const social = await resolveSocialPlatformMedia(parsed.toString());
      if (social) {
        if (mode === 'image') {
          if (!social.imageUrl) {
            res.status(404).json({error: `لم يُعثر على صورة متاحة للتنزيل في منشور ${social.platform}.`});
            return;
          }
          await validateSafeExternalUrl(social.imageUrl);
          const imgEntryId = registerProxyMediaEntry({
            url: social.imageUrl,
            title: social.title,
            mimeType: 'image/jpeg',
            ext: 'jpg',
            userId: user.id,
          });
          const imgTok = signMediaToken(user.id, imgEntryId);
          logUserActivity(user.id, 'universal_download', `تنزيل صورة ${social.platform}`, social.title.slice(0, 60));
          res.json({
            title: social.title,
            mediaType: 'image',
            downloadUrl: social.imageUrl,
            proxyDownloadUrl: `/api/universal-download/proxy/${encodeURIComponent(imgEntryId)}?token=${encodeURIComponent(imgTok)}`,
            thumbnailUrl: social.thumbnailUrl || social.imageUrl,
            note: `صورة من ${social.platform} جاهزة للتنزيل الفوري.`,
          });
          return;
        }

        if (social.videoUrl || social.audioUrl) {
          const mainUrl = social.videoUrl || social.audioUrl!;
          await validateSafeExternalUrl(mainUrl);
          const isAudioOnly = !social.videoUrl;
          const vEntryId = registerProxyMediaEntry({
            url: mainUrl,
            ytdlpSourceUrl: parsed.toString(),
            isHls: Boolean(social.isHls && !isAudioOnly),
            title: social.title,
            mimeType: isAudioOnly ? 'audio/mpeg' : 'video/mp4',
            ext: isAudioOnly ? 'mp3' : 'mp4',
            userId: user.id,
          });
          const vTok = signMediaToken(user.id, vEntryId);
          let audioDownloadUrl: string | undefined;
          if (!isAudioOnly && social.audioUrl) {
            await validateSafeExternalUrl(social.audioUrl).catch(() => {});
            const aEntryId = registerProxyMediaEntry({
              url: social.audioUrl,
              ytdlpSourceUrl: parsed.toString(),
              title: `${social.title.slice(0, 80)} - Audio`,
              mimeType: 'audio/mpeg',
              ext: 'mp3',
              userId: user.id,
            });
            const aTok = signMediaToken(user.id, aEntryId);
            audioDownloadUrl = `/api/universal-download/proxy/${encodeURIComponent(aEntryId)}?token=${encodeURIComponent(aTok)}`;
          } else if (!isAudioOnly) {
            const aEntryId = registerProxyMediaEntry({
              url: mainUrl,
              ytdlpSourceUrl: parsed.toString(),
              youtubeKind: 'audio',
              title: `${social.title.slice(0, 80)} - Audio`,
              mimeType: 'audio/mpeg',
              ext: 'mp3',
              userId: user.id,
            });
            const aTok = signMediaToken(user.id, aEntryId);
            audioDownloadUrl = `/api/universal-download/proxy/${encodeURIComponent(aEntryId)}?token=${encodeURIComponent(aTok)}`;
          }
          logUserActivity(user.id, 'universal_download', `تنزيل فيديو ${social.platform}`, social.title.slice(0, 60));
          res.json({
            title: social.title,
            mediaType: isAudioOnly ? 'audio' : 'video',
            downloadUrl: mainUrl,
            proxyDownloadUrl: `/api/universal-download/proxy/${encodeURIComponent(vEntryId)}?token=${encodeURIComponent(vTok)}`,
            audioDownloadUrl,
            thumbnailUrl: social.thumbnailUrl,
            note: `تم استخراج ${social.platform} بجودة كاملة وجاهز للتنزيل المباشر.`,
          });
          return;
        }
      }

      const {response: upstream, finalUrl} = await safeExternalFetch(parsed.toString());
      if (!upstream.ok) {
        res.status(502).json({
          error: `تعذر الوصول إلى الرابط المطلوب (HTTP ${upstream.status}). تأكد من أن الرابط عام وصالح.`,
        });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      const contentLen = upstream.headers.get('content-length');
      const sizeStr = contentLen
        ? `${(Number(contentLen) / (1024 * 1024)).toFixed(2)} MB`
        : undefined;

      // Case 1: Direct video/image/audio URL
      if (
        contentType.startsWith('video/') ||
        contentType.startsWith('image/') ||
        contentType.startsWith('audio/') ||
        contentType === 'application/octet-stream'
      ) {
        await upstream.body?.cancel().catch(() => {});
        const isBinaryFallback = contentType === 'application/octet-stream';
        const mediaType = contentType.startsWith('image/')
          ? 'image'
          : contentType.startsWith('audio/')
          ? 'audio'
          : 'video';
        if (mode === 'image' && mediaType !== 'image' && !isBinaryFallback) {
          res.status(400).json({error: 'هذا الرابط يحتوي على فيديو أو صوت وليس صورة؛ استخدم تبويب تنزيل الفيديو والصوت.'});
          return;
        }
        if (mode === 'video_audio' && mediaType === 'image') {
          res.status(400).json({error: 'هذا الرابط عبارة عن صورة وليس فيديو أو صوت؛ استخدم تبويب تنزيل الصور.'});
          return;
        }
        const finalType: 'video' | 'image' | 'audio' =
          isBinaryFallback && mode === 'image' ? 'image' : mediaType;
        const urlPathName = path.basename(new URL(finalUrl).pathname || '').split('?')[0];
        const rawExt = path.extname(urlPathName).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
        const fallbackExt =
          finalType === 'image' ? 'jpg' : finalType === 'audio' ? 'mp3' : 'mp4';
        const ext = rawExt || fallbackExt;
        const title = decodeURIComponent(urlPathName.replace(/\.[^.]+$/, '') || 'EHA-Media').slice(0, 100);
        const entryId = registerProxyMediaEntry({
          url: finalUrl,
          title,
          mimeType: isBinaryFallback
            ? finalType === 'image'
              ? 'image/jpeg'
              : 'video/mp4'
            : contentType.split(';')[0].trim(),
          ext,
          userId: user.id,
        });
        const token = signMediaToken(user.id, entryId);
        const proxyDownloadUrl = `/api/universal-download/proxy/${encodeURIComponent(entryId)}?token=${encodeURIComponent(token)}`;
        logUserActivity(user.id, 'universal_download', 'تنزيل وسائط مباشر', title);
        res.json({
          title,
          mediaType: finalType,
          downloadUrl: finalUrl,
          proxyDownloadUrl,
          thumbnailUrl: finalType === 'image' ? finalUrl : undefined,
          fileSize: sizeStr,
          note: 'ملف وسائط مباشر جاهز للتنزيل الفوري.',
        });
        return;
      }

      // Case 2: HTML web page — extract OpenGraph / Twitter / <video> / <source> / .m3u8 / <img>
      const htmlText = await upstream.text();
      const decodeHtml = (s: string) =>
        s
          .replace(/&amp;/g, '&')
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .trim();

      const extractMeta = (prop: string): string | null => {
        const patterns = [
          new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'),
          new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i'),
        ];
        for (const p of patterns) {
          const m = p.exec(htmlText);
          if (m?.[1]) return decodeHtml(m[1]);
        }
        return null;
      };

      const titleMatch = /<title[^>]*>([^<]+)<\/title>/i.exec(htmlText);
      const pageTitle =
        extractMeta('og:title') ||
        extractMeta('twitter:title') ||
        (titleMatch?.[1] ? decodeHtml(titleMatch[1]) : 'وسائط EHA');

      const candidates: Array<{url: string; type: 'video' | 'audio' | 'image'; isHls?: boolean; note: string}> = [];
      const addCandidate = (
        raw: string | null,
        type: 'video' | 'audio' | 'image',
        note: string,
        isHls = false
      ) => {
        if (!raw) return;
        try {
          const abs = new URL(raw.replace(/\\u002F/g, '/').replace(/\\\//g, '/'), finalUrl).toString();
          if ((abs.startsWith('http://') || abs.startsWith('https://')) && !candidates.some((c) => c.url === abs)) {
            candidates.push({url: abs, type, isHls: isHls || /\.m3u8(?:$|\?)/i.test(abs), note});
          }
        } catch {
          // ignore malformed candidate
        }
      };

      if (mode !== 'image') {
        addCandidate(extractMeta('og:video:secure_url'), 'video', 'OpenGraph Secure Video');
        addCandidate(extractMeta('og:video:url'), 'video', 'OpenGraph Video');
        addCandidate(extractMeta('og:video'), 'video', 'OpenGraph Video');
        addCandidate(extractMeta('twitter:player:stream'), 'video', 'Twitter Stream');
        addCandidate(extractMeta('og:audio:secure_url'), 'audio', 'OpenGraph Audio');
        addCandidate(extractMeta('og:audio'), 'audio', 'OpenGraph Audio');

        const videoSrcRe = /<(?:video|source)[^>]+src=["']([^"']+\.(?:mp4|webm|mov|m4v|m3u8)[^"']*)["']/gi;
        let vm: RegExpExecArray | null;
        while ((vm = videoSrcRe.exec(htmlText)) !== null && candidates.length < 8) {
          addCandidate(decodeHtml(vm[1]), 'video', 'HTML5 Video Stream');
        }
        const audioSrcRe = /<(?:audio|source)[^>]+src=["']([^"']+\.(?:mp3|m4a|wav|aac|ogg)[^"']*)["']/gi;
        let am: RegExpExecArray | null;
        while ((am = audioSrcRe.exec(htmlText)) !== null && candidates.length < 10) {
          addCandidate(decodeHtml(am[1]), 'audio', 'HTML5 Audio Stream');
        }
        const rawMp4Re = /https?:\/\/[^"'\s<>\\]+\.(?:mp4|webm|mov|m3u8)(?:\?[^"'\s<>\\]*)?/gi;
        let rm: RegExpExecArray | null;
        while ((rm = rawMp4Re.exec(htmlText)) !== null && candidates.length < 12) {
          addCandidate(decodeHtml(rm[0]), 'video', 'Embedded Media Stream');
        }
      }

      const ogImg = extractMeta('og:image:secure_url') || extractMeta('og:image') || extractMeta('twitter:image');
      if (mode !== 'video_audio') {
        addCandidate(ogImg, 'image', 'High-Res Page Image');
        const imgTagRe = /<img[^>]+src=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/gi;
        let im: RegExpExecArray | null;
        while ((im = imgTagRe.exec(htmlText)) !== null && candidates.length < 16) {
          addCandidate(decodeHtml(im[1]), 'image', 'Page Image');
        }
      }

      const chosen =
        mode === 'image'
          ? candidates.find((c) => c.type === 'image')
          : mode === 'video_audio'
          ? candidates.find((c) => (c.type === 'video' && !c.isHls) || c.type === 'audio') ||
            candidates.find((c) => c.type === 'video')
          : candidates.find((c) => c.type === 'video') ||
            candidates.find((c) => c.type === 'audio') ||
            candidates[0];

      if (!chosen) {
        res.status(404).json({
          error:
            mode === 'video_audio'
              ? 'لم يُعثر على ملف فيديو أو صوت مباشر متاح للتنزيل في هذا الرابط (تأكد أن الفيديو عام أو جرب رابطاً آخر).'
              : mode === 'image'
              ? 'لم يُعثر على صورة عالية الدقة داخل هذا الرابط.'
              : 'لم يُعثر على ملف فيديو أو صورة متاح للتنزيل داخل هذه الصفحة.',
        });
        return;
      }

      await validateSafeExternalUrl(chosen.url);
      const extMatch = /\.([a-zA-Z0-9]{2,5})(?:$|\?)/.exec(chosen.url);
      const rawChosenExt = extMatch ? extMatch[1].toLowerCase() : '';
      const ext =
        chosen.isHls || rawChosenExt === 'm3u8'
          ? 'mp4'
          : rawChosenExt ||
            (chosen.type === 'image' ? 'jpg' : chosen.type === 'audio' ? 'mp3' : 'mp4');
      const mime =
        chosen.type === 'image'
          ? ext === 'png'
            ? 'image/png'
            : ext === 'webp'
            ? 'image/webp'
            : 'image/jpeg'
          : chosen.type === 'audio'
          ? ext === 'm4a'
            ? 'audio/mp4'
            : 'audio/mpeg'
          : ext === 'webm'
          ? 'video/webm'
          : 'video/mp4';

      const entryId = registerProxyMediaEntry({
        url: chosen.url,
        isHls: Boolean(chosen.isHls),
        title: pageTitle.slice(0, 100),
        mimeType: mime,
        ext,
        userId: user.id,
      });
      const token = signMediaToken(user.id, entryId);
      const proxyDownloadUrl = `/api/universal-download/proxy/${encodeURIComponent(entryId)}?token=${encodeURIComponent(token)}`;

      logUserActivity(user.id, 'universal_download', 'استخراج وتنزيل وسائط', pageTitle.slice(0, 60));
      res.json({
        title: pageTitle,
        mediaType: chosen.type,
        downloadUrl: chosen.url,
        proxyDownloadUrl,
        thumbnailUrl: ogImg || (chosen.type === 'image' ? chosen.url : undefined),
        note: `${chosen.note} — تم تجهيز رابط تنزيل مباشر عبر خادم المنصة.`,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_URL' || code === 'BLOCKED_URL') {
        res.status(400).json({error: 'الرابط غير صالح أو غير مسموح بالاتصال به.'});
        return;
      }
      res.status(502).json({
        error: 'تعذر استخراج الملف من الرابط حالياً. تأكد من أن الرابط عام وغير محمي بتسجيل دخول.',
      });
    }
  });

  app.get('/api/universal-download/yt-stream/:id', async (req, res) => {
    const entryId = String(req.params.id || '');
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const payload = token ? verifyMediaToken(token, entryId) : null;
    if (!payload) {
      res.status(401).json({error: 'انتهت صلاحية رابط التنزيل، أعد التحليل.'});
      return;
    }
    const entry = mediaDownloadRegistry.get(entryId);
    if (!entry || !entry.youtubeVideoId || entry.userId !== payload.sub || Date.now() > entry.expiresAt) {
      res.status(404).json({error: 'الملف لم يعد متوفراً، أعد الاستخراج.'});
      return;
    }
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-yt-dl-'));
    try {
      const kind = entry.youtubeKind === 'audio' ? 'audio' : 'video';
      const {filePath, mimeType, ext} = await runQueuedMediaJob(() =>
        downloadYouTubeMediaToFile(entry.youtubeVideoId!, kind, tmpDir)
      );
      const st = await fs.stat(filePath);
      const disp = sanitizeDownloadFilename(entry.title, 'EHA-YouTube', ext);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', disp.header);
      res.setHeader('Content-Length', String(st.size));
      const readStream = fsSync.createReadStream(filePath);
      await new Promise<void>((resolve, reject) => {
        readStream.on('error', reject);
        res.on('close', () => {
          readStream.destroy();
          resolve();
        });
        readStream.on('end', resolve);
        readStream.pipe(res);
      });
    } catch (err) {
      console.error('YouTube stream error:', err);
      if (!res.headersSent) {
        res.status(502).json({
          error:
            err instanceof Error && err.message
              ? err.message
              : 'تعذر تحميل الفيديو من يوتيوب حالياً.',
        });
      } else {
        res.end();
      }
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  app.get('/api/universal-download/proxy/:id', async (req, res) => {
    const entryId = String(req.params.id || '');
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const payload = token ? verifyMediaToken(token, entryId) : null;
    if (!payload) {
      res.status(401).json({error: 'انتهت صلاحية رابط التنزيل.'});
      return;
    }
    const entry = mediaDownloadRegistry.get(entryId);
    if (!entry || entry.userId !== payload.sub || Date.now() > entry.expiresAt) {
      res.status(404).json({error: 'الملف لم يعد متوفراً، أعد الاستخراج.'});
      return;
    }

    if (entry.isHls) {
      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-hls-dl-'));
      try {
        await validateSafeExternalUrl(entry.url);
        const outPath = path.join(tmpDir, 'video.mp4');
        await runQueuedMediaJob(async () => {
          try {
            await execFileAsync('ffmpeg', [
              '-y',
              '-user_agent',
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              '-i',
              entry.url,
              '-c',
              'copy',
              '-bsf:a',
              'aac_adtstoasc',
              '-movflags',
              '+faststart',
              outPath,
            ]);
          } catch {
            await execFileAsync('ffmpeg', [
              '-y',
              '-user_agent',
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
              '-i',
              entry.url,
              '-c:v',
              'copy',
              '-c:a',
              'aac',
              '-movflags',
              '+faststart',
              outPath,
            ]);
          }
        });
        const st = await fs.stat(outPath);
        const disp = sanitizeDownloadFilename(entry.title, 'EHA-Media', 'mp4');
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Disposition', disp.header);
        res.setHeader('Content-Length', String(st.size));
        const readStream = fsSync.createReadStream(outPath);
        await new Promise<void>((resolve, reject) => {
          readStream.on('error', reject);
          res.on('close', () => {
            readStream.destroy();
            resolve();
          });
          readStream.on('end', resolve);
          readStream.pipe(res);
        });
      } catch (hlsErr) {
        console.error('HLS proxy mux error:', hlsErr);
        if (!res.headersSent) {
          res.status(502).json({error: 'تعذر تحويل البث إلى ملف MP4 للتنزيل حالياً.'});
        } else {
          res.end();
        }
      } finally {
        await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
      }
      return;
    }

    try {
      // Audio extraction for non-YouTube video sources
      if (entry.youtubeKind === 'audio' && entry.ytdlpSourceUrl) {
        const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-ytdlp-aud-'));
        try {
          const {filePath, mimeType, ext} = await runQueuedMediaJob(() =>
            downloadExternalMediaViaYtDlp(entry.ytdlpSourceUrl!, 'audio', tmpDir)
          );
          const st = await fs.stat(filePath);
          const disp = sanitizeDownloadFilename(entry.title, 'EHA-Audio', ext);
          res.setHeader('Content-Type', mimeType);
          res.setHeader('Content-Disposition', disp.header);
          res.setHeader('Content-Length', String(st.size));
          const readStream = fsSync.createReadStream(filePath);
          await new Promise<void>((resolve, reject) => {
            readStream.on('error', reject);
            res.on('close', () => {
              readStream.destroy();
              resolve();
            });
            readStream.on('end', resolve);
            readStream.pipe(res);
          });
          return;
        } finally {
          await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
        }
      }

      const {response: upstream} = await safeExternalFetch(entry.url);
      const ctype = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!upstream.ok || !upstream.body || (ctype.includes('text/html') && entry.ytdlpSourceUrl)) {
        await upstream.body?.cancel().catch(() => {});
        if (entry.ytdlpSourceUrl) {
          const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-ytdlp-dl-'));
          try {
            const kind = entry.ext === 'mp3' ? 'audio' : 'video';
            const {filePath, mimeType, ext} = await runQueuedMediaJob(() =>
              downloadExternalMediaViaYtDlp(entry.ytdlpSourceUrl!, kind, tmpDir)
            );
            const st = await fs.stat(filePath);
            const disp = sanitizeDownloadFilename(entry.title, 'EHA-Media', ext);
            res.setHeader('Content-Type', mimeType);
            res.setHeader('Content-Disposition', disp.header);
            res.setHeader('Content-Length', String(st.size));
            const readStream = fsSync.createReadStream(filePath);
            await new Promise<void>((resolve, reject) => {
              readStream.on('error', reject);
              res.on('close', () => {
                readStream.destroy();
                resolve();
              });
              readStream.on('end', resolve);
              readStream.pipe(res);
            });
            return;
          } finally {
            await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
          }
        }
        res.status(502).json({error: 'تعذر تنزيل الملف من المصدر.'});
        return;
      }
      const disp = sanitizeDownloadFilename(entry.title, 'EHA-Media', entry.ext);
      const upstreamType = upstream.headers.get('content-type') || entry.mimeType;
      res.setHeader('Content-Type', upstreamType);
      res.setHeader('Content-Disposition', disp.header);
      const len = upstream.headers.get('content-length');
      if (len) res.setHeader('Content-Length', len);

      const reader = upstream.body.getReader();
      req.on('close', () => {
        reader.cancel().catch(() => {});
      });
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({error: 'انقطع الاتصال أثناء تنزيل الوسائط.'});
      } else {
        res.end();
      }
    }
  });

  // --- Quran Mushaf (Surah + Full Page 1..604 + Bookmark + Search) ---
  const quranApiCache = new Map<string, unknown>();
  app.get('/api/study/quran/surah/:num', requireAuth, async (req, res) => {
    const num = Number(req.params.num);
    if (!Number.isInteger(num) || num < 1 || num > 114) {
      res.status(400).json({error: 'رقم السورة يجب أن يكون بين ١ و ١١٤.'});
      return;
    }
    const cacheKey = `surah:${num}`;
    const cached = quranApiCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }
    try {
      const upstream = await fetch(
        `https://api.alquran.cloud/v1/surah/${num}/editions/quran-uthmani,ar.muyassar`
      );
      if (!upstream.ok) {
        res.status(502).json({error: 'تعذر جلب السورة من مصدر المصحف حالياً.'});
        return;
      }
      const json = (await upstream.json()) as {data?: unknown[]};
      if (!Array.isArray(json.data) || json.data.length === 0) {
        res.status(502).json({error: 'بيانات السورة غير مكتملة.'});
        return;
      }
      const payload = {editions: json.data};
      if (quranApiCache.size >= 800) {
        const oldest = quranApiCache.keys().next().value;
        if (oldest) quranApiCache.delete(oldest);
      }
      quranApiCache.set(cacheKey, payload);
      res.json(payload);
    } catch {
      res.status(502).json({error: 'تعذر الاتصال بخدمة المصحف الشريف.'});
    }
  });

  app.get('/api/study/quran/page/:page', requireAuth, async (req, res) => {
    const page = Number(req.params.page);
    if (!Number.isInteger(page) || page < 1 || page > 604) {
      res.status(400).json({error: 'رقم صفحة المصحف يجب أن يكون بين ١ و ٦٠٤.'});
      return;
    }
    const cacheKey = `page:${page}`;
    const cached = quranApiCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }
    try {
      const [uthmaniRes, tafsirRes] = await Promise.all([
        fetch(`https://api.alquran.cloud/v1/page/${page}/quran-uthmani`),
        fetch(`https://api.alquran.cloud/v1/page/${page}/ar.muyassar`),
      ]);
      if (!uthmaniRes.ok) {
        res.status(502).json({error: 'تعذر جلب صفحة المصحف حالياً.'});
        return;
      }
      const uthJson = (await uthmaniRes.json()) as {
        data?: {
          number?: number;
          ayahs?: Array<{
            number: number;
            text: string;
            numberInSurah: number;
            juz: number;
            hizbQuarter?: number;
            surah: {number: number; name: string; revelationType: string};
          }>;
          surahs?: Record<string, {number: number; name: string; revelationType: string}>;
        };
      };
      const tafJson = tafsirRes.ok
        ? ((await tafsirRes.json()) as {
            data?: {ayahs?: Array<{number: number; text: string}>};
          })
        : null;

      const ayahs = Array.isArray(uthJson.data?.ayahs) ? uthJson.data!.ayahs : [];
      if (ayahs.length === 0) {
        res.status(502).json({error: 'بيانات الصفحة غير مكتملة.'});
        return;
      }
      const tafsirMap: Record<number, string> = {};
      if (Array.isArray(tafJson?.data?.ayahs)) {
        for (const t of tafJson!.data!.ayahs!) {
          tafsirMap[t.number] = t.text;
        }
      }
      const payload = {
        pageNumber: page,
        ayahs,
        tafsirMap,
        surahs: uthJson.data?.surahs || {},
      };
      if (quranApiCache.size >= 800) {
        const oldest = quranApiCache.keys().next().value;
        if (oldest) quranApiCache.delete(oldest);
      }
      quranApiCache.set(cacheKey, payload);
      res.json(payload);
    } catch {
      res.status(502).json({error: 'تعذر الاتصال بخدمة المصحف الشريف.'});
    }
  });

  app.get('/api/study/quran-bookmark', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json({bookmark: await getQuranBookmark(user.id)});
  });

  app.post('/api/study/quran-bookmark', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as {
      pageNumber?: unknown;
      surahNumber?: unknown;
      surahName?: unknown;
      ayahNumber?: unknown;
      note?: unknown;
    };
    const bookmark = await saveQuranBookmark(user.id, {
      pageNumber: Number(body.pageNumber || 1),
      surahNumber: typeof body.surahNumber === 'number' ? body.surahNumber : null,
      surahName: typeof body.surahName === 'string' ? body.surahName : null,
      ayahNumber: typeof body.ayahNumber === 'number' ? body.ayahNumber : null,
      note: typeof body.note === 'string' ? body.note : null,
    });
    res.json({bookmark});
  });

  app.get('/api/study/quran/search', requireAuth, async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (q.length < 2 || q.length > 80) {
      res.status(400).json({error: 'يرجى كتابة كلمتين أو أكثر للبحث في القرآن الكريم.'});
      return;
    }
    const cacheKey = `search:${q}`;
    const cached = quranApiCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }
    try {
      const upstream = await fetch(
        `https://api.alquran.cloud/v1/search/${encodeURIComponent(q)}/all/quran-simple-clean`
      );
      if (!upstream.ok) {
        res.json({count: 0, matches: []});
        return;
      }
      const json = (await upstream.json()) as {
        data?: {count?: number; matches?: unknown[]};
      };
      const payload = {
        count: Number(json.data?.count || 0),
        matches: Array.isArray(json.data?.matches) ? json.data!.matches!.slice(0, 40) : [],
      };
      if (quranApiCache.size >= 800) {
        const oldest = quranApiCache.keys().next().value;
        if (oldest) quranApiCache.delete(oldest);
      }
      quranApiCache.set(cacheKey, payload);
      res.json(payload);
    } catch {
      res.status(502).json({error: 'تعذر البحث في المصحف الشريف حالياً.'});
    }
  });

  // --- Universal Media & PDF Converter Endpoint (ffmpeg + Ghostscript) ---
  app.post('/api/convert-file', requireAuth, async (req, res) => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-convert-'));
    try {
      const body = req.body as {
        fileBase64?: unknown;
        fileName?: unknown;
        sourceFormat?: unknown;
        targetFormat?: unknown;
      };
      const rawB64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
      const rawName = typeof body.fileName === 'string' ? body.fileName : 'file.bin';
      const sourceFormat = String(body.sourceFormat || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const targetFormat = String(body.targetFormat || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      const AUDIO_FMTS = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac']);
      const VIDEO_FMTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'gif']);
      const IMG_FMTS = new Set(['png', 'jpg', 'jpeg', 'webp']);
      const ALLOWED_SRC = new Set([...AUDIO_FMTS, ...VIDEO_FMTS, ...IMG_FMTS, 'pdf', 'opus', 'amr', 'wma', 'avi', 'm4v', '3gp']);
      const ALLOWED_TGT = new Set([...AUDIO_FMTS, ...VIDEO_FMTS, ...IMG_FMTS, 'pdf']);

      if (!rawB64 || !ALLOWED_SRC.has(sourceFormat) || !ALLOWED_TGT.has(targetFormat)) {
        res.status(400).json({error: 'صيغة المصدر أو الصيغة الهدف غير مدعومة.'});
        return;
      }

      const cleanB64 = rawB64.replace(/^data:[^;]+;base64,/, '');
      const inputBuf = Buffer.from(cleanB64, 'base64');
      if (inputBuf.length === 0 || inputBuf.length > 500 * 1024 * 1024) {
        res.status(400).json({error: 'الملف فارغ أو غير صالح للتحويل.'});
        return;
      }

      const baseTitle = path
        .basename(rawName, path.extname(rawName))
        .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '_')
        .slice(0, 60) || 'eha-converted';
      const inPath = path.join(tmpDir, `input.${sourceFormat}`);
      await fs.writeFile(inPath, inputBuf);

      // PDF -> PNG/JPG via Ghostscript (Ultra-HD 300 DPI)
      if (sourceFormat === 'pdf' && (targetFormat === 'png' || targetFormat === 'jpg' || targetFormat === 'jpeg')) {
        const device = targetFormat === 'png' ? 'png16m' : 'jpeg';
        const outPattern = path.join(tmpDir, `page_%03d.${targetFormat === 'png' ? 'png' : 'jpg'}`);
        await execFileAsync('gs', [
          '-dSAFER',
          '-dBATCH',
          '-dNOPAUSE',
          '-r300',
          '-dTextAlphaBits=4',
          '-dGraphicsAlphaBits=4',
          `-sDEVICE=${device}`,
          `-sOutputFile=${outPattern}`,
          inPath,
        ]);
        const generated = (await fs.readdir(tmpDir))
          .filter((f) => f.startsWith('page_'))
          .sort();
        if (generated.length === 0) {
          res.status(500).json({error: 'تعذر استخراج صفحات ملف PDF كصور.'});
          return;
        }
        if (generated.length === 1) {
          const single = await fs.readFile(path.join(tmpDir, generated[0]));
          const disp = sanitizeDownloadFilename(baseTitle, 'صفحة', targetFormat);
          res.setHeader('Content-Type', targetFormat === 'png' ? 'image/png' : 'image/jpeg');
          res.setHeader('Content-Disposition', disp.header);
          res.send(single);
          return;
        }
        const {default: JSZip} = await import('jszip');
        const zip = new JSZip();
        for (const fname of generated) {
          zip.file(fname, await fs.readFile(path.join(tmpDir, fname)));
        }
        const zipBuf = await zip.generateAsync({type: 'nodebuffer'});
        const disp = sanitizeDownloadFilename(`${baseTitle}-صفحات`, 'صفحات', 'zip');
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', disp.header);
        res.send(zipBuf);
        return;
      }

      // PDF -> Compressed High-Quality PDF via Ghostscript
      if (sourceFormat === 'pdf' && targetFormat === 'pdf') {
        const outPath = path.join(tmpDir, 'optimized.pdf');
        await execFileAsync('gs', [
          '-dSAFER',
          '-dBATCH',
          '-dNOPAUSE',
          '-sDEVICE=pdfwrite',
          '-dCompatibilityLevel=1.4',
          '-dPDFSETTINGS=/printer',
          `-sOutputFile=${outPath}`,
          inPath,
        ]);
        const outBuf = await fs.readFile(outPath);
        const disp = sanitizeDownloadFilename(baseTitle, 'ملف-محسن', 'pdf');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', disp.header);
        res.send(outBuf);
        return;
      }

      // Audio / Video / Image conversions via ffmpeg
      const outExt = targetFormat === 'jpeg' ? 'jpg' : targetFormat;
      const outPath = path.join(tmpDir, `output.${outExt}`);
      const ffArgs: string[] = ['-y', '-i', inPath];

      if (AUDIO_FMTS.has(targetFormat)) {
        ffArgs.push('-vn');
        if (targetFormat === 'mp3') ffArgs.push('-c:a', 'libmp3lame', '-b:a', '256k');
        else if (targetFormat === 'wav') ffArgs.push('-c:a', 'pcm_s16le', '-ar', '44100');
        else if (targetFormat === 'm4a' || targetFormat === 'aac') ffArgs.push('-c:a', 'aac', '-b:a', '256k');
        else if (targetFormat === 'ogg') ffArgs.push('-c:a', 'libvorbis', '-q:a', '7');
        else if (targetFormat === 'flac') ffArgs.push('-c:a', 'flac');
      } else if (targetFormat === 'gif') {
        ffArgs.push('-vf', 'fps=15,scale=1080:-1:flags=lanczos');
      } else if (VIDEO_FMTS.has(targetFormat)) {
        if (IMG_FMTS.has(sourceFormat)) {
          ffArgs.splice(1, 0, '-loop', '1', '-t', '5');
        }
        if (targetFormat === 'webm') {
          ffArgs.push('-c:v', 'libvpx', '-b:v', '2M', '-c:a', 'libvorbis');
        } else {
          ffArgs.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k');
        }
        if (targetFormat === 'mp4' || targetFormat === 'mov') {
          ffArgs.push('-movflags', '+faststart');
        }
      } else if (IMG_FMTS.has(targetFormat)) {
        if (VIDEO_FMTS.has(sourceFormat)) {
          ffArgs.push('-ss', '00:00:01', '-vframes', '1');
        }
      } else if (targetFormat === 'pdf' && IMG_FMTS.has(sourceFormat)) {
        res.status(400).json({error: 'تحويل الصور إلى PDF يتم مباشرة داخل المتصفح.'});
        return;
      }

      ffArgs.push(outPath);
      await execFileAsync('ffmpeg', ffArgs);
      const outBuf = await fs.readFile(outPath);

      const mimeLookup: Record<string, string> = {
        mp3: 'audio/mpeg',
        wav: 'audio/wav',
        m4a: 'audio/mp4',
        aac: 'audio/aac',
        ogg: 'audio/ogg',
        flac: 'audio/flac',
        mp4: 'video/mp4',
        webm: 'video/webm',
        mov: 'video/quicktime',
        mkv: 'video/x-matroska',
        gif: 'image/gif',
        png: 'image/png',
        jpg: 'image/jpeg',
        webp: 'image/webp',
      };
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(user.id, 'converter', 'محول صيغ الملفات', `${sourceFormat.toUpperCase()} → ${outExt.toUpperCase()}`);
      }
      const disp = sanitizeDownloadFilename(baseTitle, 'ملف-محول', outExt);
      res.setHeader('Content-Type', mimeLookup[outExt] || 'application/octet-stream');
      res.setHeader('Content-Disposition', disp.header);
      res.send(outBuf);
    } catch (error) {
      console.error('Convert file error:', error);
      res.status(500).json({error: 'تعذر تحويل الملف إلى الصيغة المطلوبة، تأكد من توافق الملف.'});
    } finally {
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  // --- Unlimited-Size Streaming File Converter Session (ffmpeg + Ghostscript on Disk) ---
  app.post('/api/convert-file-session', requireAuth, async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: unknown;
      fileName?: unknown;
      sourceFormat?: unknown;
      targetFormat?: unknown;
    };
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
    const rawName = typeof body.fileName === 'string' ? body.fileName : 'file.bin';
    const sourceFormat = String(body.sourceFormat || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const targetFormat = String(body.targetFormat || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const sessionDir = getAudioSessionDir(sessionId);

    const AUDIO_FMTS = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac']);
    const VIDEO_FMTS = new Set(['mp4', 'webm', 'mov', 'mkv', 'gif']);
    const IMG_FMTS = new Set(['png', 'jpg', 'jpeg', 'webp']);
    const ALLOWED_SRC = new Set([...AUDIO_FMTS, ...VIDEO_FMTS, ...IMG_FMTS, 'pdf', 'opus', 'amr', 'wma', 'avi', 'm4v', '3gp']);
    const ALLOWED_TGT = new Set([...AUDIO_FMTS, ...VIDEO_FMTS, ...IMG_FMTS, 'pdf']);

    if (!sessionDir || !ALLOWED_SRC.has(sourceFormat) || !ALLOWED_TGT.has(targetFormat)) {
      res.status(400).json({error: 'معرّف الجلسة أو صيغة الملف غير صالحة للتحويل.'});
      return;
    }

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-conv-sess-'));
    try {
      const inPath = await assembleAudioSessionFile(sessionDir, rawName);
      const baseTitle =
        path
          .basename(rawName, path.extname(rawName))
          .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '_')
          .slice(0, 60) || 'eha-converted';

      let finalOutPath = '';
      let outExt = targetFormat === 'jpeg' ? 'jpg' : targetFormat;
      let outMime = 'application/octet-stream';

      if (sourceFormat === 'pdf' && (targetFormat === 'png' || targetFormat === 'jpg' || targetFormat === 'jpeg')) {
        const device = targetFormat === 'png' ? 'png16m' : 'jpeg';
        outExt = targetFormat === 'png' ? 'png' : 'jpg';
        const outPattern = path.join(tmpDir, `page_%03d.${outExt}`);
        await runQueuedMediaJob(() =>
          execFileAsync(
            'gs',
            [
              '-dSAFER',
              '-dBATCH',
              '-dNOPAUSE',
              '-r300',
              '-dTextAlphaBits=4',
              '-dGraphicsAlphaBits=4',
              `-sDEVICE=${device}`,
              `-sOutputFile=${outPattern}`,
              inPath,
            ],
            {timeout: 300000}
          )
        );
        const generated = (await fs.readdir(tmpDir)).filter((f) => f.startsWith('page_')).sort();
        if (generated.length === 0) {
          res.status(500).json({error: 'تعذر استخراج صفحات ملف PDF كصور.'});
          return;
        }
        if (generated.length === 1) {
          finalOutPath = path.join(tmpDir, generated[0]);
          outMime = outExt === 'png' ? 'image/png' : 'image/jpeg';
        } else {
          const {default: JSZip} = await import('jszip');
          const zip = new JSZip();
          for (const fname of generated) {
            zip.file(fname, await fs.readFile(path.join(tmpDir, fname)));
          }
          const zipPath = path.join(tmpDir, 'pages.zip');
          await fs.writeFile(zipPath, await zip.generateAsync({type: 'nodebuffer'}));
          finalOutPath = zipPath;
          outExt = 'zip';
          outMime = 'application/zip';
        }
      } else if (sourceFormat === 'pdf' && targetFormat === 'pdf') {
        finalOutPath = path.join(tmpDir, 'optimized.pdf');
        await runQueuedMediaJob(() =>
          execFileAsync(
            'gs',
            [
              '-dSAFER',
              '-dBATCH',
              '-dNOPAUSE',
              '-sDEVICE=pdfwrite',
              '-dCompatibilityLevel=1.4',
              '-dPDFSETTINGS=/printer',
              `-sOutputFile=${finalOutPath}`,
              inPath,
            ],
            {timeout: 300000}
          )
        );
        outExt = 'pdf';
        outMime = 'application/pdf';
      } else {
        finalOutPath = path.join(tmpDir, `output.${outExt}`);
        const ffArgs: string[] = ['-y', '-i', inPath];

        if (AUDIO_FMTS.has(targetFormat)) {
          ffArgs.push('-vn');
          if (targetFormat === 'mp3') ffArgs.push('-c:a', 'libmp3lame', '-b:a', '256k');
          else if (targetFormat === 'wav') ffArgs.push('-c:a', 'pcm_s16le', '-ar', '44100');
          else if (targetFormat === 'm4a' || targetFormat === 'aac') ffArgs.push('-c:a', 'aac', '-b:a', '256k');
          else if (targetFormat === 'ogg') ffArgs.push('-c:a', 'libvorbis', '-q:a', '7');
          else if (targetFormat === 'flac') ffArgs.push('-c:a', 'flac');
        } else if (targetFormat === 'gif') {
          ffArgs.push('-vf', 'fps=15,scale=1080:-1:flags=lanczos');
        } else if (VIDEO_FMTS.has(targetFormat)) {
          if (IMG_FMTS.has(sourceFormat)) {
            ffArgs.splice(1, 0, '-loop', '1', '-t', '5');
          }
          if (targetFormat === 'webm') {
            ffArgs.push('-c:v', 'libvpx', '-b:v', '2M', '-c:a', 'libvorbis');
          } else {
            ffArgs.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k');
          }
          if (targetFormat === 'mp4' || targetFormat === 'mov') {
            ffArgs.push('-movflags', '+faststart');
          }
        } else if (IMG_FMTS.has(targetFormat)) {
          if (VIDEO_FMTS.has(sourceFormat)) {
            ffArgs.push('-ss', '00:00:01', '-vframes', '1');
          }
        }
        ffArgs.push(finalOutPath);
        await runQueuedMediaJob(() => execFileAsync('ffmpeg', ffArgs, {timeout: 600000}));

        const mimeLookup: Record<string, string> = {
          mp3: 'audio/mpeg',
          wav: 'audio/wav',
          m4a: 'audio/mp4',
          aac: 'audio/aac',
          ogg: 'audio/ogg',
          flac: 'audio/flac',
          mp4: 'video/mp4',
          webm: 'video/webm',
          mov: 'video/quicktime',
          mkv: 'video/x-matroska',
          gif: 'image/gif',
          png: 'image/png',
          jpg: 'image/jpeg',
          webp: 'image/webp',
        };
        outMime = mimeLookup[outExt] || 'application/octet-stream';
      }

      const st = await fs.stat(finalOutPath);
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(
          user.id,
          'converter',
          'تحويل صيغة ملف',
          `${sourceFormat.toUpperCase()} → ${outExt.toUpperCase()}`
        );
      }
      const disp = sanitizeDownloadFilename(baseTitle, 'ملف-محول', outExt);
      res.setHeader('Content-Type', outMime);
      res.setHeader('Content-Disposition', disp.header);
      res.setHeader('Content-Length', String(st.size));
      res.setHeader('X-Output-Ext', outExt);

      const stream = fsSync.createReadStream(finalOutPath);
      await new Promise<void>((resolve, reject) => {
        stream.on('error', reject);
        res.on('close', () => {
          stream.destroy();
          resolve();
        });
        stream.on('end', resolve);
        stream.pipe(res);
      });
    } catch (error) {
      console.error('Convert session error:', error);
      if (!res.headersSent) {
        res.status(500).json({error: 'تعذر تحويل الملف، تأكد من صلاحية الملف وحاول مجدداً.'});
      } else {
        res.end();
      }
    } finally {
      await fs.rm(sessionDir, {recursive: true, force: true}).catch(() => {});
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  // --- Video Lecture -> PPTX / PDF Slides Extractor (Visual Keyframes + Gemini Fallback) ---
  app.post('/api/video-to-slides', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as {
      sessionId?: unknown;
      fileName?: unknown;
      videoUrl?: unknown;
      targetFormat?: unknown;
      extractionMode?: unknown;
      speechLanguage?: unknown;
      includeEhaBranding?: unknown;
      ehaLogoDataUrl?: unknown;
      customPhotoDataUrl?: unknown;
      allowRedrawFallback?: unknown;
    };

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const rawName = typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName.trim() : 'lecture-video.mp4';
    const rawUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '';
    const targetFormat = String(body.targetFormat || '').toLowerCase() === 'pdf' ? 'pdf' : 'pptx';
    const extractionMode = body.extractionMode === 'ai_summary' ? 'ai_summary' : 'slides';
    const speechLanguage =
      body.speechLanguage === 'ar' ? 'ar' : body.speechLanguage === 'en' ? 'en' : 'mixed';
    const includeEhaBranding = body.includeEhaBranding === true;
    const ehaLogoDataUrl =
      typeof body.ehaLogoDataUrl === 'string' && body.ehaLogoDataUrl.startsWith('data:image/')
        ? body.ehaLogoDataUrl
        : '';
    const customPhotoDataUrl =
      typeof body.customPhotoDataUrl === 'string' && body.customPhotoDataUrl.startsWith('data:image/')
        ? body.customPhotoDataUrl
        : '';

    const sessionDir = sessionId ? getAudioSessionDir(sessionId) : null;
    if (sessionId && !sessionDir) {
      res.status(400).json({error: 'معرّف جلسة الفيديو غير صالح.'});
      return;
    }
    if (!sessionDir && !rawUrl) {
      res.status(400).json({error: 'يرجى رفع ملف الفيديو أو لصق رابط الفيديو أولاً.'});
      return;
    }

    const getJpegDims = (buf: Buffer): {width: number; height: number} | null => {
      if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) {
          offset += 1;
          continue;
        }
        const marker = buf[offset + 1];
        if (marker === 0xd9 || marker === 0xda) break;
        const segLen = buf.readUInt16BE(offset + 2);
        if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
          const h = buf.readUInt16BE(offset + 5);
          const w = buf.readUInt16BE(offset + 7);
          if (w > 0 && h > 0) return {width: w, height: h};
        }
        if (segLen < 2) break;
        offset += 2 + segLen;
      }
      return null;
    };

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-vid2slides-'));
    try {
      let sourceVideoPath = '';
      let effectiveFileName = rawName;
      let deckTitle = path.basename(rawName, path.extname(rawName)) || 'شرائح المحاضرة';
      let ytId: string | null = null;
      let ytBlockedForFrames = false;

      if (sessionDir) {
        sourceVideoPath = await assembleAudioSessionFile(sessionDir, rawName);
      } else if (rawUrl) {
        const parsedUrl = await validateSafeExternalUrl(rawUrl);
        ytId = extractYouTubeVideoId(parsedUrl.toString());
        if (ytId) {
          deckTitle = `YouTube-${ytId}`;
          const probe = await checkYouTubeStreamAvailable(ytId);
          if (probe.title) deckTitle = probe.title;
          if (probe.available && extractionMode === 'slides') {
            try {
              const dl = await runQueuedMediaJob(() =>
                downloadYouTubeMediaToFile(ytId!, 'video', tmpDir)
              );
              sourceVideoPath = dl.filePath;
              effectiveFileName = path.basename(dl.filePath);
            } catch {
              ytBlockedForFrames = true;
            }
          } else {
            ytBlockedForFrames = true;
          }
        } else {
          const social = await resolveSocialPlatformMedia(parsedUrl.toString());
          if (social?.title) deckTitle = social.title;
          const mediaUrl = social?.videoUrl || parsedUrl.toString();
          await validateSafeExternalUrl(mediaUrl);

          if (social?.isHls && social.videoUrl) {
            sourceVideoPath = path.join(tmpDir, 'source.mp4');
            effectiveFileName = 'source.mp4';
            await runQueuedMediaJob(() =>
              execFileAsync(
                'ffmpeg',
                [
                  '-y',
                  '-user_agent',
                  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                  '-i',
                  mediaUrl,
                  '-c',
                  'copy',
                  sourceVideoPath,
                ],
                {timeout: LONG_MEDIA_TIMEOUT_MS}
              )
            );
          } else {
            let downloadedOk = false;
            try {
              const {response: dlRes, finalUrl} = await safeExternalFetch(mediaUrl);
              const ctype = (dlRes.headers.get('content-type') || '').toLowerCase();
              if (dlRes.ok && dlRes.body && !ctype.includes('text/html')) {
                const ext = path.extname(new URL(finalUrl).pathname || '').replace(/[^a-zA-Z0-9.]/g, '') || '.mp4';
                sourceVideoPath = path.join(tmpDir, `source${ext}`);
                effectiveFileName = `source${ext}`;
                const fh = await fs.open(sourceVideoPath, 'w');
                try {
                  const reader = dlRes.body.getReader();
                  let bytes = 0;
                  while (true) {
                    const {done, value} = await reader.read();
                    if (done) break;
                    if (value) {
                      bytes += value.byteLength;
                      if (bytes > MAX_REMOTE_MEDIA_BYTES) throw new Error('حجم الفيديو الخارجي كبير جداً.');
                      await fh.write(value);
                    }
                  }
                  if (bytes > 1024) downloadedOk = true;
                } finally {
                  await fh.close();
                }
              } else {
                await dlRes.body?.cancel().catch(() => {});
              }
            } catch {
              downloadedOk = false;
            }
            if (!downloadedOk) {
              const dl = await runQueuedMediaJob(() =>
                downloadExternalMediaViaYtDlp(parsedUrl.toString(), 'video', tmpDir)
              );
              sourceVideoPath = dl.filePath;
              effectiveFileName = path.basename(dl.filePath);
            }
          }
        }
      }

      if (ytBlockedForFrames && extractionMode === 'slides' && ytId && body.allowRedrawFallback !== true) {
        // Never silently redraw the slides: that changes layout, direction, language and wording.
        // Real frames need the real video file, so say so clearly instead.
        res.status(422).json({
          error:
            'تعذر تنزيل ملف الفيديو من يوتيوب (غالباً يوتيوب يمنع السيرفر). لن يتم إعادة رسم الشرائح لأن ذلك يغيّر شكلها ولغتها. نزّل الفيديو على جهازك وارفعه كملف ليتم استخراج الشرائح الحقيقية بنفس الشكل واللغة واتجاه الكتابة تماماً.',
        });
        return;
      }

      if (ytBlockedForFrames && extractionMode === 'slides' && ytId) {
        const ai = createAiClient();
        const canonicalYt = `https://www.youtube.com/watch?v=${ytId}`;
        const visualReplicaSchema = {
          type: Type.OBJECT,
          properties: {
            deckTitle: {type: Type.STRING},
            aspectRatio: {type: Type.STRING},
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: {type: Type.INTEGER},
                  timestamp: {type: Type.STRING},
                  direction: {type: Type.STRING},
                  backgroundColorHex: {type: Type.STRING},
                  headerBarHex: {type: Type.STRING},
                  accentColorHex: {type: Type.STRING},
                  titleColorHex: {type: Type.STRING},
                  bodyColorHex: {type: Type.STRING},
                  layout: {type: Type.STRING},
                  title: {type: Type.STRING},
                  subtitle: {type: Type.STRING},
                  blocks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        text: {type: Type.STRING},
                        column: {type: Type.STRING},
                        isBullet: {type: Type.BOOLEAN},
                        isBold: {type: Type.BOOLEAN},
                        textColorHex: {type: Type.STRING},
                      },
                      required: ['text', 'column', 'isBullet', 'isBold', 'textColorHex'],
                    },
                  },
                  tableHeaders: {type: Type.ARRAY, items: {type: Type.STRING}},
                  tableRows: {type: Type.ARRAY, items: {type: Type.ARRAY, items: {type: Type.STRING}}},
                  diagramLabels: {type: Type.ARRAY, items: {type: Type.STRING}},
                },
                required: [
                  'slideNumber',
                  'timestamp',
                  'direction',
                  'backgroundColorHex',
                  'headerBarHex',
                  'accentColorHex',
                  'titleColorHex',
                  'bodyColorHex',
                  'layout',
                  'title',
                  'subtitle',
                  'blocks',
                  'tableHeaders',
                  'tableRows',
                  'diagramLabels',
                ],
              },
            },
          },
          required: ['deckTitle', 'aspectRatio', 'slides'],
        };

        const visualReplicaPrompt = [
          `Watch this entire YouTube lecture video visually from 00:00 to the very end (Title hint: ${deckTitle}).`,
          'Your ONLY task is 100% EXACT VISUAL SLIDE REPLICATION — capture EVERY unique presentation slide / teaching board shown on screen in exact chronological order.',
          'CRITICAL VERBATIM TEXT RULES:',
          '- Copy EVERY visible heading, subheading, bullet point, numbered item, equation, code snippet, and table cell 100% VERBATIM character-for-character exactly as written on the slide in the video.',
          '- DO NOT paraphrase, DO NOT summarize, DO NOT translate, DO NOT add extra explanations or conclusions, and DO NOT omit any visible text from any slide.',
          '- Keep the exact original language of every line (Arabic, English, or mixed Arabic + English scientific terms).',
          '- If a slide reveals bullets progressively over a few seconds on the same slide, output the final complete state of that slide so bullets are complete without repeating half-empty duplicates.',
          'CRITICAL EXACT VISUAL COLOR RULES:',
          '- Sample the EXACT 6-digit hex colors (#RRGGBB) directly from each video slide frame:',
          '  * backgroundColorHex: exact background fill color of the slide (e.g. "#FFFFFF", "#0F172A", "#1E293B", "#FAF8F5").',
          '  * headerBarHex: exact hex color of any distinct top colored header banner/strip behind the title, or "" if the title sits directly on the main background.',
          '  * accentColorHex: exact hex color of accent bars, underlines, borders, or bullet highlights.',
          '  * titleColorHex: exact hex color of the slide title text.',
          '  * bodyColorHex: exact hex color of the main body text.',
          '  * blocks[].textColorHex: exact hex color of that specific line/bullet (use bodyColorHex unless that line/phrase is highlighted in another color like red/blue/green/yellow on screen).',
          '- Set aspectRatio to "16:9" or "4:3" matching the slides on screen.',
          '- Set each slide direction to "rtl" if primarily Arabic or "ltr" if English/Latin.',
          '- If a slide has two side-by-side text columns, set column to "left" and "right" accordingly; otherwise "full".',
          '- If a slide contains a table, populate tableHeaders and tableRows verbatim.',
          '- If a slide contains a labeled figure/diagram, list all visible diagram text labels verbatim in diagramLabels.',
        ].join('\n');

        try {
          const replicaResp = await generateTextWithFallback(ai, {
            contents: {
              parts: [
                {fileData: {fileUri: canonicalYt, mimeType: 'video/mp4'}},
                {text: visualReplicaPrompt},
              ],
            },
            systemInstruction:
              'You are a strict pixel-accurate visual slide OCR & design extractor. Never paraphrase, invent, summarize, or alter colors or text shown on video slides.',
            responseMimeType: 'application/json',
            responseSchema: visualReplicaSchema,
            maxOutputTokens: 32768,
          });
          const rawReplica = (replicaResp.text ?? '').trim();
          const parsedReplica = rawReplica
            ? safeParseModelJson<{
                deckTitle?: string;
                aspectRatio?: string;
                slides?: unknown[];
              }>(rawReplica)
            : null;
          if (parsedReplica && Array.isArray(parsedReplica.slides) && parsedReplica.slides.length > 0) {
            const finalTitle = (parsedReplica.deckTitle || deckTitle).trim() || deckTitle;
            logUserActivity(
              user.id,
              'converter',
              `استخراج شرائح يوتيوب المطابقة إلى ${targetFormat.toUpperCase()}`,
              `${finalTitle.slice(0, 40)} (${parsedReplica.slides.length} شريحة)`
            );
            res.json({
              kind: 'visual_replica_slides',
              deckTitle: finalTitle,
              aspectRatio: parsedReplica.aspectRatio === '4:3' ? '4:3' : '16:9',
              slideCount: parsedReplica.slides.length,
              slides: parsedReplica.slides,
            });
            return;
          }
          res.status(422).json({
            error:
              'لم يتم العثور على شرائح عرض مرئية قابلة للاستخراج داخل هذا الرابط (قد يكون الفيديو خاصاً أو بدون سلايدات معروضة). يمكنك اختيار وضع تحويل الشرح الصوتي إلى شرائح، أو رفع ملف الفيديو من جهازك مباشرة.',
          });
          return;
        } catch (replicaErr) {
          const mapped = mapGeminiError(replicaErr);
          res.status(mapped.status).json({
            error:
              mapped.status === 429 || mapped.status === 403 || mapped.status === 503
                ? mapped.message
                : 'تعذر قراءة الشرائح من رابط يوتيوب هذا (قد يكون خاصاً أو محظوراً من المصدر). يمكنك رفع ملف الفيديو من جهازك وسنستخرج الشرائح مباشرة.',
          });
          return;
        }
      }

      // Path A: Exact Original Visual Slides Capture (2-pass 64x36 spatial grid + 1920px native extraction)
      let keptFrames: Array<{path: string; timestampSec: number}> = [];
      if (sourceVideoPath && extractionMode === 'slides') {
        let durationSec = 0;
        try {
          const {stdout: durOut} = await execFileAsync(
            'ffprobe',
            ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', sourceVideoPath],
            {timeout: 15000}
          );
          const parsedDur = Number(durOut.trim());
          if (Number.isFinite(parsedDur) && parsedDur > 0) durationSec = parsedDur;
        } catch {
          durationSec = 0;
        }

        const stepSec =
          durationSec <= 900 ? 2 : durationSec <= 2700 ? 3 : durationSec <= 7200 ? 4 : durationSec <= 18000 ? 8 : 15;
        const framesDir = path.join(tmpDir, 'frames');
        await fs.mkdir(framesDir, {recursive: true});

        // Pass 1: Fast scan producing 64x36 grayscale PGMs for every stepSec
        await runQueuedMediaJob(() =>
          execFileAsync(
            'ffmpeg',
            [
              '-y',
              '-i',
              sourceVideoPath,
              '-an',
              '-vf',
              `fps=1/${stepSec},scale=64:36,format=gray`,
              path.join(framesDir, 'thumb_%05d.pgm'),
            ],
            {timeout: LONG_MEDIA_TIMEOUT_MS}
          )
        ).catch(() => {});

        const thumbFiles = (await fs.readdir(framesDir).catch(() => [] as string[]))
          .filter((f) => /^thumb_\d+\.pgm$/.test(f))
          .sort();

        if (thumbFiles.length > 0) {
          const PIXELS = 64 * 36;
          const samples: Array<{index: number; timestampSec: number; luma: Buffer; avgLuma: number}> = [];
          for (let i = 0; i < thumbFiles.length; i++) {
            const tBuf = await fs.readFile(path.join(framesDir, thumbFiles[i])).catch(() => null);
            let luma = Buffer.alloc(PIXELS, 128);
            if (tBuf && tBuf.length >= PIXELS) {
              luma = tBuf.subarray(tBuf.length - PIXELS);
            }
            let sum = 0;
            for (let p = 0; p < PIXELS; p++) sum += luma[p];
            samples.push({
              index: i,
              timestampSec: i * stepSec,
              luma,
              avgLuma: sum / PIXELS,
            });
          }

          const compareGrid = (a: Buffer, b: Buffer) => {
            let changedZones = 0;
            let topRowChangedZones = 0;
            let globalChangedPixels = 0;

            for (let zy = 0; zy < 4; zy++) {
              for (let zx = 0; zx < 4; zx++) {
                let zChanged = 0;
                let zDiffSum = 0;
                for (let dy = 0; dy < 9; dy++) {
                  const y = zy * 9 + dy;
                  for (let dx = 0; dx < 16; dx++) {
                    const idx = y * 64 + (zx * 16 + dx);
                    const d = Math.abs(a[idx] - b[idx]);
                    zDiffSum += d;
                    if (d >= 14) {
                      zChanged += 1;
                      globalChangedPixels += 1;
                    }
                  }
                }
                const zPct = zChanged / 144;
                const zMad = zDiffSum / 144;
                if (zPct >= 0.04 || zMad >= 3.2) {
                  changedZones += 1;
                  if (zy === 0) topRowChangedZones += 1;
                }
              }
            }
            return {
              changedZones,
              topRowChangedZones,
              globalChangedPct: globalChangedPixels / PIXELS,
            };
          };

          const hasBright = samples.some((x) => x.avgLuma >= 10);
          const chosen: typeof samples = [];

          for (const s of samples) {
            if (hasBright && s.avgLuma < 6) continue;
            if (chosen.length === 0) {
              chosen.push(s);
              continue;
            }
            const prev = chosen[chosen.length - 1];
            const diff = compareGrid(prev.luma, s.luma);

            // Skip unchanged slides (or tiny corner webcam/cursor jitter)
            if (diff.changedZones <= 2 && diff.globalChangedPct < 0.03) {
              continue;
            }

            // If a bullet build appeared on the exact same slide within <=12s, upgrade to the fuller state
            const dt = s.timestampSec - prev.timestampSec;
            if (
              dt <= 12 &&
              diff.topRowChangedZones === 0 &&
              diff.changedZones <= 5 &&
              diff.globalChangedPct < 0.09
            ) {
              chosen[chosen.length - 1] = s;
              continue;
            }

            chosen.push(s);
          }

          let picked = chosen.length > 0 ? chosen : [samples[0]];
          if (picked.length > MAX_VIDEO_SLIDES) {
            const downsampled: typeof samples = [];
            for (let i = 0; i < MAX_VIDEO_SLIDES; i++) {
              const idx = Math.min(picked.length - 1, Math.floor((i * picked.length) / MAX_VIDEO_SLIDES));
              downsampled.push(picked[idx]);
            }
            picked = downsampled;
          }

          // Pass 2: Extract ONLY the selected frame indices at crisp native-capped resolution
          const BATCH = 55;
          let globalOutIdx = 1;
          for (let bStart = 0; bStart < picked.length; bStart += BATCH) {
            const batch = picked.slice(bStart, bStart + BATCH);
            const selectExpr = batch.map((s) => `eq(n\\,${s.index})`).join('+');
            const batchPrefix = `b_${bStart}_`;
            await runQueuedMediaJob(() =>
              execFileAsync(
                'ffmpeg',
                [
                  '-y',
                  '-i',
                  sourceVideoPath,
                  '-an',
                  '-vf',
                  `fps=1/${stepSec},select='${selectExpr}',scale='min(1920,iw)':-2`,
                  '-vsync',
                  'vfr',
                  '-q:v',
                  '2',
                  path.join(framesDir, `${batchPrefix}%04d.jpg`),
                ],
                {timeout: LONG_MEDIA_TIMEOUT_MS}
              )
            );
            const batchFiles = (await fs.readdir(framesDir).catch(() => [] as string[]))
              .filter((f) => f.startsWith(batchPrefix) && f.endsWith('.jpg'))
              .sort();
            for (let j = 0; j < batchFiles.length; j++) {
              const finalName = `slide_${String(globalOutIdx).padStart(4, '0')}.jpg`;
              const finalPath = path.join(framesDir, finalName);
              await fs.rename(path.join(framesDir, batchFiles[j]), finalPath);
              keptFrames.push({
                path: finalPath,
                timestampSec: batch[j]?.timestampSec ?? 0,
              });
              globalOutIdx += 1;
            }
          }
        }
      }

      if (keptFrames.length > 0 && extractionMode === 'slides') {
        // Verbatim text of every real slide (kept in the slide's own language and direction).
        // It is added as notes / a hidden searchable layer; the visible slide stays the real frame.
        const slideTexts: Array<{text: string; dir: 'rtl' | 'ltr'}> = keptFrames.map(() => ({text: '', dir: 'ltr'}));
        try {
          const aiOcr = createAiClient();
          const OCR_BATCH = 5;
          const starts: number[] = [];
          for (let b = 0; b < keptFrames.length; b += OCR_BATCH) starts.push(b);
          let cursor = 0;
          const ocrPrompt = [
            'Each image above is one presentation slide taken from a video.',
            'For EVERY image, copy all the text that is visible on the slide EXACTLY as written.',
            'Rules: character for character; keep the original language of every word (Arabic stays Arabic, English stays English, mixed stays mixed); never translate, summarize, correct spelling, reorder or add words; keep the slide order top to bottom and one line per visible line (use \n); keep bullets/numbers as shown; tables row by row with " | " between cells.',
            'If an image has no readable text, return an empty string for it.',
            'Return JSON: {"slides":[{"image":1,"text":"..."}, ...]} with one entry per image number.',
          ].join('\n');
          const worker = async () => {
            while (cursor < starts.length) {
              const b = starts[cursor++];
              const group = keptFrames.slice(b, b + OCR_BATCH);
              try {
                const parts: Array<Record<string, unknown>> = [];
                for (let k = 0; k < group.length; k++) {
                  const buf = await fs.readFile(group[k].path);
                  parts.push({text: `IMAGE ${k + 1}:`});
                  parts.push({inlineData: {mimeType: 'image/jpeg', data: buf.toString('base64')}});
                }
                parts.push({text: ocrPrompt});
                const resp = await generateTextWithFallback(aiOcr, {
                  contents: {parts},
                  systemInstruction:
                    'You are a strict verbatim OCR engine for presentation slides. You never translate, summarize, paraphrase or fix anything.',
                  responseMimeType: 'application/json',
                  responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                      slides: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {image: {type: Type.INTEGER}, text: {type: Type.STRING}},
                          required: ['image', 'text'],
                        },
                      },
                    },
                    required: ['slides'],
                  },
                  maxOutputTokens: 8192,
                  temperature: 0,
                  retryOptions: {backgroundWaitOn429: true},
                });
                const parsedOcr = safeParseModelJson<{slides?: Array<{image?: number; text?: string}>}>(
                  (resp.text ?? '').trim()
                );
                for (const it of parsedOcr.slides || []) {
                  const idx = (Number(it.image) || 0) - 1;
                  if (idx >= 0 && idx < group.length) {
                    const t = String(it.text || '').trim();
                    const ar = (t.match(/[\u0600-\u06FF]/g) || []).length;
                    const la = (t.match(/[A-Za-z]/g) || []).length;
                    slideTexts[b + idx] = {text: t, dir: ar > la ? 'rtl' : 'ltr'};
                  }
                }
              } catch (ocrErr) {
                console.warn('[video-to-slides] OCR batch failed:', (ocrErr as Error)?.message || ocrErr);
              }
            }
          };
          await Promise.all([worker(), worker(), worker()]);
        } catch {
          // text layer is optional; the real frames are still exported
        }

        const safeBase =
          deckTitle.replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '_').slice(0, 60) || 'lecture-slides';
        const firstBuf = await fs.readFile(keptFrames[0].path);
        const baseDims = getJpegDims(firstBuf) || {width: 1920, height: 1080};

        if (targetFormat === 'pptx') {
          const pptxMod = await import('pptxgenjs');
          const PptxCtor = (pptxMod as {default?: new () => InstanceType<typeof pptxMod.default>}).default || (pptxMod as unknown as new () => InstanceType<typeof pptxMod.default>);
          const pptx = new PptxCtor();
          const slideW = 13.333;
          const slideH = Number(((slideW * baseDims.height) / baseDims.width).toFixed(4));
          pptx.defineLayout({name: 'EXACT_SLIDE', width: slideW, height: slideH});
          pptx.layout = 'EXACT_SLIDE';
          pptx.title = deckTitle;

          for (let i = 0; i < keptFrames.length; i++) {
            const kf = keptFrames[i];
            const imgBuf = i === 0 ? firstBuf : await fs.readFile(kf.path);
            const slide = pptx.addSlide();
            const st = slideTexts[i];
            if (st && st.text) {
              // Hidden searchable text layer placed UNDER the real frame (invisible, never changes the look).
              slide.addText(st.text, {
                x: 0.3,
                y: 0.3,
                w: slideW - 0.6,
                h: slideH - 0.6,
                fontSize: 10,
                color: '000000',
                valign: 'top',
                align: st.dir === 'rtl' ? 'right' : 'left',
                rtlMode: st.dir === 'rtl',
              });
            }
            slide.addImage({
              data: `data:image/jpeg;base64,${imgBuf.toString('base64')}`,
              x: 0,
              y: 0,
              w: slideW,
              h: slideH,
            });
            if (includeEhaBranding) {
              if (ehaLogoDataUrl) {
                slide.addImage({
                  data: ehaLogoDataUrl,
                  x: slideW - 0.72,
                  y: 0.14,
                  w: 0.56,
                  h: 0.56,
                });
              }
              slide.addText('EHA', {
                x: slideW - 1.38,
                y: 0.18,
                w: 0.62,
                h: 0.34,
                fontSize: 12,
                bold: true,
                color: '9E7316',
                align: 'right',
              });
              if (i === 0 && customPhotoDataUrl) {
                slide.addImage({
                  data: customPhotoDataUrl,
                  x: 0.22,
                  y: 0.22,
                  w: 1.05,
                  h: 1.05,
                });
              }
            }
            const mm = String(Math.floor(kf.timestampSec / 60)).padStart(2, '0');
            const ss = String(kf.timestampSec % 60).padStart(2, '0');
            slide.addNotes(`Slide ${i + 1} · Video Timestamp [${mm}:${ss}]${st && st.text ? `\n\n${st.text}` : ''}`);
          }

          const outData = await pptx.write({outputType: 'nodebuffer'});
          const outBuf = Buffer.from(outData as Uint8Array);
          logUserActivity(user.id, 'converter', 'استخراج شرائح الفيديو المطابقة إلى PPTX', `${deckTitle.slice(0, 40)} (${keptFrames.length} شريحة)`);
          const disp = sanitizeDownloadFilename(safeBase, 'slides', 'pptx');
          res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
          res.setHeader('Content-Disposition', disp.header);
          res.setHeader('Content-Length', String(outBuf.length));
          res.setHeader('X-Output-Ext', 'pptx');
          res.setHeader('X-Slide-Count', String(keptFrames.length));
          res.send(outBuf);
          return;
        }

        const {jsPDF} = await import('jspdf');
        const pdfDoc = new jsPDF({
          orientation: baseDims.width >= baseDims.height ? 'l' : 'p',
          unit: 'px',
          format: [baseDims.width, baseDims.height],
          hotfixes: ['px_scaling'],
        });
        const customPhotoBuf =
          includeEhaBranding && customPhotoDataUrl
            ? Buffer.from(customPhotoDataUrl.replace(/^data:image\/[^;]+;base64,/, ''), 'base64')
            : null;
        const customPhotoFmt = customPhotoDataUrl.includes('png') ? 'PNG' : 'JPEG';
        const ehaLogoBuf =
          includeEhaBranding && ehaLogoDataUrl
            ? Buffer.from(ehaLogoDataUrl.replace(/^data:image\/[^;]+;base64,/, ''), 'base64')
            : null;
        for (let i = 0; i < keptFrames.length; i++) {
          const imgBuf = i === 0 ? firstBuf : await fs.readFile(keptFrames[i].path);
          const dims = i === 0 ? baseDims : getJpegDims(imgBuf) || baseDims;
          if (i > 0) {
            pdfDoc.addPage([dims.width, dims.height], dims.width >= dims.height ? 'l' : 'p');
          }
          pdfDoc.addImage(imgBuf, 'JPEG', 0, 0, dims.width, dims.height);
          // Invisible, searchable text layer (Latin text only: the built-in PDF fonts cannot hold Arabic).
          const pdfSt = slideTexts[i];
          if (pdfSt && pdfSt.text && !/[^\u0000-\u00FF]/.test(pdfSt.text)) {
            try {
              pdfDoc.setFontSize(10);
              (pdfDoc as unknown as {text: (t: string, x: number, y: number, o: Record<string, unknown>) => void}).text(
                pdfSt.text,
                10,
                14,
                {renderingMode: 'invisible', maxWidth: dims.width - 20}
              );
            } catch {
              // ignore: the visible slide is unaffected
            }
          }
          if (includeEhaBranding) {
            const badgeSize = Math.round(Math.min(dims.width, dims.height) * 0.065);
            if (ehaLogoBuf) {
              pdfDoc.addImage(ehaLogoBuf, 'PNG', dims.width - badgeSize - 18, 16, badgeSize, badgeSize);
            }
            pdfDoc.setFontSize(Math.max(14, Math.round(badgeSize * 0.34)));
            pdfDoc.setTextColor(158, 115, 22);
            pdfDoc.text('EHA', dims.width - badgeSize - 24, 16 + Math.round(badgeSize * 0.6), {align: 'right'});
            if (i === 0 && customPhotoBuf) {
              const pSize = Math.round(badgeSize * 1.6);
              pdfDoc.addImage(customPhotoBuf, customPhotoFmt, 20, 20, pSize, pSize);
            }
          }
        }
        const pdfBuf = Buffer.from(pdfDoc.output('arraybuffer'));
        logUserActivity(user.id, 'converter', 'استخراج شرائح الفيديو المطابقة إلى PDF', `${deckTitle.slice(0, 40)} (${keptFrames.length} صفحة)`);
        const disp = sanitizeDownloadFilename(safeBase, 'slides', 'pdf');
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', disp.header);
        res.setHeader('Content-Length', String(pdfBuf.length));
        res.setHeader('X-Output-Ext', 'pdf');
        res.setHeader('X-Slide-Count', String(keptFrames.length));
        res.send(pdfBuf);
        return;
      }

      if (extractionMode === 'slides') {
        res.status(422).json({
          error:
            'لم يُعثر على مسار فيديو مرئي قابل للاستخراج داخل هذا الملف. إذا كان الملف صوتياً فقط، اختر وضع تحويل الشرح إلى شرائح مكتوبة.',
        });
        return;
      }

      // Path B: AI Structured Presentation Deck (when AI summary requested, or YouTube stream blocked, or audio-only video)
      const ai = createAiClient();
      const slideDeckSchema = {
        type: Type.OBJECT,
        properties: {
          title: {type: Type.STRING},
          subtitle: {type: Type.STRING},
          overview: {type: Type.STRING},
          direction: {type: Type.STRING},
          sections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: {type: Type.STRING},
                points: {type: Type.ARRAY, items: {type: Type.STRING}},
                highlight: {type: Type.STRING},
              },
              required: ['heading', 'points', 'highlight'],
            },
          },
          comparisonTable: {
            type: Type.OBJECT,
            properties: {
              title: {type: Type.STRING},
              headers: {type: Type.ARRAY, items: {type: Type.STRING}},
              rows: {type: Type.ARRAY, items: {type: Type.ARRAY, items: {type: Type.STRING}}},
            },
            required: ['title', 'headers', 'rows'],
          },
          clinicalPearls: {type: Type.ARRAY, items: {type: Type.STRING}},
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: {type: Type.STRING},
                bullets: {type: Type.ARRAY, items: {type: Type.STRING}},
                takeaway: {type: Type.STRING},
                narration: {type: Type.STRING},
              },
              required: ['title', 'bullets', 'takeaway', 'narration'],
            },
          },
          disclaimer: {type: Type.STRING},
        },
        required: [
          'title',
          'subtitle',
          'overview',
          'direction',
          'sections',
          'comparisonTable',
          'clinicalPearls',
          'slides',
          'disclaimer',
        ],
      };

      const langInstruction =
        speechLanguage === 'ar'
          ? 'STRICT OUTPUT LANGUAGE: Write ALL slide titles, bullets, takeaways, narrations, headings, and explanations strictly in clear academic Arabic (with essential international medical/technical terms in brackets only if needed). Set "direction" to "rtl".'
          : speechLanguage === 'en'
          ? 'STRICT OUTPUT LANGUAGE: Write ALL slide titles, bullets, takeaways, narrations, headings, and explanations strictly in clear academic English. Set "direction" to "ltr".'
          : 'OUTPUT LANGUAGE (MIXED AR+EN): Write bilingual slides in clear Arabic combined with exact English medical/scientific terminology exactly as spoken in the lecture. Set "direction" to "rtl".';

      const buildDeckPrompt = (sourceText?: string) =>
        [
          `Convert this lecture video into a complete, well-organized PowerPoint / PDF presentation deck (Title hint: ${deckTitle}).`,
          'Create 8 to 18 comprehensive, logically ordered slides matching the lecturer progression and visual topics explained.',
          'Each slide must have a clear "title", 3-6 concise informative "bullets", one sharp "takeaway", and explanatory "narration".',
          langInstruction,
          sourceText ? `\nLecture Transcript / Notes:\n${sourceText.slice(0, 65000)}` : '',
        ]
          .filter(Boolean)
          .join('\n\n');

      let deckJson: Record<string, unknown> | null = null;
      let transcriptText = '';

      if (ytId) {
        const canonicalYt = `https://www.youtube.com/watch?v=${ytId}`;
        try {
          const directResp = await generateTextWithFallback(ai, {
            contents: {
              parts: [
                {fileData: {fileUri: canonicalYt, mimeType: 'video/mp4'}},
                {text: buildDeckPrompt()},
              ],
            },
            systemInstruction:
              'You convert educational lecture videos into structured PowerPoint slide decks faithfully without inventing facts.',
            responseMimeType: 'application/json',
            responseSchema: slideDeckSchema,
            maxOutputTokens: 16384,
          });
          const raw = (directResp.text ?? '').trim();
          if (raw) deckJson = safeParseModelJson<Record<string, unknown>>(raw);
        } catch {
          deckJson = null;
        }

        if (!deckJson) {
          const captions = await fetchYouTubeCaptionsTranscript(ytId).catch(() => null);
          if (captions?.title) deckTitle = captions.title;
          if (captions && captions.transcript.length >= 80) {
            transcriptText = captions.transcript;
          } else {
            try {
              const ctxResp = await generateTextWithFallback(ai, {
                contents: buildDeckPrompt(`Public YouTube lecture URL: ${canonicalYt}`),
                systemInstruction:
                  'You convert public educational YouTube lectures into accurate structured PowerPoint slide decks using URL context and search grounding without fabricating content.',
                tools: [{urlContext: {}}, {googleSearch: {}}],
                responseMimeType: 'application/json',
                responseSchema: slideDeckSchema,
                maxOutputTokens: 16384,
              });
              const rawCtx = (ctxResp.text ?? '').trim();
              if (rawCtx) deckJson = safeParseModelJson<Record<string, unknown>>(rawCtx);
            } catch {
              deckJson = null;
            }
          }
        }
      }

      if (!deckJson && !transcriptText && sourceVideoPath) {
        const audioWorkDir = path.join(tmpDir, 'aud');
        await fs.mkdir(audioWorkDir, {recursive: true});
        const localCopy = path.join(audioWorkDir, `source${path.extname(effectiveFileName) || '.mp4'}`);
        await fs.copyFile(sourceVideoPath, localCopy);
        const {segments} = await splitAudioSessionOnDisk(audioWorkDir, path.basename(localCopy), 90);
        const segSlice = segments.slice(0, 24);
        const parts = new Array<string>(segSlice.length).fill('');
        for (let b = 0; b < segSlice.length; b += 3) {
          if (b > 0) await new Promise((r) => setTimeout(r, 120));
          const batch = segSlice.slice(b, b + 3);
          await Promise.all(
            batch.map(async (seg, off) => {
              const buf = await fs.readFile(path.join(audioWorkDir, seg.name));
              const p = buildTranscriptionPrompt(speechLanguage, seg.startSec);
              const out = await transcribeInlineAudio(ai, buf.toString('base64'), 'audio/mp3', p);
              if (out) parts[b + off] = out;
            })
          );
        }
        transcriptText = parts.filter(Boolean).join('\n\n');
      }

      if (!deckJson && transcriptText) {
        const synthResp = await generateTextWithFallback(ai, {
          contents: buildDeckPrompt(transcriptText),
          systemInstruction:
            'You are an expert academic instructional designer converting lecture transcripts into clear presentation slides without fabricating facts.',
          responseMimeType: 'application/json',
          responseSchema: slideDeckSchema,
          maxOutputTokens: 8192,
        });
        const rawSynth = (synthResp.text ?? '').trim();
        if (rawSynth) deckJson = safeParseModelJson<Record<string, unknown>>(rawSynth);
      }

      if (!deckJson || !Array.isArray(deckJson.slides) || deckJson.slides.length === 0) {
        res.status(422).json({
          error:
            'تعذر استخراج شرائح العرض من هذا الفيديو (قد يكون الفيديو خاصاً أو بدون صوت/شرائح متاحة). جرّب تنزيله ورفعه كملف من جهازك.',
        });
        return;
      }

      logUserActivity(
        user.id,
        'converter',
        `تحويل فيديو إلى شرائح ${targetFormat.toUpperCase()}`,
        String(deckJson.title || deckTitle).slice(0, 60)
      );
      res.json({
        kind: 'structured_slides',
        slideCount: deckJson.slides.length,
        summary: deckJson,
      });
    } catch (error) {
      console.error('Video to slides error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          error:
            error instanceof Error && error.message
              ? error.message
              : 'تعذر تحويل الفيديو إلى ملف شرائح حالياً، حاول مرة أخرى.',
        });
      } else {
        res.end();
      }
    } finally {
      if (sessionDir) await fs.rm(sessionDir, {recursive: true, force: true}).catch(() => {});
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  // --- Real Smart File Compressor (Video, Audio, PDF, Images, PPTX/DOCX, Arbitrary Files) ---
  app.post('/api/compress-session', requireAuth, async (req, res) => {
    const body = (req.body || {}) as {
      sessionId?: unknown;
      fileName?: unknown;
      mode?: unknown;
    };
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
    const rawName = typeof body.fileName === 'string' ? body.fileName : 'file.bin';
    const mode: 'balanced' | 'max' | 'lossless' =
      body.mode === 'max' ? 'max' : body.mode === 'lossless' ? 'lossless' : 'balanced';
    const sessionDir = getAudioSessionDir(sessionId);

    if (!sessionDir) {
      res.status(400).json({error: 'معرّف جلسة الضغط غير صالح.'});
      return;
    }

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eha-compress-'));
    try {
      const inPath = await assembleAudioSessionFile(sessionDir, rawName);
      const origStat = await fs.stat(inPath);
      const origSize = origStat.size;
      const ext = (path.extname(rawName).slice(1) || 'bin').toLowerCase();
      const baseTitle =
        path
          .basename(rawName, path.extname(rawName))
          .replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '_')
          .slice(0, 60) || 'compressed';

      let outPath = '';
      let outExt = ext;
      let outMime = 'application/octet-stream';

      if (['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v'].includes(ext)) {
        outExt = ext === 'avi' || ext === 'm4v' ? 'mp4' : ext;
        outPath = path.join(tmpDir, `compressed.${outExt}`);
        if (outExt === 'webm') {
          const crf = mode === 'max' ? '36' : mode === 'lossless' ? '22' : '30';
          await runQueuedMediaJob(() =>
            execFileAsync(
              'ffmpeg',
              [
                '-y',
                '-i',
                inPath,
                '-c:v',
                'libvpx-vp9',
                '-crf',
                crf,
                '-b:v',
                '0',
                '-c:a',
                'libopus',
                '-b:a',
                mode === 'max' ? '64k' : '96k',
                '-map_metadata',
                '-1',
                outPath,
              ],
              {timeout: LONG_MEDIA_TIMEOUT_MS}
            )
          );
          outMime = 'video/webm';
        } else {
          const crf = mode === 'max' ? '30' : mode === 'lossless' ? '20' : '25';
          const vfArgs =
            mode === 'max' ? ['-vf', "scale='min(1280,iw)':-2"] : [];
          const aBitrate = mode === 'max' ? '96k' : mode === 'lossless' ? '192k' : '128k';
          await runQueuedMediaJob(() =>
            execFileAsync(
              'ffmpeg',
              [
                '-y',
                '-i',
                inPath,
                ...vfArgs,
                '-c:v',
                'libx264',
                '-preset',
                'medium',
                '-crf',
                crf,
                '-pix_fmt',
                'yuv420p',
                '-c:a',
                'aac',
                '-b:a',
                aBitrate,
                '-movflags',
                '+faststart',
                '-map_metadata',
                '-1',
                outPath,
              ],
              {timeout: LONG_MEDIA_TIMEOUT_MS}
            )
          );
          outMime = outExt === 'mov' ? 'video/quicktime' : outExt === 'mkv' ? 'video/x-matroska' : 'video/mp4';
        }
      } else if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus'].includes(ext)) {
        if (ext === 'wav') {
          outExt = mode === 'lossless' ? 'flac' : 'mp3';
        } else {
          outExt = ext;
        }
        outPath = path.join(tmpDir, `compressed.${outExt}`);
        const ffArgs = ['-y', '-i', inPath, '-vn', '-map_metadata', '-1'];
        if (outExt === 'flac') {
          ffArgs.push('-c:a', 'flac', '-compression_level', '8');
          outMime = 'audio/flac';
        } else if (outExt === 'mp3') {
          const br = mode === 'max' ? '80k' : mode === 'lossless' ? '192k' : '128k';
          ffArgs.push('-c:a', 'libmp3lame', '-b:a', br);
          outMime = 'audio/mpeg';
        } else if (outExt === 'm4a' || outExt === 'aac') {
          const br = mode === 'max' ? '80k' : mode === 'lossless' ? '192k' : '128k';
          ffArgs.push('-c:a', 'aac', '-b:a', br);
          outMime = 'audio/mp4';
        } else {
          ffArgs.push('-c:a', 'libopus', '-b:a', mode === 'max' ? '64k' : '96k');
          outMime = 'audio/ogg';
        }
        ffArgs.push(outPath);
        await runQueuedMediaJob(() => execFileAsync('ffmpeg', ffArgs, {timeout: LONG_MEDIA_TIMEOUT_MS}));
      } else if (ext === 'pdf') {
        outExt = 'pdf';
        outMime = 'application/pdf';
        outPath = path.join(tmpDir, 'compressed.pdf');
        const pdfPreset =
          mode === 'max' ? '/screen' : mode === 'lossless' ? '/prepress' : '/ebook';
        await runQueuedMediaJob(() =>
          execFileAsync(
            'gs',
            [
              '-dSAFER',
              '-dBATCH',
              '-dNOPAUSE',
              '-sDEVICE=pdfwrite',
              '-dCompatibilityLevel=1.4',
              `-dPDFSETTINGS=${pdfPreset}`,
              '-dDetectDuplicateImages=true',
              '-dCompressFonts=true',
              '-dSubsetFonts=true',
              `-sOutputFile=${outPath}`,
              inPath,
            ],
            {timeout: LONG_MEDIA_TIMEOUT_MS}
          )
        );
      } else if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
        outExt = ext === 'jpeg' ? 'jpg' : ext;
        outPath = path.join(tmpDir, `compressed.${outExt}`);
        if (outExt === 'png') {
          await runQueuedMediaJob(() =>
            execFileAsync(
              'ffmpeg',
              ['-y', '-i', inPath, '-compression_level', '9', '-pred', 'mixed', '-map_metadata', '-1', outPath],
              {timeout: 120000}
            )
          );
          outMime = 'image/png';
        } else if (outExt === 'webp') {
          const args =
            mode === 'lossless'
              ? ['-y', '-i', inPath, '-c:v', 'libwebp', '-lossless', '1', '-map_metadata', '-1', outPath]
              : ['-y', '-i', inPath, '-c:v', 'libwebp', '-quality', mode === 'max' ? '62' : '80', '-map_metadata', '-1', outPath];
          await runQueuedMediaJob(() => execFileAsync('ffmpeg', args, {timeout: 120000}));
          outMime = 'image/webp';
        } else {
          const q = mode === 'max' ? '8' : mode === 'lossless' ? '2' : '4';
          await runQueuedMediaJob(() =>
            execFileAsync('ffmpeg', ['-y', '-i', inPath, '-q:v', q, '-map_metadata', '-1', outPath], {timeout: 120000})
          );
          outMime = 'image/jpeg';
        }
      } else if (ext === 'pptx' || ext === 'docx') {
        outExt = ext;
        outMime =
          ext === 'pptx'
            ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
        outPath = path.join(tmpDir, `compressed.${ext}`);
        const zipBuf = await fs.readFile(inPath);
        const {default: JSZip} = await import('jszip');
        const zip = await JSZip.loadAsync(zipBuf);
        if (mode !== 'lossless') {
          const imgEntries = Object.keys(zip.files).filter(
            (name) =>
              !zip.files[name].dir &&
              /^(?:ppt|word)\/media\/.+\.(?:jpe?g|png)$/i.test(name)
          );
          for (const entryName of imgEntries.slice(0, 60)) {
            const rawImg = await zip.files[entryName].async('nodebuffer');
            if (rawImg.byteLength < 120 * 1024) continue;
            const iExt = entryName.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
            const tmpIn = path.join(tmpDir, `m_in.${iExt}`);
            const tmpOut = path.join(tmpDir, `m_out.${iExt}`);
            await fs.writeFile(tmpIn, rawImg);
            try {
              if (iExt === 'png') {
                await execFileAsync('ffmpeg', ['-y', '-i', tmpIn, '-compression_level', '9', '-pred', 'mixed', tmpOut], {timeout: 30000});
              } else {
                await execFileAsync('ffmpeg', ['-y', '-i', tmpIn, '-q:v', mode === 'max' ? '8' : '5', tmpOut], {timeout: 30000});
              }
              const optBuf = await fs.readFile(tmpOut);
              if (optBuf.byteLength > 0 && optBuf.byteLength < rawImg.byteLength) {
                zip.file(entryName, optBuf);
              }
            } catch {
              // preserve original asset on error
            }
          }
        }
        const finalZip = await zip.generateAsync({
          type: 'nodebuffer',
          compression: 'DEFLATE',
          compressionOptions: {level: 9},
        });
        await fs.writeFile(outPath, finalZip);
      } else {
        outExt = 'zip';
        outMime = 'application/zip';
        outPath = path.join(tmpDir, 'compressed.zip');
        const {default: JSZip} = await import('jszip');
        const zip = new JSZip();
        zip.file(path.basename(rawName), await fs.readFile(inPath));
        await fs.writeFile(
          outPath,
          await zip.generateAsync({type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: {level: 9}})
        );
      }

      // Guarantee compressed output is never larger than original when extension matches
      let finalPath = outPath;
      const outStat = await fs.stat(outPath);
      if (outExt === ext && outStat.size >= origSize) {
        finalPath = inPath;
      }
      const finalStat = await fs.stat(finalPath);
      const user = (req as AuthedRequest).authUser;
      if (user) {
        logUserActivity(
          user.id,
          'file_compressor',
          'ضغط ملف ذكي',
          `${rawName.slice(0, 40)} (${Math.round(origSize / 1024)}KB → ${Math.round(finalStat.size / 1024)}KB)`
        );
      }

      const disp = sanitizeDownloadFilename(`compressed-${baseTitle}`, 'compressed', outExt);
      res.setHeader('Content-Type', outMime);
      res.setHeader('Content-Disposition', disp.header);
      res.setHeader('Content-Length', String(finalStat.size));
      res.setHeader('X-Original-Size', String(origSize));
      res.setHeader('X-Compressed-Size', String(finalStat.size));
      res.setHeader('X-Output-Ext', outExt);

      const stream = fsSync.createReadStream(finalPath);
      await new Promise<void>((resolve, reject) => {
        stream.on('error', reject);
        res.on('close', () => {
          stream.destroy();
          resolve();
        });
        stream.on('end', resolve);
        stream.pipe(res);
      });
    } catch (error) {
      console.error('Compress session error:', error);
      if (!res.headersSent) {
        res.status(500).json({error: 'تعذر ضغط الملف، تأكد من أن الملف غير تالف وحاول مرة أخرى.'});
      } else {
        res.end();
      }
    } finally {
      await fs.rm(sessionDir, {recursive: true, force: true}).catch(() => {});
      await fs.rm(tmpDir, {recursive: true, force: true}).catch(() => {});
    }
  });

  app.get('/api/study/pomodoro', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json(await getPomodoroStats(user.id));
  });

  app.post('/api/study/pomodoro', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {minutes?: unknown};
    const minutes =
      typeof body.minutes === 'number' && Number.isFinite(body.minutes) ? body.minutes : 25;
    const stats = await recordPomodoroSession(user.id, minutes);
    await logUserActivity(user.id, 'pomodoro', 'جلسة تركيز برومودو', `${minutes} دقيقة`);
    res.json(stats);
  });

  app.get('/api/study/quran', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json({items: await listQuranProgress(user.id)});
  });

  app.post('/api/study/quran', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      surahNumber?: unknown;
      surahName?: unknown;
      totalAyahs?: unknown;
      memorizedAyahs?: unknown;
      status?: unknown;
      reviewDay?: unknown;
      notes?: unknown;
    };
    const surahNumber = Number(body.surahNumber || 0);
    const surahName = typeof body.surahName === 'string' ? body.surahName.trim() : '';
    const totalAyahs = Number(body.totalAyahs || 1);
    if (!surahNumber || !surahName) {
      res.status(400).json({error: 'يرجى تحديد السورة.'});
      return;
    }
    const status =
      body.status === 'mastered' ? 'mastered' : body.status === 'new' ? 'new' : 'memorizing';
    const item = await upsertQuranProgress(user.id, {
      surahNumber,
      surahName,
      totalAyahs,
      memorizedAyahs: Number(body.memorizedAyahs || 0),
      status,
      reviewDay: typeof body.reviewDay === 'string' ? body.reviewDay : 'يومياً',
      notes: typeof body.notes === 'string' ? body.notes : '',
    });
    await logUserActivity(user.id, 'quran', 'تحديث حفظ ومراجعة القرآن', `سورة ${surahName}`);
    res.json({item});
  });

  app.delete('/api/study/quran/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteQuranProgress(user.id, String(req.params.id || ''));
    res.json({ok: true});
  });

  app.get('/api/study/adhkar', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    res.json({items: await listCustomAdhkar(user.id)});
  });

  app.post('/api/study/adhkar', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      title?: unknown;
      arabicText?: unknown;
      category?: unknown;
      targetCount?: unknown;
    };
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const arabicText = typeof body.arabicText === 'string' ? body.arabicText.trim() : '';
    if (!title || !arabicText) {
      res.status(400).json({error: 'يرجى كتابة عنوان الذكر ونصه.'});
      return;
    }
    const item = await createCustomDhikr(user.id, {
      title,
      arabicText,
      category: typeof body.category === 'string' ? body.category : 'custom',
      targetCount: Number(body.targetCount || 33),
    });
    res.status(201).json({item});
  });

  app.patch('/api/study/adhkar/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {currentCount?: unknown};
    await updateCustomDhikrCount(
      user.id,
      String(req.params.id || ''),
      Number(body.currentCount || 0)
    );
    res.json({ok: true});
  });

  app.delete('/api/study/adhkar/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteCustomDhikr(user.id, String(req.params.id || ''));
    res.json({ok: true});
  });

  app.post('/api/study/meetings', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {code?: unknown; title?: unknown};
    const rawCode = typeof body.code === 'string' ? body.code.trim() : '';
    const code = rawCode || `EHA-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const room = await ensureMeetingRoom(
      code,
      typeof body.title === 'string' ? body.title : '',
      user.id
    );
    await logUserActivity(user.id, 'meeting', 'دخول غرفة ميتنج جماعي', room.code);
    res.json({room, messages: await listMeetingMessages(room.code)});
  });

  app.get('/api/study/meetings/:code/messages', requireAuth, async (req, res) => {
    const code = String(req.params.code || '').trim();
    if (!code) {
      res.status(400).json({error: 'رمز الغرفة مطلوب.'});
      return;
    }
    res.json({messages: await listMeetingMessages(code)});
  });

  // --- Arabic Spellchecker & Diacritizer (التدقيق الإملائي والتحريك) ---
  const runProofreadTashkeel = async (
    body: {
      text?: unknown;
      title?: unknown;
      mode?: unknown;
    },
    user?: PublicUser
  ) => {
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      const err = new Error('من فضلك أدخل النص العربي المطلوب تدقيقه أو تحريكه.') as Error & {status?: number};
      err.status = 400;
      throw err;
    }

    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : 'نص مدقّق ومشكول';
    const mode: 'both' | 'partial_tashkeel' | 'spelling_only' =
      body.mode === 'partial_tashkeel'
        ? 'partial_tashkeel'
        : body.mode === 'spelling_only'
        ? 'spelling_only'
        : 'both';

    const modeDirective =
      mode === 'both'
        ? 'صحّح كافة الأخطاء الإملائية والنحوية والهمزات والتاء المربوطة، ثم ضع التحريك الكامل الدقيق (الحركات على الحروف وأواخر الكلمات حسب الإعراب: الفتحة، الضمة، الكسرة، السكون، الشدة، والتنوين) على كامل النص.'
        : mode === 'partial_tashkeel'
        ? 'صحّح كافة الأخطاء الإملائية والنحوية والهمزات وعلامات الترقيم، ثم ضع التشكيل اللازم على أواخر الكلمات وإزالة أي لبس لغوي في الكلمات المتشابهة فقط.'
        : 'صحّح كافة الأخطاء الإملائية والنحوية والهمزات (أ/إ/آ) والتاء المربوطة والهاء والياء والألف المقصورة وعلامات الترقيم بدقة عالية دون إضافة حركات التشكيل (أبقِ النص بدون تشكيل إلا ما يلزم).';

    const proofSchema = {
      type: Type.OBJECT,
      properties: {
        title: {type: Type.STRING},
        correctedText: {type: Type.STRING},
        summary: {type: Type.STRING},
        changes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              original: {type: Type.STRING},
              corrected: {type: Type.STRING},
              reason: {type: Type.STRING},
            },
            required: ['original', 'corrected', 'reason'],
          },
        },
      },
      required: ['title', 'correctedText', 'summary', 'changes'],
    };

    const ai = createAiClient();
    const response = await generateTextWithFallback(ai, {
      contents: [
        `عنوان النص: ${title}`,
        modeDirective,
        'حافظ على معنى النص وبنيته والفقرات وأي مصطلحات إنجليزية أو أرقام كما هي دون اختصار أو حذف.',
        'أدرج في مصفوفة `changes` قائمة واضحة بأبرز الكلمات والتعابير التي تم تصحيحها أو ضبط إعرابها مع ذكر السبب الإملائي أو النحوي بإيجاز.',
        `\nالنص الأصلي:\n${rawText.slice(0, 32000)}`,
      ].join('\n\n'),
      systemInstruction:
        'أنت عالم لغة عربية ومُدقق لغوي ونحوي محترف ومختص بالضبط والتشكيل العربي الفصيح (وفق قواعد الإملاء العربي والنحو الكامل).',
      responseMimeType: 'application/json',
      responseSchema: proofSchema,
      maxOutputTokens: 8192,
    });

    const jsonText = (response.text ?? '').trim();
    if (!jsonText) {
      const err = new Error('تعذر إتمام التدقيق الإملائي، حاول مرة أخرى.') as Error & {status?: number};
      err.status = 502;
      throw err;
    }

    const parsed = safeParseModelJson<{
      title?: string;
      correctedText?: string;
      summary?: string;
      changes?: Array<{original?: string; corrected?: string; reason?: string}>;
    }>(jsonText);

    if (user) {
      logUserActivity(user.id, 'proofreader', 'التدقيق الإملائي والتحريك', title);
    }

    return {
      result: {
        title: (parsed.title || title).trim(),
        mode,
        correctedText: (parsed.correctedText || '').trim(),
        summary: (parsed.summary || 'تم التدقيق والضبط اللغوي بنجاح.').trim(),
        changes: Array.isArray(parsed.changes)
          ? parsed.changes.map((c) => ({
              original: String(c.original || ''),
              corrected: String(c.corrected || ''),
              reason: String(c.reason || ''),
            }))
          : [],
      },
    };
  };

  app.post('/api/proofread-tashkeel', requireAuth, async (req, res) => {
    try {
      const result = await runProofreadTashkeel(
        req.body as {text?: unknown; title?: unknown; mode?: unknown},
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  app.post('/api/proofread', requireAuth, async (req, res) => {
    try {
      const result = await runProofreadTashkeel(
        req.body as {text?: unknown; title?: unknown; mode?: unknown},
        (req as AuthedRequest).authUser
      );
      res.json(result);
    } catch (error) {
      const errObj = error as {status?: number; message?: string};
      if (errObj?.status === 400 || errObj?.status === 502) {
        res.status(errObj.status).json({error: errObj.message});
        return;
      }
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message});
    }
  });

  // --- Durable Background Task Endpoints (Survive Navigation, App Switch & Page Reload) ---
  app.post('/api/jobs/start', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      toolKey?: unknown;
      jobType?: unknown;
      title?: unknown;
      payload?: Record<string, unknown>;
    };
    const rawKey =
      typeof body.toolKey === 'string' && body.toolKey.trim()
        ? body.toolKey.trim()
        : typeof body.jobType === 'string'
        ? body.jobType.trim()
        : '';
    const title =
      typeof body.title === 'string' && body.title.trim() ? body.title.trim() : rawKey;
    const payload =
      body.payload && typeof body.payload === 'object' ? body.payload : {};

    const allowedTypes = new Set([
      'handwriting',
      'medical',
      'handout',
      'transcribe_analyze',
      'image',
      'flashcards',
      'cartoon',
      'proofread',
      'ppt_generate',
    ]);
    if (!allowedTypes.has(rawKey)) {
      res.status(400).json({error: 'نوع المهمة الخلفية غير صالح.'});
      return;
    }

    const job = await createBackgroundJob({
      userId: user.id,
      toolKey: rawKey,
      title,
      progressLabel: 'جاري تنفيذ الطلب في الخلفية...',
    });

    void (async () => {
      try {
        let output: unknown;
        if (rawKey === 'handwriting') {
          output = await runHandwritingOcr(payload as never, user);
        } else if (rawKey === 'medical') {
          output = await runMedicalSummary(payload as never, user);
        } else if (rawKey === 'handout') {
          output = await runHandoutSummary(payload as never, user);
        } else if (rawKey === 'transcribe_analyze') {
          output = await runAnalyzeTranscript(payload as never, user, {
            backgroundWaitOn429: true,
            onWait: () => {
              void updateBackgroundJob(job.id, user.id, {
                progressLabel: 'جاري التحليل وإتمام المعالجة بدقة...',
              }).catch(() => {});
            },
          });
        } else if (rawKey === 'image') {
          output = await runGenerateImage(payload as never, user);
        } else if (rawKey === 'flashcards') {
          output = await runFlashcardsGenerate(payload as never, user);
        } else if (rawKey === 'cartoon') {
          output = await runCartoonGenerate(payload as never, user);
        } else if (rawKey === 'proofread') {
          output = await runProofreadTashkeel(payload as never, user);
        } else if (rawKey === 'ppt_generate') {
          output = await runPptGenerate(payload as never, user);
        }
        await updateBackgroundJob(job.id, user.id, {
          status: 'completed',
          progress: 100,
          progressLabel: 'اكتملت المعالجة بنجاح.',
          resultData: output,
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        const msg =
          (err as {status?: number; message?: string})?.status === 400
            ? String((err as {message?: string}).message || mapped.message)
            : mapped.message;
        await updateBackgroundJob(job.id, user.id, {
          status: 'failed',
          progressLabel: 'تعذر إكمال المهمة.',
          errorMessage: msg,
        }).catch(() => {});
      }
    })();

    res.status(202).json({job});
  });

  app.post('/api/jobs/transcribe-audio', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      sessionId?: unknown;
      fileName?: unknown;
      title?: unknown;
      languageMode?: unknown;
      autoAnalyze?: unknown;
      includeHighlights?: unknown;
      includeBullets?: unknown;
      includeQuiz?: unknown;
      questionCount?: unknown;
    };
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId : '';
    const rawFileName = typeof body.fileName === 'string' ? body.fileName : 'lecture.mp3';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : rawFileName.replace(/\.[^.]+$/, '') || 'تفريغ محاضرة';
    const languageMode = typeof body.languageMode === 'string' ? body.languageMode : 'mixed';
    const autoAnalyze = body.autoAnalyze === true;

    const sessionDir = getAudioSessionDir(sessionId);
    if (!sessionDir) {
      res.status(400).json({error: 'معرّف جلسة الصوت غير صالح.'});
      return;
    }

    const job = await createBackgroundJob({
      userId: user.id,
      toolKey: 'transcribe_audio',
      title,
      progressLabel: 'جاري تقسيم الملف الصوتي وتجهيز التفريغ الفوري...',
    });

    void runQueuedMediaJob(async () => {
      const makeWaitNotifier = (baseLabel: string): TransientRetryOptions => ({
        backgroundWaitOn429: true,
        onWait: () => {
          void updateBackgroundJob(job.id, user.id, {
            progressLabel: `${baseLabel} · جاري متابعة المعالجة...`,
          }).catch(() => {});
        },
      });

      try {
        const {segments} = await splitAudioSessionOnDisk(sessionDir, rawFileName, 75);
        const ai = createAiClient();
        const pieceByIdx = new Array<string>(segments.length).fill('');
        let failedCount = 0;
        let lastSegError: unknown = null;

        await updateBackgroundJob(job.id, user.id, {
          progress: 5,
          progressLabel: `تم تجهيز ${segments.length} مقطعاً؛ بدأ التفريغ المباشر الآن...`,
          partialData: {
            transcript: '',
            completedSegments: 0,
            totalSegments: segments.length,
          },
        });

        const processSegment = async (idx: number) => {
          const seg = segments[idx];
          const segPath = path.join(sessionDir, seg.name);
          try {
            const mp3Buf = await fs.readFile(segPath);
            const base64Audio = mp3Buf.toString('base64');
            const prompt = buildTranscriptionPrompt(languageMode, seg.startSec);
            const piece = await transcribeInlineAudio(
              ai,
              base64Audio,
              'audio/mpeg',
              prompt,
              makeWaitNotifier(`تفريغ المقطع ${idx + 1}/${segments.length}`)
            );
            pieceByIdx[idx] = (piece || '').trim();
          } catch (segErr) {
            failedCount += 1;
            lastSegError = segErr;
            console.warn(`Segment ${idx} transcription error:`, segErr);
          } finally {
            await fs.rm(segPath, {force: true}).catch(() => {});
          }
        };

        const flushProgress = async (completedCount: number) => {
          const liveTranscript = pieceByIdx.filter((p) => Boolean(p && p.trim())).join('\n\n');
          const basePct = autoAnalyze ? 80 : 96;
          const pct = Math.min(basePct, Math.max(8, Math.round((completedCount / segments.length) * basePct)));
          await updateBackgroundJob(job.id, user.id, {
            progress: pct,
            progressLabel: `تم تفريغ ${completedCount} من ${segments.length} مقطعاً مباشرة`,
            partialData: {
              transcript: liveTranscript,
              completedSegments: completedCount,
              totalSegments: segments.length,
            },
          });
        };

        // Concurrent 2-segment batches halve long-recording time while keeping progress smooth
        let doneCount = 0;
        for (let b = 0; b < segments.length; b += 2) {
          if (b > 0) await new Promise((r) => setTimeout(r, 150));
          const batchLen = Math.min(2, segments.length - b);
          await Promise.all(
            Array.from({length: batchLen}, (_, off) => processSegment(b + off))
          );
          doneCount += batchLen;
          await flushProgress(doneCount);
        }

        const fullTranscript = pieceByIdx.filter((p) => Boolean(p && p.trim())).join('\n\n').trim();
        if (!fullTranscript) {
          if (lastSegError) throw lastSegError;
          throw new Error('لم يُعثر على كلام بشري واضح داخل المقطع الصوتي (تأكد أن الصوت غير صامت).');
        }
        if (failedCount > Math.ceil(segments.length * 0.6) && lastSegError) {
          throw lastSegError;
        }

        let analysisResult: Record<string, unknown> | null = null;
        let analysisFallbackUsed = false;
        if (autoAnalyze) {
          await updateBackgroundJob(job.id, user.id, {
            progress: 86,
            progressLabel: 'اكتمل التفريغ! جاري تنسيق المحاضرة وتأشير النقاط والأسئلة...',
            partialData: {
              transcript: fullTranscript,
              completedSegments: segments.length,
              totalSegments: segments.length,
            },
          });
          try {
            const analyzed = await runAnalyzeTranscript(
              {
                transcript: fullTranscript,
                title,
                languageMode,
                includeHighlights: body.includeHighlights,
                includeBullets: body.includeBullets,
                includeQuiz: body.includeQuiz,
                questionCount: body.questionCount,
              },
              user,
              makeWaitNotifier('تنسيق المحاضرة وتوليد الأسئلة')
            );
            analysisResult = analyzed.analysis;
          } catch (analyzeErr) {
            console.warn('autoAnalyze fallback triggered to preserve finished transcript:', analyzeErr);
            analysisFallbackUsed = true;
            analysisResult = buildDeterministicTranscriptAnalysis(fullTranscript, title, languageMode);
          }
        }

        await updateBackgroundJob(job.id, user.id, {
          status: 'completed',
          progress: 100,
          progressLabel: analysisFallbackUsed
            ? 'اكتمل التفريغ الصوتي الكامل وحُفظ النص بالكامل.'
            : 'اكتمل التفريغ والتحليل بالكامل.',
          partialData: {
            transcript: fullTranscript,
            completedSegments: segments.length,
            totalSegments: segments.length,
          },
          resultData: {
            transcript: fullTranscript,
            analysis: analysisResult,
          },
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        await updateBackgroundJob(job.id, user.id, {
          status: 'failed',
          progressLabel: 'تعذر إكمال التفريغ الصوتي.',
          errorMessage:
            err instanceof Error && err.message && mapped.status === 500
              ? err.message
              : mapped.message,
        }).catch(() => {});
      } finally {
        await fs.rm(sessionDir, {recursive: true, force: true}).catch(() => {});
      }
    });

    res.status(202).json({job});
  });

  // --- Long Video Summarizer Job (Supports Uploaded Videos, Direct Video URLs & YouTube URLs) ---
  app.post('/api/jobs/summarize-video', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = (req.body || {}) as {
      sessionId?: unknown;
      videoUrl?: unknown;
      fileName?: unknown;
      title?: unknown;
      outputLanguage?: unknown;
      summaryLength?: unknown;
    };

    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const videoUrl = typeof body.videoUrl === 'string' ? body.videoUrl.trim() : '';
    const rawFileName = typeof body.fileName === 'string' ? body.fileName.trim() : 'video.mp4';
    const initialTitle =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim()
        : rawFileName.replace(/\.[^.]+$/, '') || 'تلخيص فيديو';
    const outputLanguage: 'ar' | 'en' | 'mixed' =
      body.outputLanguage === 'ar' ||
      body.outputLanguage === 'en' ||
      body.outputLanguage === 'mixed'
        ? body.outputLanguage
        : 'mixed';
    const summaryLength: 'brief' | 'medium' | 'detailed' =
      body.summaryLength === 'brief' || body.summaryLength === 'detailed'
        ? body.summaryLength
        : 'medium';

    const sessionDir = sessionId ? getAudioSessionDir(sessionId) : null;
    if (!sessionDir && !videoUrl) {
      res.status(400).json({error: 'يرجى رفع ملف فيديو أو إدخال رابط فيديو للتلخيص.'});
      return;
    }

    const workDir =
      sessionDir || path.join(os.tmpdir(), `eha-audio-vs-${crypto.randomUUID().slice(0, 12)}`);

    const job = await createBackgroundJob({
      userId: user.id,
      toolKey: 'video_summary',
      title: initialTitle,
      progressLabel: 'جاري تجهيز الفيديو واستخراج الصوت لتلخيصه...',
    });

    void runQueuedMediaJob(async () => {
      const makeWaitNotifier = (baseLabel: string): TransientRetryOptions => ({
        backgroundWaitOn429: true,
        onWait: () => {
          void updateBackgroundJob(job.id, user.id, {
            progressLabel: `${baseLabel} · جاري متابعة المعالجة...`,
          }).catch(() => {});
        },
      });

      const langInstruction =
        outputLanguage === 'en'
          ? 'Write ALL fields strictly in clear, fluent, structured English.'
          : outputLanguage === 'ar'
          ? 'اكتب التلخيص بالكامل باللغة العربية الفصحى الواضحة والسلسة.'
          : 'اكتب الشرح والتلخيص باللغة العربية الواضحة المبسطة مع إبقاء المصطلحات العلمية والطبية والتقنية الدقيقة بالإنجليزية (عربي + إنجليزي / مكس).';

      const lengthInstruction =
        summaryLength === 'brief'
          ? 'طول التلخيص المطلوب: تلخيص قليل ومركّز (Executive Overview موجز + ٣ إلى ٤ محاور أساسية مركّزة في كل محور ٣ نقاط مختصرة + ٤ نقاط خلاصة).'
          : summaryLength === 'detailed'
          ? 'طول التلخيص المطلوب: تلخيص كثير ومفصّل وشامل لكل ما ورد في الفيديو الطويل (ملخص تنفيذي غني + ٨ إلى ١٢ محوراً مفصّلاً تغطي كامل الفيديو خطوة بخطوة + ٥ إلى ٧ نقاط تفصيلية في كل محور + جدول/تسلسل زمني لأبرز الفقرات + ٨–١٠ خلاصات ذهبية).'
          : 'طول التلخيص المطلوب: تلخيص وسط متوازن (ملخص تنفيذي واضح + ٥ إلى ٧ محاور متوازنة في كل محور ٤ نقاط واضحة + تسلسل زمني + ٥–٦ خلاصات رئيسية).';

      const videoSummarySchema = {
        type: Type.OBJECT,
        properties: {
          title: {type: Type.STRING},
          executiveSummary: {type: Type.STRING},
          chapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                heading: {type: Type.STRING},
                timestampHint: {type: Type.STRING},
                points: {type: Type.ARRAY, items: {type: Type.STRING}},
                keyTakeaway: {type: Type.STRING},
              },
              required: ['heading', 'timestampHint', 'points', 'keyTakeaway'],
            },
          },
          keyTakeaways: {type: Type.ARRAY, items: {type: Type.STRING}},
          estimatedDurationNote: {type: Type.STRING},
        },
        required: [
          'title',
          'executiveSummary',
          'chapters',
          'keyTakeaways',
          'estimatedDurationNote',
        ],
      };

      try {
        let title = initialTitle;
        let effectiveFileName = rawFileName;
        let fullTranscript = '';
        let singleShotSummary: Record<string, unknown> | null = null;
        const ai = createAiClient();

        if (!sessionDir && videoUrl) {
          await fs.mkdir(workDir, {recursive: true});
          const validUrl = await validateSafeExternalUrl(videoUrl);
          const ytId = extractYouTubeVideoId(validUrl.toString());

          if (ytId) {
            await updateBackgroundJob(job.id, user.id, {
              progress: 8,
              progressLabel: 'جاري فحص بيانات ونص فيديو يوتيوب...',
            });
            try {
              const oembedRes = await nodeHttpsFetch(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`
              );
              if (oembedRes.ok) {
                const info = (await oembedRes.json()) as {title?: string; author_name?: string};
                if (info.title && (initialTitle === 'video' || initialTitle === 'تلخيص فيديو')) {
                  title = info.title;
                }
              }
            } catch {
              // ignore oembed failure
            }

            try {
              const captionsData = await fetchYouTubeCaptionsTranscript(ytId);
              if (captionsData?.title && (initialTitle === 'video' || initialTitle === 'تلخيص فيديو')) {
                title = captionsData.title;
              }
              if (captionsData && captionsData.transcript.length >= 100) {
                fullTranscript = captionsData.transcript;
                await updateBackgroundJob(job.id, user.id, {
                  progress: 70,
                  progressLabel: 'تم استخراج نص الفيديو بالكامل بنجاح؛ جاري التلخيص...',
                  partialData: {
                    transcriptPreview: fullTranscript.slice(0, 1200),
                  },
                });
              }
            } catch {
              // fallback to audio stream or Gemini single-shot YouTube FileData
            }

            if (!fullTranscript) {
              let ytAudioDownloaded = false;
              const probe = await checkYouTubeStreamAvailable(ytId);
              if (probe.title && (initialTitle === 'video' || initialTitle === 'تلخيص فيديو')) {
                title = probe.title;
              }
              if (probe.available) {
                try {
                  await updateBackgroundJob(job.id, user.id, {
                    progress: 14,
                    progressLabel: 'جاري تحميل المسار الصوتي لفيديو يوتيوب لتفريغه...',
                  });
                  const {filePath} = await downloadYouTubeMediaToFile(ytId, 'audio', workDir);
                  const targetPath = path.join(workDir, 'source.mp3');
                  if (filePath !== targetPath) {
                    await fs.rename(filePath, targetPath);
                  }
                  effectiveFileName = 'source.mp3';
                  ytAudioDownloaded = true;
                } catch {
                  ytAudioDownloaded = false;
                }
              }

              // Tier 4: Single-Call YouTube Schema Summary + Timestamped Notes via fileData.fileUri (halves RPM usage!)
              if (!ytAudioDownloaded) {
                const canonicalYt = `https://www.youtube.com/watch?v=${ytId}`;
                await updateBackgroundJob(job.id, user.id, {
                  progress: 35,
                  progressLabel: 'جاري قراءة فيديو يوتيوب وتلخيصه بطلب واحد موفر للحدود...',
                });
                const ytSingleCallSchema = {
                  type: Type.OBJECT,
                  properties: {
                    ...videoSummarySchema.properties,
                    detailedOutlineNotes: {type: Type.STRING},
                  },
                  required: [
                    ...videoSummarySchema.required,
                    'detailedOutlineNotes',
                  ],
                };
                const ytInstructionPrompt = [
                  `Analyze and summarize this YouTube video directly in ONE complete response (Title hint: ${title}).`,
                  langInstruction,
                  lengthInstruction,
                  'Also populate "detailedOutlineNotes" with an ordered timestamped breakdown ([MM:SS] ...) covering every spoken topic and detail faithfully without inventing any facts.',
                ].join('\n\n');

                let ytParsed: Record<string, unknown> | null = null;
                let lastYtErr: unknown = null;
                try {
                  const ytDirectResp = await generateTextWithFallback(ai, {
                    contents: {
                      parts: [
                        {fileData: {fileUri: canonicalYt, mimeType: 'video/mp4'}},
                        {text: ytInstructionPrompt},
                      ],
                    },
                    systemInstruction:
                      'You watch and faithfully summarize the attached YouTube video in the requested language and detail level with zero fabrication.',
                    responseMimeType: 'application/json',
                    responseSchema: ytSingleCallSchema,
                    maxOutputTokens: summaryLength === 'detailed' ? 8192 : 6144,
                    retryOptions: makeWaitNotifier('تحليل وتلخيص فيديو يوتيوب'),
                  });
                  const raw = (ytDirectResp.text ?? '').trim();
                  if (raw) ytParsed = safeParseModelJson<Record<string, unknown>>(raw);
                } catch (fileUriErr) {
                  lastYtErr = fileUriErr;
                  console.warn('Gemini single-call fileUri YouTube failed, trying urlContext fallback:', fileUriErr);
                  try {
                    const urlCtxResp = await generateTextWithFallback(ai, {
                      contents: [
                        `Retrieve and faithfully summarize this public YouTube video URL: ${canonicalYt} (Title: ${title}).`,
                        langInstruction,
                        lengthInstruction,
                        'Populate "detailedOutlineNotes" with verifiable video details/timestamps. Never invent content.',
                      ].join('\n\n'),
                      systemInstruction:
                        'You extract accurate structured JSON summaries from public YouTube video URLs using URL context and web grounding without inventing facts.',
                      tools: [{urlContext: {}}, {googleSearch: {}}],
                      responseMimeType: 'application/json',
                      responseSchema: ytSingleCallSchema,
                      maxOutputTokens: summaryLength === 'detailed' ? 8192 : 6144,
                      retryOptions: makeWaitNotifier('جلب بيانات يوتيوب وصياغة الملخص'),
                    });
                    const rawCtx = (urlCtxResp.text ?? '').trim();
                    if (rawCtx) ytParsed = safeParseModelJson<Record<string, unknown>>(rawCtx);
                  } catch (ctxErr) {
                    lastYtErr = ctxErr;
                  }
                }

                if (!ytParsed || !ytParsed.executiveSummary) {
                  if (lastYtErr && isTransientGeminiError(lastYtErr)) throw lastYtErr;
                  throw new Error(
                    'تعذر قراءة محتوى فيديو يوتيوب (قد يكون الفيديو خاصاً أو محظوراً من الوصول العام). يمكنك تنزيله على جهازك ثم رفعه في تبويب «رفع ملف فيديو» للتلخيص الفوري.'
                  );
                }

                const outlineNotes =
                  typeof ytParsed.detailedOutlineNotes === 'string'
                    ? ytParsed.detailedOutlineNotes
                    : '';
                delete ytParsed.detailedOutlineNotes;
                fullTranscript = outlineNotes || String(ytParsed.executiveSummary || '');
                singleShotSummary = ytParsed;
              }
            }
          } else {
            await updateBackgroundJob(job.id, user.id, {
              progress: 4,
              progressLabel: 'جاري تحميل الفيديو من الرابط بأمان...',
            });
            let fetchUrl = validUrl.toString();
            const socialResolved = await resolveSocialPlatformMedia(fetchUrl);
            if (socialResolved?.title && (initialTitle === 'video' || initialTitle === 'تلخيص فيديو')) {
              title = socialResolved.title;
            }
            if (socialResolved?.videoUrl || socialResolved?.audioUrl) {
              fetchUrl = (await validateSafeExternalUrl(socialResolved.videoUrl || socialResolved.audioUrl!)).toString();
            }

            if (socialResolved?.isHls && socialResolved.videoUrl) {
              const sourcePath = path.join(workDir, 'source.mp4');
              effectiveFileName = 'source.mp4';
              await execFileAsync('ffmpeg', [
                '-y',
                '-user_agent',
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                '-i',
                fetchUrl,
                '-vn',
                '-c:a',
                'aac',
                sourcePath,
              ]);
            } else {
              let {response: dlRes, finalUrl} = await safeExternalFetch(fetchUrl);
              if (!dlRes.ok || !dlRes.body) {
                throw new Error(`تعذر تنزيل الفيديو من الرابط (HTTP ${dlRes.status}).`);
              }
              let cType = (dlRes.headers.get('content-type') || '').toLowerCase();
              if (cType.includes('text/html')) {
                const html = await dlRes.text();
                const ogVideo =
                  /<meta[^>]+(?:property|name)=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i.exec(html)?.[1] ||
                  /<(?:video|source)[^>]+src=["']([^"']+\.(?:mp4|webm|mov)[^"']*)["']/i.exec(html)?.[1] ||
                  /https?:\/\/[^"'\s<>\\]+\.(?:mp4|webm|mov)(?:\?[^"'\s<>\\]*)?/i.exec(html)?.[0];
                if (!ogVideo) {
                  throw new Error(
                    'هذه الصفحة لا تحتوي على ملف فيديو مباشر متاح للتلخيص. استخدم رابط يوتيوب أو TikTok أو Vimeo أو Dailymotion أو رابط MP4/WebM مباشر أو ارفع الملف من جهازك.'
                  );
                }
                const resolvedUrl = new URL(ogVideo.replace(/&amp;/g, '&'), finalUrl).toString();
                const second = await safeExternalFetch(resolvedUrl);
                if (!second.response.ok || !second.response.body) {
                  throw new Error('تعذر تحميل ملف الفيديو المستخرج من الصفحة.');
                }
                dlRes = second.response;
                finalUrl = second.finalUrl;
                cType = (dlRes.headers.get('content-type') || '').toLowerCase();
              }

              const ext = path.extname(new URL(finalUrl).pathname || '').replace(/[^a-zA-Z0-9.]/g, '') || '.mp4';
              effectiveFileName = `source${ext}`;
              const sourcePath = path.join(workDir, `source${ext}`);
              const fileHandle = await fs.open(sourcePath, 'w');
              try {
                const reader = dlRes.body!.getReader();
                let downloaded = 0;
                while (true) {
                  const {done, value} = await reader.read();
                  if (done) break;
                  if (value) {
                    downloaded += value.byteLength;
                    if (downloaded > MAX_REMOTE_MEDIA_BYTES) {
                      throw new Error('حجم الفيديو الخارجي كبير جداً للتحميل السريع عبر الرابط.');
                    }
                    await fileHandle.write(value);
                  }
                }
              } finally {
                await fileHandle.close();
              }
            }
          }
        }

        if (!fullTranscript && !singleShotSummary) {
          const {segments} = await splitAudioSessionOnDisk(workDir, effectiveFileName, 300);
          const pieceByIdx = new Array<string>(segments.length).fill('');
          let lastSegErr: unknown = null;

          await updateBackgroundJob(job.id, user.id, {
            progress: 12,
            progressLabel: `تم تقسيم الفيديو إلى ${segments.length} مقطعاً؛ جاري التفريغ الكامل...`,
            partialData: {completedSegments: 0, totalSegments: segments.length},
          });

          let doneSegs = 0;
          for (let b = 0; b < segments.length; b += 2) {
            if (b > 0) await new Promise((r) => setTimeout(r, 150));
            const batch = segments.slice(b, b + 2);
            await Promise.all(
              batch.map(async (seg, off) => {
                const idx = b + off;
                const segPath = path.join(workDir, seg.name);
                try {
                  const mp3Buf = await fs.readFile(segPath);
                  const prompt = buildTranscriptionPrompt(outputLanguage, seg.startSec);
                  const out = await transcribeInlineAudio(
                    ai,
                    mp3Buf.toString('base64'),
                    'audio/mpeg',
                    prompt,
                    makeWaitNotifier(`تفريغ المقطع ${idx + 1}/${segments.length}`)
                  );
                  pieceByIdx[idx] = (out || '').trim();
                } catch (segErr) {
                  lastSegErr = segErr;
                  pieceByIdx[idx] = '';
                } finally {
                  await fs.rm(segPath, {force: true}).catch(() => {});
                }
              })
            );
            doneSegs += batch.length;
            const pct = Math.min(72, Math.max(14, Math.round((doneSegs / segments.length) * 72)));
            await updateBackgroundJob(job.id, user.id, {
              progress: pct,
              progressLabel: `تم تفريغ ${doneSegs} من ${segments.length} مقطعاً من الفيديو...`,
              partialData: {
                transcriptPreview: pieceByIdx.filter(Boolean).join('\n\n').slice(-1500),
                completedSegments: doneSegs,
                totalSegments: segments.length,
              },
            });
          }

          fullTranscript = pieceByIdx.filter((p) => Boolean(p && p.trim())).join('\n\n').trim();
          if (!fullTranscript) {
            if (lastSegErr) throw lastSegErr;
            throw new Error('لم يُعثر على محتوى صوتي واضح في هذا الفيديو.');
          }
        }

        let parsed: Record<string, unknown>;
        if (singleShotSummary) {
          parsed = singleShotSummary;
        } else {
          let digestText = fullTranscript;
          if (fullTranscript.length > 36000) {
            await updateBackgroundJob(job.id, user.id, {
              progress: 78,
              progressLabel: 'جاري دمج وضغط محاور الفيديو الطويل بدون فقدان التفاصيل...',
            });
            const chunks: string[] = [];
            for (let pos = 0; pos < fullTranscript.length; pos += 30000) {
              chunks.push(fullTranscript.slice(pos, pos + 30000));
            }
            const condensed = new Array<string>(chunks.length).fill('');
            for (let b = 0; b < chunks.length; b += 3) {
              if (b > 0) await new Promise((r) => setTimeout(r, 120));
              const batch = chunks.slice(b, b + 3);
              await Promise.all(
                batch.map(async (chunkText, off) => {
                  const i = b + off;
                  const r = await generateTextWithFallback(ai, {
                    contents: `لخّص جميع النقاط والحقائق والخطوات الواردة في الجزء (${i + 1}/${chunks.length}) من تفريغ الفيديو التالي بدقة:\n\n${chunkText}`,
                    systemInstruction: 'أنت تلخص تفريغ فيديو طويل بدقة متناهية مع الحفاظ على الطوابع الزمنية والمفاهيم الأساسية.',
                    retryOptions: makeWaitNotifier(`دمج محور ${i + 1}/${chunks.length}`),
                    fastMode: true,
                  });
                  condensed[i] = (r.text ?? '').trim();
                })
              );
            }
            digestText = condensed.filter(Boolean).join('\n\n---\n\n');
          }

          await updateBackgroundJob(job.id, user.id, {
            progress: 86,
            progressLabel: 'جاري صياغة التلخيص النهائي حسب اللغة والطول المختار...',
          });

          const sumResp = await generateTextWithFallback(ai, {
            contents: [
              `عنوان الفيديو الفعلي: ${title}`,
              langInstruction,
              lengthInstruction,
              'تعليمات صارمة للمصداقية: لخّص فقط ما ورد حرفياً وفعلياً في النص المستخرج من الفيديو أدناه، ولا تخترع أي معلومات أو أمثلة غير مذكورة.',
              `\nالنص المستخرج من الفيديو:\n${digestText.slice(0, 56000)}`,
            ].join('\n\n'),
            systemInstruction:
              'أنت خبير تلخيص محاضرات وفيديوهات طويلة محترف. تنظم المحتوى الفعلي في محاور واضحة وطوابع زمنية دقيقة بناءً فقط على التفريغ المرفق بدون أي تلفيق أو إضافات خارجية.',
            responseMimeType: 'application/json',
            responseSchema: videoSummarySchema,
            maxOutputTokens: summaryLength === 'detailed' ? 8192 : 6144,
            retryOptions: makeWaitNotifier('صياغة التلخيص النهائي'),
          });

          parsed = safeParseModelJson<Record<string, unknown>>((sumResp.text ?? '{}').trim());
        }

        parsed.direction = outputLanguage === 'en' ? 'ltr' : 'rtl';
        parsed.outputLanguage = outputLanguage;
        parsed.summaryLength = summaryLength;

        await logUserActivity(user.id, 'video_summary', 'تلخيص الفيديو', title);

        await updateBackgroundJob(job.id, user.id, {
          status: 'completed',
          progress: 100,
          progressLabel: 'اكتمل تلخيص الفيديو بنجاح.',
          resultData: {
            summary: parsed,
            transcript: fullTranscript,
          },
        });
      } catch (err) {
        const mapped = mapGeminiError(err);
        await updateBackgroundJob(job.id, user.id, {
          status: 'failed',
          progressLabel: 'تعذر إكمال تلخيص الفيديو.',
          errorMessage:
            err instanceof Error && err.message && mapped.status === 500
              ? err.message
              : mapped.message,
        }).catch(() => {});
      } finally {
        await fs.rm(workDir, {recursive: true, force: true}).catch(() => {});
      }
    });

    res.status(202).json({job});
  });

  app.post('/api/jobs/save-snapshot', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      toolKey?: unknown;
      title?: unknown;
      resultData?: unknown;
    };
    const toolKey = typeof body.toolKey === 'string' ? body.toolKey.trim().slice(0, 48) : '';
    const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : toolKey;
    if (!toolKey || body.resultData === undefined) {
      res.status(400).json({error: 'بيانات السجل غير مكتملة.'});
      return;
    }
    const job = await createBackgroundJob({
      userId: user.id,
      toolKey,
      title,
      progressLabel: 'تم الحفظ في السجل بنجاح.',
    });
    await updateBackgroundJob(job.id, user.id, {
      status: 'completed',
      progress: 100,
      progressLabel: 'تم الحفظ في السجل بنجاح.',
      resultData: body.resultData,
    });
    const saved = await getBackgroundJob(job.id, user.id);
    res.status(201).json({job: saved || job});
  });

  app.get('/api/jobs', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const toolKey =
      typeof req.query.toolKey === 'string' && req.query.toolKey.trim()
        ? req.query.toolKey.trim()
        : typeof req.query.jobType === 'string' && req.query.jobType.trim()
        ? req.query.jobType.trim()
        : undefined;
    const limit = Math.min(120, Math.max(1, Number(req.query.limit) || 40));
    const jobs = await listBackgroundJobs(user.id, toolKey, limit);
    res.json({jobs});
  });

  app.get('/api/jobs/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const job = await getBackgroundJob(String(req.params.id || ''), user.id);
    if (!job) {
      res.status(404).json({error: 'المهمة غير موجودة.'});
      return;
    }
    res.json({job});
  });

  app.delete('/api/jobs/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    await deleteBackgroundJob(String(req.params.id || ''), user.id);
    res.json({ok: true});
  });

  // --- Shared Lectures Library ---
  app.get('/api/shared-lectures', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const lectures = (await listSharedLectures()).map((item) => ({
      ...item,
      mediaToken: signMediaToken(user.id, item.id),
    }));
    res.json({lectures});
  });

  app.post('/api/shared-lectures', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      title?: unknown;
      subject?: unknown;
      description?: unknown;
      fileName?: unknown;
      fileType?: unknown;
      fileBase64?: unknown;
    };

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : 'عام';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const fileName = typeof body.fileName === 'string' && body.fileName.trim() ? path.basename(body.fileName.trim()) : 'lecture.bin';
    const mimeType = typeof body.fileType === 'string' && body.fileType.trim() ? body.fileType.trim() : 'application/octet-stream';
    const rawB64 = typeof body.fileBase64 === 'string' ? body.fileBase64.replace(/^data:[^;]+;base64,/, '').trim() : '';

    if (!title || !rawB64) {
      res.status(400).json({error: 'يرجى تقديم عنوان المحاضرة والملف.'});
      return;
    }

    try {
      const buffer = Buffer.from(rawB64, 'base64');
      const item = await saveSharedLecture({
        title,
        subject,
        description,
        originalName: fileName,
        mimeType,
        buffer,
        uploaderId: user.id,
        uploaderName: user.name || user.email,
      });
      logUserActivity(user.id, 'upload_shared_lecture', `رفع محاضرة مشتركة: ${title}`);
      res.json({lecture: {...item, mediaToken: signMediaToken(user.id, item.id)}});
    } catch (err) {
      res.status(500).json({error: err instanceof Error ? err.message : 'تعذر حفظ المحاضرة.'});
    }
  });

  const getSharedChunkTempPath = (uploadId: string): string | null => {
    if (!/^[a-zA-Z0-9_-]{8,64}$/.test(uploadId)) return null;
    return path.join(os.tmpdir(), `eha-shared-chunk-${uploadId}.part`);
  };

  app.post(
    '/api/shared-lectures/upload-chunk',
    requireAuth,
    express.raw({type: 'application/octet-stream', limit: '100mb'}),
    async (req, res) => {
      try {
        const uploadId = String(req.query.uploadId || '');
        const tempPath = getSharedChunkTempPath(uploadId);
        if (!tempPath || !Buffer.isBuffer(req.body)) {
          res.status(400).json({error: 'معرّف الرفع أو البيانات غير صالحة.'});
          return;
        }
        await fs.appendFile(tempPath, req.body);
        res.json({ok: true, bytesWritten: req.body.length});
      } catch (err) {
        res.status(500).json({error: err instanceof Error ? err.message : 'تعذر حفظ جزء الملف.'});
      }
    }
  );

  app.post('/api/shared-lectures/complete', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const body = req.body as {
      uploadId?: unknown;
      title?: unknown;
      subject?: unknown;
      description?: unknown;
      fileName?: unknown;
      fileType?: unknown;
    };
    const uploadId = typeof body.uploadId === 'string' ? body.uploadId : '';
    const tempPath = getSharedChunkTempPath(uploadId);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const subject = typeof body.subject === 'string' && body.subject.trim() ? body.subject.trim() : 'عام';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const fileName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? path.basename(body.fileName.trim())
        : 'lecture.bin';
    const mimeType =
      typeof body.fileType === 'string' && body.fileType.trim()
        ? body.fileType.trim()
        : 'application/octet-stream';

    if (!tempPath || !title) {
      res.status(400).json({error: 'يرجى إدخال عنوان المحاضرة وبيانات الرفع.'});
      return;
    }
    try {
      const stat = await fs.stat(tempPath);
      const lecture = await saveSharedLectureFromFile({
        title,
        subject,
        description,
        originalName: fileName,
        mimeType,
        tempFilePath: tempPath,
        sizeBytes: stat.size,
        uploaderId: user.id,
        uploaderName: user.name || user.email,
      });
      logUserActivity(user.id, 'upload_shared_lecture', `رفع محاضرة مشتركة: ${title}`);
      res.status(201).json({
        lecture: {...lecture, mediaToken: signMediaToken(user.id, lecture.id)},
      });
    } catch (err) {
      await fs.rm(tempPath, {force: true}).catch(() => {});
      res.status(500).json({error: err instanceof Error ? err.message : 'تعذر حفظ المحاضرة.'});
    }
  });

  app.delete('/api/shared-lectures/upload-chunk/:uploadId', requireAuth, async (req, res) => {
    const tempPath = getSharedChunkTempPath(String(req.params.uploadId || ''));
    if (tempPath) {
      await fs.rm(tempPath, {force: true}).catch(() => {});
    }
    res.json({ok: true});
  });

  app.get('/api/shared-lectures/:id/download', async (req, res) => {
    const lectureId = String(req.params.id || '');
    const authHeader = req.headers.authorization || '';
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
    const cookies = parseCookies(req.headers.cookie);
    const sessionToken = (bearerMatch ? bearerMatch[1].trim() : '') || cookies[SESSION_COOKIE_NAME] || '';

    let authorizedUser: PublicUser | null = null;
    if (sessionToken) {
      const payload = verifyAuthToken(sessionToken);
      if (payload) {
        const found = await findUserById(payload.sub);
        if (found && isUserSubscriptionValid(found).valid) {
          authorizedUser = found;
        }
      }
    }

    if (!authorizedUser && typeof req.query.mt === 'string' && req.query.mt) {
      const mtPayload = verifyMediaToken(req.query.mt, lectureId);
      if (mtPayload) {
        const found = await findUserById(mtPayload.sub);
        if (found && isUserSubscriptionValid(found).valid) {
          authorizedUser = found;
        }
      }
    }

    if (!authorizedUser) {
      res.status(401).json({error: 'يرجى تسجيل الدخول للمتابعة.'});
      return;
    }

    const item = await getSharedLectureById(lectureId);
    if (!item) {
      res.status(404).json({error: 'المحاضرة غير موجودة.'});
      return;
    }
    const filePath = resolveSafeUploadPath(item.storedFilename);
    if (!filePath) {
      res.status(404).json({error: 'الملف غير موجود.'});
      return;
    }
    try {
      const stat = await fs.stat(filePath);
      const fileSize = stat.size;
      // The MIME type is supplied by the uploader. Never let a browser render an
      // uploaded HTML/XML/script/SVG file on the app origin (stored XSS): such
      // files are served as a download only.
      const declaredMime = String(item.mimeType || 'application/octet-stream').trim();
      const baseMime = declaredMime.split(';')[0].trim().toLowerCase();
      const isSvg = baseMime === 'image/svg+xml';
      const isActiveContent =
        /^(text\/(html|xml|javascript|ecmascript)|application\/(xhtml\+xml|xml|javascript|x-javascript|ecmascript)|multipart\/related|message\/rfc822)$/.test(
          baseMime
        ) ||
        (baseMime.endsWith('+xml') && !isSvg);
      const wantsInline = req.query.inline === '1' || req.query.inline === 'true';
      const isInline = wantsInline && !isActiveContent && !isSvg;
      const utf8Name = item.originalName;
      const asciiName = utf8Name.replace(/[^\w\-_.]/g, '_');
      res.setHeader(
        'Content-Disposition',
        `${isInline ? 'inline' : 'attachment'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(utf8Name)}`
      );
      res.setHeader('Content-Type', isActiveContent ? 'application/octet-stream' : declaredMime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');

      const rangeHeader = req.headers.range;
      if (rangeHeader && fileSize > 0) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
        if (match && (match[1] || match[2])) {
          // "bytes=-N" means the last N bytes, not bytes 0..N.
          const start = match[1]
            ? Number(match[1])
            : Math.max(0, fileSize - Number(match[2]));
          const end = match[1] && match[2]
            ? Math.min(fileSize - 1, Number(match[2]))
            : fileSize - 1;
          if (!Number.isNaN(start) && !Number.isNaN(end) && start <= end && start < fileSize) {
            const chunkSize = end - start + 1;
            res.status(206);
            res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
            res.setHeader('Content-Length', String(chunkSize));
            const stream = fsSync.createReadStream(filePath, {start, end});
            stream.on('error', () => {
              if (!res.headersSent) res.status(500).end();
              else res.end();
            });
            res.on('close', () => stream.destroy());
            stream.pipe(res);
            return;
          }
        }
      }

      res.setHeader('Content-Length', String(fileSize));
      const stream = fsSync.createReadStream(filePath);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      res.status(404).json({error: 'تعذر قراءة ملف المحاضرة.'});
    }
  });

  app.delete('/api/shared-lectures/:id', requireAuth, async (req, res) => {
    const user = (req as AuthedRequest).authUser!;
    const lectureId = String(req.params.id || '');
    try {
      const ok = await deleteSharedLecture(lectureId, user.id, user.role === 'admin');
      if (!ok) {
        res.status(404).json({error: 'المحاضرة غير موجودة.'});
        return;
      }
      await logUserActivity(user.id, 'delete_shared_lecture', `حذف محاضرة مشتركة ID: ${lectureId}`);
      res.json({ok: true});
    } catch (err) {
      res.status(403).json({error: err instanceof Error ? err.message : 'غير مسموح.'});
    }
  });

  const httpServer = http.createServer(app);
  httpServer.maxConnections = 2000;
  httpServer.requestTimeout = 0;
  httpServer.headersTimeout = 120000;
  httpServer.keepAliveTimeout = 65000;

  // Real-time WebSocket Server for Unlimited Group Meetings (WebRTC Signaling + Chat + Whiteboard Sync)
  interface MeetingPeerClient {
    peerId: string;
    userId: string;
    name: string;
    username: string | null;
    roomCode: string;
    micOn: boolean;
    camOn: boolean;
    screenOn: boolean;
    handRaised: boolean;
    ws: WebSocket;
  }
  const meetingRoomsMap = new Map<string, Map<string, MeetingPeerClient>>();
  const meetingBoardStateMap = new Map<string, unknown>();
  const meetingWss = new WebSocketServer({noServer: true});

  function broadcastToRoom(
    roomCode: string,
    payload: unknown,
    excludePeerId?: string
  ) {
    const peers = meetingRoomsMap.get(roomCode);
    if (!peers) return;
    const raw = JSON.stringify(payload);
    for (const [pid, client] of peers.entries()) {
      if (excludePeerId && pid === excludePeerId) continue;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(raw);
      }
    }
  }

  meetingWss.on(
    'connection',
    async (ws: WebSocket, _req: http.IncomingMessage, authUser: PublicUser, roomCode: string) => {
    const peerId = crypto.randomUUID();
    const roomKey = roomCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32) || 'EHA-STUDY';

    let peers = meetingRoomsMap.get(roomKey);
    if (!peers) {
      peers = new Map();
      meetingRoomsMap.set(roomKey, peers);
    }

    const me: MeetingPeerClient = {
      peerId,
      userId: authUser.id,
      name: authUser.name,
      username: authUser.username,
      roomCode: roomKey,
      micOn: true,
      camOn: true,
      screenOn: false,
      handRaised: false,
      ws,
    };

    const existingPeers = Array.from(peers.values()).map((p) => ({
      peerId: p.peerId,
      userId: p.userId,
      name: p.name,
      username: p.username,
      micOn: p.micOn,
      camOn: p.camOn,
      screenOn: p.screenOn,
      handRaised: p.handRaised,
    }));

    peers.set(peerId, me);

    ws.on('message', async (data: RawData) => {
      try {
        const msg = JSON.parse(String(data)) as Record<string, unknown>;
        const msgType = String(msg.type || '');
        const roomPeers = meetingRoomsMap.get(roomKey);
        if (!roomPeers) return;

        if (msgType === 'rtc:offer' || msgType === 'rtc:answer' || msgType === 'rtc:ice') {
          const targetPeerId = String(msg.targetPeerId || '');
          const target = roomPeers.get(targetPeerId);
          if (target && target.ws.readyState === WebSocket.OPEN) {
            target.ws.send(
              JSON.stringify({
                type: msgType,
                fromPeerId: peerId,
                fromName: me.name,
                sdp: msg.sdp,
                candidate: msg.candidate,
              })
            );
          }
        } else if (msgType === 'media:state') {
          if (typeof msg.micOn === 'boolean') me.micOn = msg.micOn;
          if (typeof msg.camOn === 'boolean') me.camOn = msg.camOn;
          if (typeof msg.screenOn === 'boolean') me.screenOn = msg.screenOn;
          if (typeof msg.handRaised === 'boolean') me.handRaised = msg.handRaised;
          broadcastToRoom(roomKey, {
            type: 'media:state',
            peerId,
            micOn: me.micOn,
            camOn: me.camOn,
            screenOn: me.screenOn,
            handRaised: me.handRaised,
          });
        } else if (msgType === 'board:sync') {
          if (msg.boardState !== undefined) {
            meetingBoardStateMap.set(roomKey, msg.boardState);
          }
          broadcastToRoom(
            roomKey,
            {
              type: 'board:sync',
              fromPeerId: peerId,
              fromName: me.name,
              boardState: msg.boardState,
            },
            peerId
          );
        } else if (msgType === 'chat:send') {
          const content = typeof msg.content === 'string' ? msg.content.trim() : '';
          if (!content) return;
          const saved = await saveMeetingMessage({
            roomCode: roomKey,
            userId: me.userId,
            senderName: me.name,
            senderUsername: me.username,
            content,
          });
          broadcastToRoom(roomKey, {
            type: 'chat:message',
            message: saved,
          });
        } else if (msgType === 'ping') {
          ws.send(JSON.stringify({type: 'pong'}));
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      const roomPeers = meetingRoomsMap.get(roomKey);
      if (roomPeers) {
        roomPeers.delete(peerId);
        if (roomPeers.size === 0) {
          meetingRoomsMap.delete(roomKey);
        } else {
          broadcastToRoom(roomKey, {type: 'peer:left', peerId});
        }
      }
    });

    try {
      await ensureMeetingRoom(roomKey, `غرفة ${roomKey}`, authUser.id);
      const historyMessages = await listMeetingMessages(roomKey);
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'room:state',
            myPeerId: peerId,
            roomCode: roomKey,
            peers: existingPeers,
            messages: historyMessages,
            boardState: meetingBoardStateMap.get(roomKey) || null,
          })
        );
      }
    } catch {
      // non-fatal initial room history load
    }

    // Notify existing peers
    broadcastToRoom(
      roomKey,
      {
        type: 'peer:joined',
        peer: {
          peerId: me.peerId,
          userId: me.userId,
          name: me.name,
          username: me.username,
          micOn: me.micOn,
          camOn: me.camOn,
          screenOn: me.screenOn,
          handRaised: me.handRaised,
        },
      },
      peerId
    );
  });

  meetingWss.on('error', (err) => {
    console.error('Meeting WebSocket server error:', err);
  });

  // Ensure unmatched /api/* routes ALWAYS return JSON and never fall through to SPA index.html
  app.use('/api', (_req, res) => {
    if (!res.headersSent) {
      res.status(404).json({error: 'المسار المطلوب غير موجود في الخادم.'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const viteReadyPromise = import('vite').then(({createServer: createViteServer}) =>
      createViteServer({
        server: {
          middlewareMode: true,
          ws: {server: httpServer},
        },
        appType: 'spa',
      })
    );
    viteReadyPromise.catch((err) => {
      console.error('Failed to start Vite middleware:', err);
    });
    app.use((req, res, next) => {
      void viteReadyPromise
        .then((vite) => {
          vite.middlewares(req, res, next);
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base === '.build-id'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.setHeader('Surrogate-Control', 'no-store');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      // A missing asset must be a real 404. Answering with index.html (HTML, status 200) makes the
      // browser fail with "Failed to load module script" and triggered endless reload loops.
      if (req.path.startsWith('/assets/') || /\.(?:js|mjs|css|map|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|json|wasm|mp3|mp4|webm)$/i.test(req.path)) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      if (!fsSync.existsSync(indexPath)) {
        res.status(503).send('جاري تجهيز ملفات المنصة، يرجى تحديث الصفحة بعد لحظات.');
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Surrogate-Control', 'no-store');
      // Link previews (WhatsApp/Telegram/Facebook) need an absolute image URL, so the page origin is
      // filled in per request. The host is validated so a forged Host header cannot inject markup.
      try {
        const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
        const proto = fwdProto === 'http' ? 'http' : 'https';
        const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
        const origin = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost) ? `${proto}://${rawHost}` : '';
        const html = fsSync.readFileSync(indexPath, 'utf8').split('%%EHA_ORIGIN%%').join(origin);
        res.type('html').send(html);
      } catch {
        res.sendFile(indexPath);
      }
    });
  }

  // Global Express error handler so malformed requests never drop the server process
  app.use(
    (
      err: Error & {status?: number; statusCode?: number},
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const status = err?.status || err?.statusCode || 500;
      console.error('Express route error:', err?.message || err);
      if (!res.headersSent) {
        res.status(status >= 400 && status < 600 ? status : 500).json({
          error: status === 413 ? 'حجم الطلب كبير جداً.' : 'حدث خطأ غير متوقع في الخادم.',
        });
      }
    }
  );

  httpServer.on('error', (err) => {
    console.error('HTTP server error:', err);
  });

  httpServer.on('upgrade', async (request, socket, head) => {
    const urlStr = request.url || '';
    if (!urlStr.startsWith('/ws/meeting')) {
      // In development Vite handles its own HMR socket. In production nothing
      // else listens, so close the socket instead of leaving it hanging open.
      if (process.env.NODE_ENV === 'production') {
        socket.destroy();
      }
      return;
    }
    try {
      const parsedUrl = new URL(urlStr, 'http://localhost');
      const tokenParam = parsedUrl.searchParams.get('token') || '';
      const cookies = parseCookies(request.headers.cookie);
      const token = tokenParam || cookies[SESSION_COOKIE_NAME] || '';
      const payload = token ? verifyAuthToken(token) : null;
      const user = payload ? await findUserById(payload.sub) : null;
      if (!user || !isUserSubscriptionValid(user).valid) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      const roomCode = parsedUrl.searchParams.get('room') || 'EHA-STUDY';
      meetingWss.handleUpgrade(request, socket, head, (ws) => {
        void meetingWss.emit('connection', ws, request, user, roomCode);
      });
    } catch {
      socket.destroy();
    }
  });

  void prepareYtDlp();
  setInterval(() => void prepareYtDlp(), 24 * 60 * 60_000).unref();
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`EHA server listening on http://0.0.0.0:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
