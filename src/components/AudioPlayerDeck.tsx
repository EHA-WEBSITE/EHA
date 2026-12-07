import {useEffect, useRef, useState} from 'react';
import {Download, Pause, Play, RefreshCw, RotateCcw, Volume2} from 'lucide-react';

export type ExportFormat = 'wav' | 'mp3' | 'mp4';

export interface GeneratedTake {
  id: string;
  title: string;
  dialectLabel: string;
  genderLabel: string;
  voiceTitle: string;
  styleLabel: string;
  audioUrl: string;
  audioBase64: string;
  mimeType: string;
  createdAt: string;
  durationSec: number;
}

interface AudioPlayerDeckProps {
  activeTake: GeneratedTake | null;
  isGenerating: boolean;
  errorMessage: string | null;
  exportingKey: string | null;
  onExportTake: (take: GeneratedTake, format: ExportFormat) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AudioPlayerDeck({
  activeTake,
  isGenerating,
  errorMessage,
  exportingKey,
  onExportTake,
}: AudioPlayerDeckProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [peaks, setPeaks] = useState<number[]>([]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(activeTake?.durationSec || 0);

    if (!activeTake) {
      setPeaks([]);
      return;
    }

    let cancelled = false;

    const decodePeaks = async () => {
      try {
        const res = await fetch(activeTake.audioUrl);
        const arrayBuffer = await res.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as {webkitAudioContext: typeof AudioContext})
            .webkitAudioContext;
        const ctx = new AudioCtx();
        const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
        if (cancelled) {
          await ctx.close();
          return;
        }
        setDuration(audioBuffer.duration);
        const channelData = audioBuffer.getChannelData(0);
        const barCount = 72;
        const step = Math.max(1, Math.floor(channelData.length / barCount));
        const computed: number[] = [];

        for (let i = 0; i < barCount; i++) {
          let maxVal = 0;
          const start = i * step;
          const end = Math.min(channelData.length, start + step);
          for (let j = start; j < end; j++) {
            const abs = Math.abs(channelData[j]);
            if (abs > maxVal) maxVal = abs;
          }
          computed.push(Math.max(0.08, Math.min(1, maxVal)));
        }
        setPeaks(computed);
        await ctx.close();
      } catch {
        setPeaks(Array.from({length: 72}, (_, i) => 0.25 + ((i * 19) % 55) / 100));
      }
    };

    decodePeaks();

    return () => {
      cancelled = true;
    };
  }, [activeTake]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    if (peaks.length === 0) return;

    const barWidth = width / peaks.length;
    const gap = Math.max(1.5, barWidth * 0.3);
    const drawnWidth = Math.max(2, barWidth - gap);
    const progressRatio = duration > 0 ? currentTime / duration : 0;

