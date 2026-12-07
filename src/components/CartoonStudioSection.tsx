import {useEffect, useRef, useState} from 'react';
import {
  Check,
  Clapperboard,
  Download,
  FileUp,
  Film,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {DIALECTS, DialectId, LANGUAGES, LanguageId} from '../data/voicePresets';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {getCrestCornerStampDataUrl, isExportBrandingHidden} from '../utils/crestBrand';
import {buildExportFilename} from '../utils/documentExporters';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
import {EncodedImagePayload, readImageFileAsPayload} from '../utils/imageFileHelper';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchLatestServerJobs,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';

interface CartoonCharacter {
  name: string;
  role: string;
  gender: string;
}

interface CartoonScene {
  sceneNumber: number;
  title: string;
  speakerName: string;
  speakerGender: 'male' | 'female';
  dialogue: string;
  subtitleText: string;
  cameraMotion: 'zoom_in' | 'pan_right' | 'pan_left' | 'zoom_out';
  svgScene: string;
}

interface CartoonProject {
  movieTitle: string;
  tagline: string;
  direction: 'rtl' | 'ltr';
  characters: CartoonCharacter[];
  scenes: CartoonScene[];
}

const CARTOON_STYLES = [
  {id: 'kids_2d', label: 'كارتون 2D ممتع', desc: 'شخصيات ملونة ومحببة للطلاب والأطفال'},
  {id: 'anime_edu', label: 'أنمي تعليمي', desc: 'أسلوب أنمي حيوي مع لوحات ومؤثرات'},
  {id: 'medical_toon', label: 'كارتون طبي مرح', desc: 'أعضاء وخلايا كارتونية تشرح الجسم ببساطة'},
  {id: 'science_adventure', label: 'مغامرات علمية', desc: 'مختبر واكتشاف وقصص علمية مشوّقة'},
];

async function renderCartoonScenePngBase64(
  scene: CartoonScene,
  movieTitle: string,
  direction: 'rtl' | 'ltr'
): Promise<string> {
  const w = 1920;
  const h = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Soft warm background base
  ctx.fillStyle = '#FCF8E8';
  ctx.fillRect(0, 0, w, h);

  // Render SVG scene if present
  if (scene.svgScene) {
    const svgBlob = new Blob([scene.svgScene], {type: 'image/svg+xml;charset=utf-8'});
    const svgUrl = URL.createObjectURL(svgBlob);
    try {
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => resolve(null);
        i.src = svgUrl;
      });
      if (img) {
        ctx.drawImage(img, 0, 0, w, h);
      }
    } finally {
      URL.revokeObjectURL(svgUrl);
    }
  }

  // Bottom cinema subtitle & speaker ribbon
  const barH = 160;
  ctx.fillStyle = 'rgba(22, 18, 9, 0.84)';
  ctx.fillRect(0, h - barH, w, barH);
  ctx.fillStyle = '#FBBF24';
  ctx.fillRect(0, h - barH, w, 6);

  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  ctx.textAlign = direction === 'ltr' ? 'left' : 'right';
  const textX = direction === 'ltr' ? 60 : w - 60;
  ctx.fillStyle = '#FDE68A';
  ctx.font = '700 32px "Cairo", "Amiri", sans-serif';
  ctx.fillText(`${scene.speakerName} — ${scene.title}`, textX, h - 108);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 34px "Cairo", sans-serif';
  const sub = scene.subtitleText || scene.dialogue.slice(0, 110);
  ctx.fillText(sub.slice(0, 95), textX, h - 52);

  // Subtle top-left title pill & top-right EHA transparent crest stamp
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255, 253, 246, 0.90)';
  ctx.fillRect(32, 26, Math.min(720, movieTitle.length * 20 + 64), 56);
  ctx.fillStyle = '#7D5A0E';
  ctx.font = '700 26px "Cairo", sans-serif';
  ctx.fillText(movieTitle.slice(0, 42), 52, 63);

  if (!isExportBrandingHidden()) {
    const stampUrl = await getCrestCornerStampDataUrl('light');
    if (stampUrl) {
      const stampImg = await new Promise<HTMLImageElement | null>((resolve) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => resolve(null);
        i.src = stampUrl;
      });
      if (stampImg) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 253, 246, 0.88)';
        ctx.fillRect(w - 160, 22, 134, 144);
        ctx.drawImage(stampImg, w - 154, 28, 122, 132);
        ctx.restore();
      }
    }
  }

  return canvas.toDataURL('image/png');
}

