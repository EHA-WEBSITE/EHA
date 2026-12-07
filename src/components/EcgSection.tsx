import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Download,
  Heart,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Wind,
  Stethoscope,
} from 'lucide-react';
import { EhaBrandBadge } from './EhaBrandBadge';
import { ZeroStorageBar } from './ZeroStorageBar';
import { Auscultation3DStudio } from './Auscultation3DStudio';

type EcgRhythmId = 'sinus' | 'afib' | 'stemi' | 'vtach' | 'block';

interface RhythmInfo {
  id: EcgRhythmId;
  titleAr: string;
  titleEn: string;
  defaultHr: number;
  descriptionAr: string;
  findings: string[];
}

const RHYTHMS: RhythmInfo[] = [
  {
    id: 'sinus',
    titleAr: 'إيقاع الجيبي الطبيعي (Normal Sinus Rhythm)',
    titleEn: 'Normal Sinus Rhythm',
    defaultHr: 75,
    descriptionAr: 'معدل ضربات القلب بين ٦٠–١٠٠ نبضة/دقيقة مع موجة P تسبق كل مركب QRS وتكون إيجابية في Lead II.',
    findings: [
      'معدل القلب (HR): 75 bpm',
      'موجة P: منتظمة وموجبة في Lead II',
      'فترة PR: 0.12 - 0.20 ثانية (3-5 مربعات صغرى)',
      'مركب QRS: ضيق (< 0.12 ثانية)',
    ],
  },
  {
    id: 'afib',
    titleAr: 'الرجفان الأذيني (Atrial Fibrillation)',
    titleEn: 'Atrial Fibrillation',
    defaultHr: 110,
    descriptionAr: 'غياب موجات P الواضحة، واستبدالها بخط خطوط رجفانية غير منتظمة (Fibrillatory waves) مع استجابة بطينية غير منتظمة تماماً (Irregularly irregular).',
    findings: [
      'غياب موجات P تماماً',
      'خط خط الأساس متعرج (Baseline irregularity)',
      'إيقاع بطيني غير منتظم تماماً (Irregularly irregular QRS)',
    ],
  },
  {
    id: 'stemi',
    titleAr: 'احتشاء العضلة القلبية الحاد (STEMI - Anterior / Inferior)',
    titleEn: 'ST-Elevation Myocardial Infarction',
    defaultHr: 95,
    descriptionAr: 'ارتفاع قطاع ST (ST-Elevation) في الاتجاهات المتجاورة مع موجات Q مرضية وانقلاب موجة T، مما يدل على انسداد شرياني تاجي حاد.',
    findings: [
      'ارتفاع قطاع ST (ST Elevation > 2mm في Leads V1-V4 أو الـ Inferior)',
      'موجات Q عميقة مرضية (Pathological Q waves)',
      'انقلاب موجة T (T-wave inversion)',
    ],
  },
  {
    id: 'vtach',
    titleAr: 'تسرع القلب البطيني (Ventricular Tachycardia)',
    titleEn: 'Ventricular Tachycardia',
    defaultHr: 160,
    descriptionAr: 'مركبات QRS عريضة متسارعة (> 120 مللي ثانية) بدون موجات P، وهي حالة طارئة تهدد الحياة.',
    findings: [
      'معدل نبض سريع جداً (> 150 bpm)',
      'مركبات QRS عريضة وشاذة',
      'انفصال أذيني بطيني (AV dissociation)',
    ],
  },
  {
    id: 'block',
    titleAr: 'إحصار القلب تام الدرجة (Complete Heart Block - 3rd Degree)',
    titleEn: '3rd Degree AV Block',
    defaultHr: 42,
    descriptionAr: 'انفصال تام بين انقباض الأذينات والبطينات؛ موجات P تضرب بمعدل منتظم ومركبات QRS تضرب بمعدل بطيء مستقل.',
    findings: [
      'معدل أذيني منتظم (~80) ومعدل بطيني بطيء جداً (~40)',
      'انفصال تام بين موجات P ومركبات QRS (AV Dissociation)',
      'معدل ضربات قلب منخفض جداً يستدعي ناظم خطى (Pacemaker)',
    ],
  },
];