    peaks.forEach((peak, idx) => {
      const rtlIndex = peaks.length - 1 - idx;
      const barRatio = rtlIndex / peaks.length;
      const isPlayed = barRatio <= progressRatio;

      const barHeight = Math.max(4, peak * (height - 10));
      const x = idx * barWidth + gap / 2;
      const y = (height - barHeight) / 2;

      ctx.fillStyle = isPlayed ? '#FBBF24' : '#4B3E22';
      ctx.beginPath();
      ctx.roundRect(x, y, drawnWidth, barHeight, 2);
      ctx.fill();
    });
  }, [peaks, currentTime, duration]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleRestart = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setCurrentTime(0);
  };

  const handleCanvasSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const audio = audioRef.current;
    const canvas = canvasRef.current;
    if (!audio || !canvas || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratioFromRight = 1 - Math.max(0, Math.min(1, clickX / rect.width));
    const targetTime = ratioFromRight * duration;
    audio.currentTime = targetTime;
    setCurrentTime(targetTime);
  };

  return (
    <div className="rounded-xl bg-[#241C0B] dark:bg-[#1E190E] p-5 sm:p-6 text-[#FAF3DC] border border-[#4B3E22]">
      {activeTake && (
        <audio
          ref={audioRef}
          src={activeTake.audioUrl}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3A301A] pb-4">
        <div className="flex items-center gap-2.5">
          <Volume2 className="h-4 w-4 text-[#FBBF24]" />
          <span className="text-xs font-medium text-[#D4C59A]">
            {isGenerating
              ? 'جاري تسجيل التعليق الصوتي...'
              : activeTake
              ? `${activeTake.dialectLabel} · ${activeTake.genderLabel} · ${activeTake.voiceTitle} · ${activeTake.styleLabel}`
              : 'مشغّل المعاينة الصوتية · جاهز للتسجيل'}
          </span>
        </div>

        <span className="font-mono text-xs text-[#E5D9AD] tabular-nums" dir="ltr">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>

      {/* Error State */}
      {errorMessage && !isGenerating && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[#7F1D1D] bg-[#450A0A]/60 p-4 text-sm text-[#FECACA]"
        >
          {errorMessage}
        </div>
      )}

      {/* Waveform / Loading State */}
      <div className="mt-5">
        {isGenerating ? (
          <div className="flex h-20 flex-col items-center justify-center gap-2 rounded-lg bg-[#161209]/70 border border-[#3A301A]">
            <div className="flex items-end gap-1.5 h-7">
              {[18, 28, 14, 26, 20, 28, 16, 24].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5 rounded-full bg-[#FBBF24]/80"
                  style={{height: `${h}px`}}
                />
              ))}
            </div>
            <p className="text-xs text-[#D4C59A]">
              يتم الآن تسجيل التعليق الصوتي باللهجة المختارة...
            </p>
          </div>
        ) : activeTake ? (
          <canvas
            ref={canvasRef}
            onClick={handleCanvasSeek}
            aria-label="الموجة الصوتية للتعليق — اضغط للتقديم أو الترجيع"
            className="h-20 w-full cursor-pointer rounded-lg bg-[#161209]/60 px-2"
          />
        ) : (
          <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-[#4B3E22] bg-[#161209]/40 px-4 text-center">
            <p className="text-xs sm:text-sm text-[#D4C59A]">
              اختر اللهجة وجنس القارئ واضغط «توليد التعليق الصوتي» لسماع النتيجة وتحميلها بصيغة WAV أو MP3 أو MP4.
            </p>
          </div>
        )}
      </div>

      {/* Transport & Multi-Format Export Controls */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={togglePlay}
            disabled={!activeTake || isGenerating}
            className="inline-flex items-center gap-2 rounded-lg bg-[#9E7316] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#825D10] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4" />
                <span>إيقاف مؤقت</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                <span>تشغيل الصوت</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            disabled={!activeTake || isGenerating}
            aria-label="إعادة التشغيل من البداية"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#334155] bg-[#1E293B] text-[#E2E8F0] transition-colors hover:bg-[#334155] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <div
            className="inline-flex items-center rounded-lg border border-[#334155] bg-[#1E293B] p-0.5"
            role="group"
            aria-label="سرعة التشغيل"
          >
            {[0.85, 1, 1.15].map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={!activeTake || isGenerating}
                onClick={() => setPlaybackRate(rate)}
                className={`rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors tabular-nums cursor-pointer disabled:opacity-40 ${
                  playbackRate === rate
                    ? 'bg-[#334155] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>
        </div>

        {activeTake && !isGenerating && (
          <div className="flex flex-wrap items-center gap-2">
            {(['wav', 'mp3', 'mp4'] as ExportFormat[]).map((fmt) => {
              const isLoading = exportingKey === `${activeTake.id}-${fmt}`;
              return (
                <button
                  key={fmt}
                  type="button"
                  disabled={Boolean(exportingKey)}
                  onClick={() => onExportTake(activeTake, fmt)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1E293B] px-3.5 py-2 text-xs sm:text-sm font-medium text-[#F8FAFC] transition-colors hover:bg-[#334155] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  {isLoading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#60A5FA]" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-[#60A5FA]" />
                  )}
                  <span>{isLoading ? 'جاري التحويل...' : `تحميل ${fmt.toUpperCase()}`}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