interface CartoonDraftState {
  topic: string;
  style: string;
  ageGroup: 'kids' | 'teens' | 'uni';
  sceneCount: number;
  language: LanguageId;
  dialect: DialectId;
  project: CartoonProject | null;
  activeJobId: string | null;
}

const CARTOON_DRAFT_KEY = 'cartoon_v1';

export function CartoonStudioSection() {
  const docInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const movieUrlsRef = useRef<string[]>([]);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [topic, setTopic] = useState(
    'مغامرة كريات الدم البيضاء والحمراء داخل جسم الإنسان: كيف يدافع جهاز المناعة عن الجسم ضد الفيروسات بطريقة ممتعة ومبسطة'
  );
  const [style, setStyle] = useState<string>('medical_toon');
  const [ageGroup, setAgeGroup] = useState<'kids' | 'teens' | 'uni'>('teens');
  const [sceneCount, setSceneCount] = useState<number>(4);
  const [language, setLanguage] = useState<LanguageId>('ar');
  const [dialect, setDialect] = useState<DialectId>('iraqi');

  const [uploadedDocMeta, setUploadedDocMeta] = useState<{name: string; pages: number} | null>(null);
  const [uploadedImages, setUploadedImages] = useState<EncodedImagePayload[]>([]);
  const [isReadingFile, setIsReadingFile] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [project, setProject] = useState<CartoonProject | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoClear, setAutoClear] = useState(false);
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const startPollingCartoon = (jobId: string) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsGenerating(true);
    setProgressText('جاري تأليف السيناريو ورسم شخصيات ومشاهد الكارتون...');

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {cartoon?: CartoonProject}>(jobId);
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.cartoon) {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setProgressText('');
        setHistoryRefreshTick((t) => t + 1);
        setProject(job.resultData.cartoon);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setProgressText('');
        setErrorMessage(job.errorMessage || 'تعذر توليد فيلم الكارتون التعليمي.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<CartoonDraftState>(CARTOON_DRAFT_KEY);
    if (draft) {
      if (typeof draft.topic === 'string') setTopic(draft.topic);
      if (draft.style) setStyle(draft.style);
      if (draft.ageGroup) setAgeGroup(draft.ageGroup);
      if (typeof draft.sceneCount === 'number') setSceneCount(draft.sceneCount);
      if (draft.language) setLanguage(draft.language);
      if (draft.dialect) setDialect(draft.dialect);
      if (draft.project) setProject(draft.project);
      if (draft.activeJobId) {
        startPollingCartoon(draft.activeJobId);
      }
    } else {
      void (async () => {
        const jobs = await fetchLatestServerJobs<unknown, {cartoon?: CartoonProject}>(
          'cartoon',
          1
        );
        const latest = jobs[0];
        if (!latest) return;
        if (latest.status === 'running' || latest.status === 'pending') {
          startPollingCartoon(latest.id);
        } else if (
          latest.status === 'completed' &&
          latest.resultData?.cartoon &&
          !project
        ) {
          setProject(latest.resultData.cartoon);
        }
      })();
    }
    hydratedRef.current = true;
    const urls = movieUrlsRef.current;
    return () => {
      stopPolling();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<CartoonDraftState>(CARTOON_DRAFT_KEY, {
      topic,
      style,
      ageGroup,
      sceneCount,
      language,
      dialect,
      project,
      activeJobId,
    });
  }, [topic, style, ageGroup, sceneCount, language, dialect, project, activeJobId]);

  const clearMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsGenerating(false);
    movieUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    movieUrlsRef.current = [];
    setVideoUrl(null);
    setProject(null);
    setUploadedDocMeta(null);
    setUploadedImages([]);
    setProgressText('');
    clearLocalDraft(CARTOON_DRAFT_KEY);
    if (notice) setClearedNotice(notice);
  };

  const handleUploadDoc = async (file: File | undefined) => {
    if (!file) return;
    if (file.type.startsWith('image/')) {
      return handleUploadImage(file);
    }
    setIsReadingFile(true);
    setErrorMessage(null);
    try {
      const res = await extractTextFromLargeFile(file);
      setTopic(res.text);
      setUploadedDocMeta({name: file.name, pages: res.pageOrSlideCount});
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الملف.');
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleUploadImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const payload = await readImageFileAsPayload(file);
      setUploadedImages((prev) => [...prev.slice(0, 2), payload]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    }
  };

  const handleGenerateStoryboard = async () => {
    if (!topic.trim() && uploadedImages.length === 0) {
      setErrorMessage('اكتب موضوع الكارتون التعليمي أو ارفع ملفاً أولاً.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setClearedNotice(null);
    setVideoUrl(null);
    setProgressText('جاري تأليف السيناريو ورسم شخصيات ومشاهد الكارتون...');

    try {
      const titleHint =
        uploadedDocMeta?.name.replace(/\.[^.]+$/, '') ||
        topic.trim().slice(0, 55) ||
        'فيلم كارتون تعليمي';

      const job = await startServerBackgroundJob('cartoon', titleHint, {
        topic: topic.trim(),
        style,
        ageGroup,
        language,
        dialect,
        sceneCount,
        images: uploadedImages.map((img) => ({base64: img.base64, mimeType: img.mimeType})),
      });

      startPollingCartoon(job.id);
    } catch (err) {
      setIsGenerating(false);
      setProgressText('');
      setErrorMessage(err instanceof Error ? err.message : 'حدث خطأ أثناء توليد الكارتون.');
    }
  };

  const handleUpdateScene = (idx: number, field: 'title' | 'dialogue', val: string) => {
    setProject((prev) =>
      prev
        ? {
            ...prev,
            scenes: prev.scenes.map((sc, i) => (i === idx ? {...sc, [field]: val} : sc)),
          }
        : null
    );
  };

  const handleRenderCartoonMovie = async () => {
    if (!project || project.scenes.length === 0) return;

    setIsRendering(true);
    setErrorMessage(null);
    setClearedNotice(null);

    try {
      const scenesPayload: Array<{
        imageBase64: string;
        audioBase64: string;
        cameraMotion: string;
      }> = [];

      for (let i = 0; i < project.scenes.length; i++) {
        const sc = project.scenes[i];
        setProgressText(
          `جاري رسم إطار المشهد ${i + 1} من ${project.scenes.length} وتسجيل صوت (${sc.speakerName})...`
        );

        const imageBase64 = await renderCartoonScenePngBase64(
          sc,
          project.movieTitle,
          project.direction
        );

        const isFemale = sc.speakerGender === 'female';
        const voiceName = isFemale ? 'Kore' : 'Puck';
        const ttsRes = await apiFetch('/api/tts', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            text: sc.dialogue || sc.title,
            voiceName,
            language,
            dialect,
            gender: isFemale ? 'female' : 'male',
            personaStyle: isFemale
              ? 'Expressive lively female cartoon character voice actor, warm and joyful'
              : 'Expressive animated male cartoon character voice actor, playful and clear',
            deliveryStyle:
              'Animated storytelling cartoon voice acting with enthusiastic pacing and clear diction',
          }),
        });

        const ttsData = await safeReadJson<{
          audioBase64?: string;
          error?: string;
        }>(ttsRes);
        if (!ttsRes.ok || !ttsData.audioBase64) {
          throw new Error(ttsData.error || `تعذر تسجيل صوت المشهد ${i + 1}.`);
        }

        scenesPayload.push({
          imageBase64,
          audioBase64: ttsData.audioBase64,
          cameraMotion: sc.cameraMotion,
        });
      }

      setProgressText('جاري تحريك المشاهد ودمج الفيلم الكارتوني بصيغة Full HD 1080p MP4...');

      const renderRes = await apiFetch('/api/cartoon/render-mp4', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({scenes: scenesPayload, title: project.movieTitle}),
      });

      if (!renderRes.ok) {
        const errData = await safeReadJson<{error?: string}>(renderRes).catch(() => ({error: undefined}));
        throw new Error(errData.error || 'تعذر إنتاج فيلم الكارتون MP4.');
      }

      const blob = await renderRes.blob();
      const url = URL.createObjectURL(blob);
      movieUrlsRef.current.push(url);
      setVideoUrl(url);
      setProgressText('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء إنتاج فيلم الكارتون.'
      );
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-6">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · أدوات الإنتاج والتلخيص · أفلام الكارتون التعليمية المتحركة
          </p>
          <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            توليد أفلام كارتون تعليمية ناطقة (MP4)
          </h1>
          <p className="mt-2 max-w-3xl text-sm sm:text-base text-[#5C4B24] dark:text-[#D4C59A]">
            حوّل أي درس أو موضوع طبي أو علمي أو ملف PDF إلى فيلم كارتون تعليمي بشخصيات متكررة وحوار ملوّن وحركة كاميرا مع صوت وتعليق عربي أو أجنبي.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={() =>
          clearMemory('تم مسح مشاهد وفيلم الكارتون من الذاكرة المؤقتة.')
        }
        hasData={Boolean(project || videoUrl)}
      />

      {clearedNotice && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {clearedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#C7AC68] dark:border-[#6B5A32] bg-[#FCF8E8] dark:bg-[#161209] p-3">
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.pptx,.txt,.md,image/*"
              onChange={(e) => handleUploadDoc(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleUploadImage(e.target.files?.[0])}
              className="hidden"
            />
            <span className="text-xs font-medium text-[#5C4B24] dark:text-[#D4C59A]">
              يمكنك كتابة الفكرة أو رفع ملزمة PDF / PPTX لتحويلها إلى قصة كارتونية
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isReadingFile}
                onClick={() => docInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{isReadingFile ? 'جاري الاستخراج...' : 'رفع PDF / PPTX'}</span>
              </button>
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-1.5 text-xs font-semibold text-[#2E6B3E] dark:text-[#6EE7B7] cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>إرفاق صورة</span>
              </button>
            </div>
          </div>

          {uploadedDocMeta && (
            <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-3 py-1.5 text-xs text-[#065F46] dark:text-[#6EE7B7] flex items-center justify-between">
              <span>
                {uploadedDocMeta.name} ({uploadedDocMeta.pages} صفحة)
              </span>
              <Check className="h-4 w-4" />
            </div>
          )}

          {uploadedImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {uploadedImages.map((img, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] p-1 bg-[#FCF8E8] dark:bg-[#161209]"
                >
                  <img src={img.dataUrl} alt={img.name} className="h-8 w-8 rounded object-cover" />
                  <button
                    type="button"
                    onClick={() => setUploadedImages((p) => p.filter((_, i) => i !== idx))}
                    className="text-[#991B1B] p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label
              htmlFor="cartoon-topic"
              className="block text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC] mb-1.5"
            >
              قصة أو موضوع فيلم الكارتون التعليمي
            </label>
            <textarea
              id="cartoon-topic"
              rows={4}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="مثال: رحلة الطعام داخل الجهاز الهضمي، أو قصة تعلم أزمنة الإنكليزي مع شخصيتين كارتونيتين..."
              className="w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-3.5 text-sm sm:text-base text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={isGenerating || isRendering}
            onClick={handleGenerateStoryboard}
            className="inline-flex items-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري تأليف ورسم مشاهد الكارتون...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>توليد قصة ومشاهد الكارتون</span>
              </>
            )}
          </button>
        </div>

        <aside className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] mb-2">
              ١. أسلوب الكارتون
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {CARTOON_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyle(st.id)}
                  className={`rounded-lg border p-2.5 text-right cursor-pointer ${
                    style === st.id
                      ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FDE68A]'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                  }`}
                >
                  <div className="text-xs font-bold">{st.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-85">{st.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                الفئة العمرية
              </label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value as 'kids' | 'teens' | 'uni')}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
              >
                <option value="kids">أطفال (مبسط وممتع)</option>
                <option value="teens">طلبة ومدارس</option>
                <option value="uni">جامعي وطبي</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                عدد المشاهد
              </label>
              <select
                value={sceneCount}
                onChange={(e) => setSceneCount(Number(e.target.value))}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2.5 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
              >
                <option value={3}>٣ مشاهد سريعة</option>
                <option value={4}>٤ مشاهد متوازنة</option>
                <option value={5}>٥ مشاهد كاملة</option>
                <option value={6}>٦ مشاهد موسّعة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
              لغة الحوار الصوتي
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageId)}
              className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-2 text-xs text-[#241C0B] dark:text-[#FAF3DC]"
            >
              {LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label} — {l.nativeName}
                </option>
              ))}
            </select>
          </div>

          {language === 'ar' && (
            <div>
              <span className="block text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1.5">
                اللهجة العربية
              </span>
              <div className="grid grid-cols-3 gap-2">
                {DIALECTS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDialect(d.id)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold cursor-pointer ${
                      dialect === d.id
                        ? 'border-[#9E7316] bg-[#9E7316] text-white'
                        : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                    }`}
                  >
                    {d.label.replace('اللهجة ', '').replace('العربية ', '')}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 p-4 text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      {(isGenerating || isRendering) && progressText && (
        <div className="rounded-xl border border-[#D9A74A] bg-[#FEF3C7] dark:bg-[#78350F]/40 p-4 text-sm font-semibold text-[#7D5A0E] dark:text-[#FDE68A]">
          {progressText}
        </div>
      )}

      {project && (
        <div className="space-y-6 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                {project.movieTitle}
              </h2>
              {project.tagline && (
                <p className="text-sm text-[#6B5A32] dark:text-[#C5B488]">{project.tagline}</p>
              )}
              {project.characters.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {project.characters.map((ch, idx) => (
                    <span
                      key={idx}
                      className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]"
                    >
                      {ch.name} — {ch.role}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isRendering}
              onClick={handleRenderCartoonMovie}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2E6B3E] hover:bg-[#235430] px-6 py-3.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer"
            >
              {isRendering ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جاري إنتاج الفيلم الكارتوني...</span>
                </>
              ) : (
                <>
                  <Clapperboard className="h-4 w-4" />
                  <span>إنتاج وتحميل فيلم الكارتون (MP4)</span>
                </>
              )}
            </button>
          </div>

          {videoUrl && !isRendering && (
            <div className="rounded-xl border border-[#9E7316] bg-[#161209] p-6 space-y-4">
              <video
                src={videoUrl}
                controls
                className="mx-auto w-full max-w-3xl rounded-lg border border-[#4B3E22] bg-black"
              />
              <div className="flex justify-center">
                <a
                  href={videoUrl}
                  download={buildExportFilename(project.movieTitle, 'فيلم-كارتون', 'mp4')}
                  onClick={() => {
                    if (autoClear) {
                      setTimeout(() => {
                        clearMemory(
                          'تم تنزيل فيلم الكارتون وحذفه من ذاكرة الموقع تلقائياً.'
                        );
                      }, 1800);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل فيلم الكارتون MP4</span>
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {project.scenes.map((sc, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-bold text-[#8A6212] dark:text-[#FBBF24]">
                  <span className="inline-flex items-center gap-1.5">
                    <Film className="h-3.5 w-3.5" />
                    المشهد {sc.sceneNumber} · {sc.speakerName}
                  </span>
                  <span>حركة الكاميرا: {sc.cameraMotion}</span>
                </div>

                {sc.svgScene && (
                  <div className="overflow-hidden rounded-lg border border-[#E5D9AD] bg-[#FCF8E8]">
                    <img
                      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sc.svgScene)}`}
                      alt={sc.title}
                      className="w-full h-auto block"
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={sc.title}
                  onChange={(e) => handleUpdateScene(idx, 'title', e.target.value)}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5 font-display text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]"
                />
                <textarea
                  rows={3}
                  value={sc.dialogue}
                  onChange={(e) => handleUpdateScene(idx, 'dialogue', e.target.value)}
                  className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-2.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <ToolHistoryDrawer<{cartoon?: CartoonProject}>
        toolKey="cartoon"
        title="سجل مشاريع الكارتون المحفوظة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.cartoon) {
            setProject(job.resultData.cartoon);
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingCartoon(job.id);
          }
        }}
      />
    </div>
  );
}