export function EcgSection() {
  const [activeMode, setActiveMode] = useState<'ecg' | 'heart3d' | 'lung3d'>('ecg');
  const [rhythm, setRhythm] = useState<EcgRhythmId>('sinus');
  const [heartRate, setHeartRate] = useState<number>(75);
  const [selectedLead, setSelectedLead] = useState<string>('Lead II');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [breathSoundEnabled, setBreathSoundEnabled] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [autoClear, setAutoClear] = useState<boolean>(false);

  const handleSwitchMode = (nextMode: 'ecg' | 'heart3d' | 'lung3d') => {
    if (nextMode !== 'ecg') {
      setSoundEnabled(false);
      setBreathSoundEnabled(false);
    }
    setActiveMode(nextMode);
  };

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioTimerRef = useRef<number | null>(null);
  const breathTimerRef = useRef<number | null>(null);
  const isPausedRef = useRef<boolean>(false);
  const heartRateRef = useRef<number>(75);
  const rhythmRef = useRef<EcgRhythmId>('sinus');

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    heartRateRef.current = heartRate;
  }, [heartRate]);

  useEffect(() => {
    rhythmRef.current = rhythm;
  }, [rhythm]);

  const currentRhythmObj = RHYTHMS.find((r) => r.id === rhythm) || RHYTHMS[0];

  useEffect(() => {
    setHeartRate(currentRhythmObj.defaultHr);
  }, [rhythm]);

  // Audio Synthesis for Heart Sounds (Lub-Dub)
  useEffect(() => {
    if (!soundEnabled) {
      if (audioTimerRef.current) {
        window.clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const intervalMs = Math.round(60000 / heartRate);

      const playBeats = () => {
        if (ctx.state !== 'running' || isPausedRef.current) return;

        // S1 (Lub) - Low frequency mitral/tricuspid closure
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(105, ctx.currentTime);
        osc1.frequency.exponentialRampToValueAtTime(55, ctx.currentTime + 0.09);
        gain1.gain.setValueAtTime(0.45, ctx.currentTime);
        gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start();
        osc1.stop(ctx.currentTime + 0.12);

        // S2 (Dub) - Aortic/Pulmonary closure ~220ms after S1
        setTimeout(() => {
          if (ctx.state !== 'running' || isPausedRef.current) return;
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(155, ctx.currentTime);
          osc2.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.07);
          gain2.gain.setValueAtTime(0.32, ctx.currentTime);
          gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.start();
          osc2.stop(ctx.currentTime + 0.09);
        }, Math.min(260, Math.round(intervalMs * 0.34)));
      };

      playBeats();
      audioTimerRef.current = window.setInterval(playBeats, intervalMs);

      return () => {
        if (audioTimerRef.current) {
          window.clearInterval(audioTimerRef.current);
          audioTimerRef.current = null;
        }
      };
    } catch {
      // Audio context error fallback
    }
  }, [soundEnabled, heartRate]);

  // Independent Physiological Respiratory Cycle (14 breaths/min: inspiration 1.6s + expiration 1.8s)
  useEffect(() => {
    if (!breathSoundEnabled) {
      if (breathTimerRef.current) {
        window.clearInterval(breathTimerRef.current);
        breathTimerRef.current = null;
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const playBreathCycle = () => {
        if (ctx.state !== 'running' || isPausedRef.current) return;
        const durationSec = 3.5;
        const bufferSize = Math.floor(ctx.sampleRate * durationSec);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        // Pinkish smoothed noise for soft vesicular breath sound
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.06) * 0.85;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(320, ctx.currentTime);
        filter.frequency.linearRampToValueAtTime(420, ctx.currentTime + 1.1);
        filter.frequency.linearRampToValueAtTime(250, ctx.currentTime + 3.2);
        filter.Q.value = 1.1;

        const gain = ctx.createGain();
        const now = ctx.currentTime;
        // Inspiration swell (0 -> 1.5s) then gentle expiration fade (1.5s -> 3.4s)
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.75);
        gain.gain.linearRampToValueAtTime(0.14, now + 1.55);
        gain.gain.linearRampToValueAtTime(0.08, now + 2.3);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 3.4);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now);
        source.stop(now + durationSec);
      };

      playBreathCycle();
      breathTimerRef.current = window.setInterval(playBreathCycle, 4200);

      return () => {
        if (breathTimerRef.current) {
          window.clearInterval(breathTimerRef.current);
          breathTimerRef.current = null;
        }
      };
    } catch {
      // ignore
    }
  }, [breathSoundEnabled]);

  // Canvas ECG Real-time Waveform Animation Loop (preserves trace across pause & resize)
  useEffect(() => {
    if (activeMode !== 'ecg') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    const width = canvas.parentElement?.clientWidth || 900;
    canvas.width = width;
    canvas.height = 360;

    const drawGrid = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const gridSize = 20;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 0.5;
      for (let x = 0; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += gridSize * 5) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize * 5) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    };

    const historyData: number[] = new Array(canvas.width).fill(canvas.height / 2);
    let phase = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;

      if (!isPausedRef.current) {
        const currentHr = heartRateRef.current;
        const currentRhythm = rhythmRef.current;
        phase += (currentHr / 60) * dtSec * 1.4;

        const centerY = canvas.height / 2;
        const cycle = phase % 1;
        let sampleY = centerY;

        if (currentRhythm === 'sinus') {
          if (cycle > 0.1 && cycle < 0.2) {
            sampleY = centerY - 15 * Math.sin((cycle - 0.1) * 10 * Math.PI);
          } else if (cycle > 0.3 && cycle < 0.33) {
            sampleY = centerY + 10;
          } else if (cycle >= 0.33 && cycle <= 0.38) {
            sampleY = centerY - 95 * Math.sin((cycle - 0.33) * 20 * Math.PI);
          } else if (cycle > 0.38 && cycle < 0.42) {
            sampleY = centerY + 25;
          } else if (cycle > 0.55 && cycle < 0.7) {
            sampleY = centerY - 25 * Math.sin((cycle - 0.55) * 6.66 * Math.PI);
          }
        } else if (currentRhythm === 'afib') {
          const fibrillate = (Math.random() - 0.5) * 9;
          if (cycle > 0.3 && cycle < 0.33) {
            sampleY = centerY + 8;
          } else if (cycle >= 0.33 && cycle <= 0.37) {
            sampleY = centerY - 78 * Math.sin((cycle - 0.33) * 25 * Math.PI) + fibrillate;
          } else if (cycle > 0.5 && cycle < 0.65) {
            sampleY = centerY - 18 * Math.sin((cycle - 0.5) * 6.6 * Math.PI) + fibrillate;
          } else {
            sampleY = centerY + fibrillate;
          }
        } else if (currentRhythm === 'stemi') {
          if (cycle > 0.31 && cycle < 0.34) {
            sampleY = centerY + 12;
          } else if (cycle >= 0.34 && cycle <= 0.39) {
            sampleY = centerY - 100 * Math.sin((cycle - 0.34) * 20 * Math.PI);
          } else if (cycle >= 0.39 && cycle <= 0.58) {
            sampleY = centerY - 45;
          } else if (cycle > 0.6 && cycle < 0.75) {
            sampleY = centerY + 28;
          }
        } else if (currentRhythm === 'vtach') {
          sampleY = centerY - 68 * Math.sin(cycle * 2 * Math.PI * 2.5);
        } else if (currentRhythm === 'block') {
          const pCycle = (phase * 1.65) % 1;
          if (pCycle > 0.1 && pCycle < 0.2) {
            sampleY = centerY - 18 * Math.sin((pCycle - 0.1) * 10 * Math.PI);
          }
          if (cycle > 0.35 && cycle < 0.42) {
            sampleY = centerY - 82 * Math.sin((cycle - 0.35) * 14 * Math.PI);
          }
        }

        historyData.push(sampleY);
        if (historyData.length > canvas.width) {
          historyData.shift();
        }
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawGrid();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      for (let i = 0; i < historyData.length; i++) {
        if (i === 0) ctx.moveTo(i, historyData[i]);
        else ctx.lineTo(i, historyData[i]);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = '#f87171';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(canvas.width - 28, 0);
      ctx.lineTo(canvas.width - 28, canvas.height);
      ctx.stroke();

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [activeMode]);

  const handleExportStrip = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `EHA-ECG-${rhythm}-${heartRate}bpm.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · جهاز تخطيط القلب ومختبر الفحص السماعي ثلاثي الأبعاد (Dynamic ECG & 3D Auscultation)
          </p>
          <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            تخطيط القلب السريري ومحطات أصوات القلب والتنفس 3D
          </h2>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            اختر بين شاشة تخطيط القلب ECG الدايناميكي أو محطة أصوات القلب 3D (S1, S2 والنفخات والارتجاع مع حركة السماعة) أو محطة أصوات التنفس والكراكل 3D (أمامي وخلفي).
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      {/* Top 3-Station Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-2">
        <button
          type="button"
          onClick={() => handleSwitchMode('ecg')}
          className={`inline-flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeMode === 'ecg'
              ? 'bg-[#9E7316] text-white shadow-sm'
              : 'text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#FFFDF6] dark:hover:bg-[#1E190E]'
          }`}
        >
          <Activity className="h-4 w-4" />
          <span>تخطيط القلب ECG المتحرك</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchMode('heart3d')}
          className={`inline-flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeMode === 'heart3d'
              ? 'bg-[#B91C1C] text-white shadow-sm'
              : 'text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#FFFDF6] dark:hover:bg-[#1E190E]'
          }`}
        >
          <Heart className="h-4 w-4" />
          <span>محطة أصوات القلب 3D (S1·S2·Murmurs)</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchMode('lung3d')}
          className={`inline-flex flex-1 min-w-[180px] items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeMode === 'lung3d'
              ? 'bg-[#0369A1] text-white shadow-sm'
              : 'text-[#5C4B24] dark:text-[#D4C59A] hover:bg-[#FFFDF6] dark:hover:bg-[#1E190E]'
          }`}
        >
          <Stethoscope className="h-4 w-4" />
          <span>محطة أصوات التنفس 3D (Crackles·Wheeze)</span>
        </button>
      </div>

      {activeMode === 'heart3d' && <Auscultation3DStudio station="heart" />}
      {activeMode === 'lung3d' && <Auscultation3DStudio station="lung" />}

      {activeMode === 'ecg' && (
        <>
          <ZeroStorageBar
            autoClearOnDownload={autoClear}
            onToggleAutoClear={setAutoClear}
            onClearNow={() => {}}
            hasData={false}
          />

          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* Left Controls */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-4">
          <div>
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-2">
              اختر نظم القلب (Cardiac Rhythm)
            </label>
            <div className="space-y-2">
              {RHYTHMS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRhythm(r.id)}
                  className={`w-full text-right rounded-lg border p-3 text-xs font-semibold transition-colors cursor-pointer ${
                    rhythm === r.id
                      ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-sm'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC]'
                  }`}
                >
                  <div className="font-bold">{r.titleAr}</div>
                  <div className="mt-0.5 text-[10px] opacity-90">{r.titleEn}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A]">
                معدل ضربات القلب: <span className="font-mono text-sm font-bold text-[#9E7316]">{heartRate} bpm</span>
              </label>
            </div>
            <input
              type="range"
              min={35}
              max={180}
              value={heartRate}
              onChange={(e) => setHeartRate(Number(e.target.value))}
              className="w-full accent-[#9E7316]"
            />
            <div className="flex justify-between text-[10px] text-[#6B5A32] dark:text-[#C5B488] tabular-nums mt-1">
              <span>35 بطيء (Brady)</span>
              <span>75 طبيعي</span>
              <span>180 سريع (Tachy)</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
              اتجاهات الفحص (ECG Leads)
            </label>
            <select
              value={selectedLead}
              onChange={(e) => setSelectedLead(e.target.value)}
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
            >
              {['Lead II', 'Lead I', 'Lead III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'].map((lead) => (
                <option key={lead} value={lead}>
                  {lead}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E5D9AD] dark:border-[#3A301A]">
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold cursor-pointer ${
                soundEnabled
                  ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span>{soundEnabled ? 'إيقاف صوت القلب (Lub-Dub)' : 'تشغيل صوت القلب (Lub-Dub)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setBreathSoundEnabled((b) => !b)}
              className={`flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold cursor-pointer ${
                breathSoundEnabled
                  ? 'border-[#1E40AF] bg-[#1E40AF] text-white'
                  : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC]'
              }`}
            >
              <Wind className="h-4 w-4" />
              <span>{breathSoundEnabled ? 'إيقاف صوت التنفس' : 'تشغيل أصوات التنفس'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer"
            >
              {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{isPaused ? 'استئناف الحركة' : 'إيقاف مؤقت للشاشة'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportStrip}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-4 py-2 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>حفظ شريط التخطيط PNG</span>
            </button>
          </div>
        </div>

        {/* Right Monitor & Findings */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border-4 border-[#334155] bg-[#0f172a] p-4 shadow-2xl relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334155] pb-3 text-xs font-semibold text-emerald-400">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 animate-pulse text-emerald-400" />
                <span className="font-mono text-sm tracking-wider">EHA MONITOR · {selectedLead}</span>
              </div>
              <div className="flex items-center gap-4 font-mono">
                <span>HR: {heartRate} bpm</span>
                <span>RHYTHM: {currentRhythmObj.titleEn}</span>
              </div>
            </div>

            <div className="my-4">
              <canvas ref={canvasRef} className="w-full rounded border border-[#1e293b] shadow-inner" style={{ height: '360px' }} />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-[#334155] pt-2">
              <span>Speed: 25 mm/s · Calibration: 10 mm/mV</span>
              <span>EHA Clinical ECG Suite</span>
            </div>
          </div>

          {/* Clinical Interpretation Card */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              التقرير السريري والتشخيص المعياري
            </h3>
            <p className="text-sm text-[#5C4B24] dark:text-[#D4C59A] leading-relaxed">
              {currentRhythmObj.descriptionAr}
            </p>
            <div>
              <h4 className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] mb-2">
                أهم العلامات في المخطط (Diagnostic Criteria):
              </h4>
              <ul className="space-y-1.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]">
                {currentRhythmObj.findings.map((f, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#9E7316]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
