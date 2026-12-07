import {useEffect, useRef, useState} from 'react';
import {
  Check,
  Download,
  FileUp,
  Film,
  ImagePlus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  DIALECTS,
  DialectId,
  GENDERS,
  GenderId,
  LANGUAGES,
  LanguageId,
} from '../data/voicePresets';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {extractTextFromLargeFile} from '../utils/fileExtractor';
import {EncodedImagePayload, readImageFileAsPayload} from '../utils/imageFileHelper';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  saveServerSnapshot,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {renderSvgMarkupToPngDataUrl} from '../utils/svgToPng';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';
import {
  buildExportFilename,
  ContentDirection,
  EducationalSlide,
  MedicalSummaryData,
  renderEducationalSlidePng,
} from '../utils/documentExporters';

interface EducationalVideoSectionProps {
  importedProject: {title: string; slides: EducationalSlide[]} | null;
}

interface EduVideoDraftState {
  topicInput: string;
  courseTitle: string;
  slides: EducationalSlide[];
  language: LanguageId;
  dialect: DialectId;
  gender: GenderId;
  generateSlideArt: boolean;
  activeJobId: string | null;
}

const EDU_VIDEO_DRAFT_KEY = 'edu_video_v1';

export function EducationalVideoSection({
  importedProject,
}: EducationalVideoSectionProps) {
  const docInputRef = useRef<HTMLInputElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [topicInput, setTopicInput] = useState(
    'الدورة الدموية الصغرى والكبرى في جسم الإنسان: كيف يضخ القلب الدم وتبادل الغازات في الرئتين'
  );
  const [courseTitle, setCourseTitle] = useState(
    importedProject?.title || 'فيديو تعليمي — EHA'
  );
  const [slides, setSlides] = useState<EducationalSlide[]>(
    importedProject?.slides || []
  );

  const [language, setLanguage] = useState<LanguageId>('ar');
  const [dialect, setDialect] = useState<DialectId>('iraqi');
  const [gender, setGender] = useState<GenderId>('male');
  const [generateSlideArt, setGenerateSlideArt] = useState(false);

  const [uploadedDocMeta, setUploadedDocMeta] = useState<{
    name: string;
    pages: number;
  } | null>(null);
  const [uploadedImages, setUploadedImages] = useState<EncodedImagePayload[]>([]);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [fileStatus, setFileStatus] = useState('');

  const [isGeneratingSlides, setIsGeneratingSlides] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [isRenderingVideo, setIsRenderingVideo] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoClearOnDownload, setAutoClearOnDownload] = useState(false);
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);

  const videoUrlsRef = useRef<string[]>([]);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedSlides = async (
    summaryData: MedicalSummaryData,
    wantArt: boolean
  ) => {
    const generatedSlides = [...summaryData.slides];

    if (wantArt && generatedSlides.length > 0) {
      setProgressText('جاري رسم صور توضيحية للشرائح...');
      const firstTwo = generatedSlides.slice(0, 2);
      for (let i = 0; i < firstTwo.length; i++) {
        try {
          const artRes = await apiFetch('/api/generate-image', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              prompt: `Clean educational visual illustration for slide: ${firstTwo[i].title}. ${firstTwo[i].takeaway}`,
              style: 'infographic',
              aspectRatio: '1:1',
            }),
          });
          if (artRes.ok) {
            const artData = await safeReadJson<{
              svgMarkup?: string;
              aspectRatio?: string;
              imageUrl?: string;
            }>(artRes);
            const url =
              artData.imageUrl ||
              (artData.svgMarkup
                ? await renderSvgMarkupToPngDataUrl(
                    artData.svgMarkup,
                    artData.aspectRatio || '1:1'
                  )
                : undefined);
            if (url) {
              generatedSlides[i] = {
                ...generatedSlides[i],
                imageDataUrl: url,
              };
            }
          }
        } catch {
          // Optional illustration failure is non-fatal
        }
      }
      setProgressText('');
    }

    setCourseTitle(summaryData.title);
    setSlides(generatedSlides);
    void saveServerSnapshot('edu_video', summaryData.title || 'فيديو تعليمي', {
      title: summaryData.title,
      slides: generatedSlides,
    }).then(() => setHistoryRefreshTick((t) => t + 1));
  };

  const startPollingSlides = (jobId: string, wantArt: boolean) => {
    stopPolling();
    setActiveJobId(jobId);
    setIsGeneratingSlides(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {summary?: MedicalSummaryData}>(
        jobId
      );
      if (!job) return;
      if (job.status === 'completed' && job.resultData?.summary) {
        stopPolling();
        setIsGeneratingSlides(false);
        setActiveJobId(null);
        await applyCompletedSlides(job.resultData.summary, wantArt);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGeneratingSlides(false);
        setActiveJobId(null);
        setErrorMessage(job.errorMessage || 'تعذر تجهيز شرائح الفيديو التعليمي.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 1200);
  };

  const clearVideoMemory = (notice?: string) => {
    stopPolling();
    if (activeJobId) {
      void dismissServerJob(activeJobId);
    }
    setActiveJobId(null);
    setIsGeneratingSlides(false);
    videoUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    videoUrlsRef.current = [];
    setVideoUrl(null);
    setSlides([]);
    setUploadedDocMeta(null);
    setUploadedImages([]);
    setProgressText('');
    clearLocalDraft(EDU_VIDEO_DRAFT_KEY);
    if (notice) setClearedNotice(notice);
  };

  useEffect(() => {
    if (!importedProject) {
      const draft = loadLocalDraft<EduVideoDraftState>(EDU_VIDEO_DRAFT_KEY);
      if (draft) {
        if (typeof draft.topicInput === 'string') setTopicInput(draft.topicInput);
        if (draft.courseTitle) setCourseTitle(draft.courseTitle);
        if (Array.isArray(draft.slides) && draft.slides.length > 0)
          setSlides(draft.slides);
        if (draft.language) setLanguage(draft.language);
        if (draft.dialect) setDialect(draft.dialect);
        if (draft.gender) setGender(draft.gender);
        if (typeof draft.generateSlideArt === 'boolean')
          setGenerateSlideArt(draft.generateSlideArt);
        if (draft.activeJobId) {
          startPollingSlides(draft.activeJobId, Boolean(draft.generateSlideArt));
        }
      }
    }
    hydratedRef.current = true;
    const urls = videoUrlsRef.current;
    return () => {
      stopPolling();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (importedProject) {
      setCourseTitle(importedProject.title);
      setSlides(importedProject.slides);
      setVideoUrl(null);
    }
  }, [importedProject]);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<EduVideoDraftState>(EDU_VIDEO_DRAFT_KEY, {
      topicInput,
      courseTitle,
      slides,
      language,
      dialect,
      gender,
      generateSlideArt,
      activeJobId,
    });
  }, [
    topicInput,
    courseTitle,
    slides,
    language,
    dialect,
    gender,
    generateSlideArt,
    activeJobId,
  ]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.webp')
    ) {
      return handleImagePick(file);
    }

    setIsReadingFile(true);
    setErrorMessage(null);
    setFileStatus(`جاري استخراج المحتوى من ${file.name}...`);
    try {
      const res = await extractTextFromLargeFile(file, (_c, _t, label) => {
        setFileStatus(label);
      });
      setTopicInput(res.text);
      setUploadedDocMeta({name: file.name, pages: res.pageOrSlideCount});
      setFileStatus('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الملف.');
      setFileStatus('');
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleImagePick = async (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    try {
      const payload = await readImageFileAsPayload(file);
      setUploadedImages((prev) => [...prev.slice(0, 3), payload]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    }
  };

  const handleGenerateSlides = async () => {
    const trimmed = topicInput.trim();
    if (!trimmed && uploadedImages.length === 0) {
      setErrorMessage('اكتب موضوع الدرس أو ارفع ملف PDF أو PPTX أو صورة أولاً.');
      return;
    }

    setIsGeneratingSlides(true);
    setErrorMessage(null);
    setClearedNotice(null);
    setVideoUrl(null);

    try {
      const titleHint =
        uploadedDocMeta?.name.replace(/\.[^.]+$/, '') ||
        trimmed.slice(0, 60) ||
        courseTitle ||
        'فيديو تعليمي';

      const job = await startServerBackgroundJob('medical', titleHint, {
        topic: trimmed,
        depth: 'concise',
        dialect,
        language: language === 'ar' ? 'bilingual' : 'en',
        images: uploadedImages.map((img) => ({
          base64: img.base64,
          mimeType: img.mimeType,
        })),
      });

      startPollingSlides(job.id, generateSlideArt);
    } catch (err) {
      setIsGeneratingSlides(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء تجهيز الشرائح.'
      );
    }
  };

  const handleUpdateSlide = (
    idx: number,
    field: 'title' | 'narration',
    val: string
  ) => {
    setSlides((prev) =>
      prev.map((s, i) => (i === idx ? {...s, [field]: val} : s))
    );
  };

  const slideDir: ContentDirection = language === 'ar' ? 'rtl' : 'ltr';

  const handleRenderMp4 = async () => {
    if (slides.length === 0) return;

    setIsRenderingVideo(true);
    setErrorMessage(null);

    try {
      const voiceName = gender === 'female' ? 'Kore' : 'Charon';
      const personaStyle =
        gender === 'female'
          ? 'Warm, articulate female educator and documentary narrator'
          : 'Warm, clear, authoritative male professor and educational narrator';

      const slidesPayload: Array<{imageBase64: string; audioBase64: string}> = [];

      for (let i = 0; i < slides.length; i++) {
        const slide = slides[i];
        setProgressText(
          `جاري تصميم الشريحة ${i + 1} من ${slides.length} وتسجيل الشرح الصوتي...`
        );

        const imageBase64 = await renderEducationalSlidePng(
          slide,
          i,
          slides.length,
          courseTitle,
          slideDir
        );

        const narrationText =
          slide.narration.trim() ||
          `${slide.title}. ${slide.bullets.join('، ')}. ${slide.takeaway}`;

        const ttsRes = await apiFetch('/api/tts', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            text: narrationText,
            voiceName,
            language,
            dialect,
            gender,
            personaStyle,
            deliveryStyle:
              'Clear, engaging educational narration with natural pacing and steady pauses',
          }),
        });

        const ttsJson = await safeReadJson<{
          audioBase64?: string;
          error?: string;
        }>(ttsRes);
        if (!ttsRes.ok || !ttsJson.audioBase64) {
          throw new Error(
            ttsJson.error || `تعذر تسجيل صوت الشريحة رقم ${i + 1}.`
          );
        }

        slidesPayload.push({
          imageBase64,
          audioBase64: ttsJson.audioBase64,
        });
      }

      setProgressText('جاري دمج الشرائح والصوت في فيديو Full HD 1080p MP4...');

      const renderRes = await apiFetch('/api/render-educational-video', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({slides: slidesPayload, title: courseTitle}),
      });

      if (!renderRes.ok) {
        const errJson = await safeReadJson<{
          error?: string;
        }>(renderRes).catch(() => ({error: undefined}));
        throw new Error(errJson.error || 'تعذر إنتاج الفيديو التعليمي.');
      }

      const videoBlob = await renderRes.blob();
      const url = URL.createObjectURL(videoBlob);
      videoUrlsRef.current.push(url);
      setVideoUrl(url);
      setProgressText('');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'حدث خطأ أثناء تصدير الفيديو التعليمي.'
      );
    } finally {
      setIsRenderingVideo(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-7">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · قسم الفيديو التعليمي · نص أو PDF أو PPTX أو صور · شرائح Full HD 1920×1080 ناطقة MP4
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            أنشئ فيديو تعليمياً ناطقاً من نص أو PDF أو PowerPoint
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            اكتب عنوان الدرس أو ارفع ملف PDF أو PPTX أو صورة توضيحية، اختر اللغة واللهجة وجنس
            المتحدث، ثم أنشئ فيديو تعليمياً متكاملاً بألوان وخطوط متعددة جاهزاً للتحميل.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClearOnDownload}
        onToggleAutoClear={setAutoClearOnDownload}
        onClearNow={() =>
          clearVideoMemory('تم مسح الفيديو والشرائح من ذاكرة الموقع وإفراغ المساحة.')
        }
        hasData={Boolean(videoUrl || slides.length > 0 || uploadedDocMeta)}
      />

      {clearedNotice && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 p-3.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {clearedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 sm:p-6 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[#94A3B8] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-3">
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.pptx,.txt,.md,image/*"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="hidden"
            />
            <input
              ref={imgInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImagePick(e.target.files?.[0])}
              className="hidden"
            />
            <span className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
              مصدر الشرائح: نص مكتوب أو ملف PDF / PPTX أو صور
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isReadingFile}
                onClick={() => docInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#1E40AF] dark:text-[#93C5FD] cursor-pointer"
              >
                <FileUp className="h-3.5 w-3.5" />
                <span>{isReadingFile ? 'جاري الاستخراج...' : 'رفع PDF / PPTX'}</span>
              </button>
              <button
                type="button"
                onClick={() => imgInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#047857] dark:text-[#6EE7B7] cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>إرفاق صورة</span>
              </button>
            </div>
          </div>

          {fileStatus && (
            <p className="text-xs font-medium text-[#1E40AF] dark:text-[#60A5FA]">
              {fileStatus}
            </p>
          )}
          {uploadedDocMeta && (
            <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] dark:bg-[#064E3B]/30 px-3 py-1.5 text-xs text-[#166534] dark:text-[#6EE7B7] flex items-center justify-between">
              <span>
                {uploadedDocMeta.name} ({uploadedDocMeta.pages} صفحة/شريحة)
              </span>
              <Check className="h-4 w-4" />
            </div>
          )}
          {uploadedImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {uploadedImages.map((img, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-[#334155] p-1 bg-[#F8FAFC] dark:bg-[#0F172A]"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-9 w-9 rounded object-cover"
                  />
                  <span className="max-w-[100px] truncate text-xs text-[#334155] dark:text-[#E2E8F0]">
                    {img.name}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setUploadedImages((prev) => prev.filter((_, idx) => idx !== i))
                    }
                    className="text-[#DC2626] p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <label
            htmlFor="edu-video-topic"
            className="block text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
          >
            موضوع الفيديو التعليمي أو النص المستخرج
          </label>
          <textarea
            id="edu-video-topic"
            rows={4}
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder="مثال: شرح جهاز الدوران، أو الصق محتوى المحاضرة أو ارفع PDF / PPTX..."
            className="w-full resize-y rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-4 text-sm sm:text-base text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
          />

          <label className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-semibold text-[#0F172A] dark:text-[#E2E8F0]">
              تضمين رسوم توضيحية ذكية داخل الشرائح
            </span>
            <input
              type="checkbox"
              checked={generateSlideArt}
              onChange={(e) => setGenerateSlideArt(e.target.checked)}
              className="h-4 w-4 accent-[#1E40AF]"
            />
          </label>

          <button
            type="button"
            disabled={
              isGeneratingSlides ||
              isRenderingVideo ||
              (!topicInput.trim() && uploadedImages.length === 0)
            }
            onClick={handleGenerateSlides}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer"
          >
            {isGeneratingSlides ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري إعداد الشرائح والسيناريو...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>توليد شرائح وسيناريو الفيديو</span>
              </>
            )}
          </button>
        </div>

        <aside className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 sm:p-6 space-y-4 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC]">
              ١. لغة الصوت والشرائح في الفيديو
            </h2>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageId)}
              aria-label="لغة الفيديو"
              className="mt-2 w-full rounded-lg border border-[#CBD5E1] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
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
              <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
                اللهجة العربية
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {DIALECTS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDialect(d.id)}
                    className={`rounded-lg border px-2 py-2 text-xs font-medium cursor-pointer ${
                      dialect === d.id
                        ? 'border-[#1E40AF] bg-[#EFF6FF] dark:bg-[#1E3A8A]/40 text-[#1E40AF] dark:text-[#93C5FD]'
                        : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {d.label.replace('اللهجة ', '').replace('العربية ', '')}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <h2 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] mb-2">
              ٢. صوت المتحدث
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {GENDERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGender(g.id)}
                  className={`rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium cursor-pointer ${
                    gender === g.id
                      ? 'border-[#1E40AF] bg-[#1E40AF] text-white'
                      : 'border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 dark:border-[#991B1B] p-4 text-sm font-medium text-[#991B1B] dark:text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      {slides.length > 0 && (
        <div
          dir={slideDir}
          className={`space-y-6 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-8 ${
            slideDir === 'ltr' ? 'text-left' : 'text-right'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                {slideDir === 'ltr'
                  ? `Video Slides (${slides.length}) — ${courseTitle}`
                  : `شرائح الفيديو (${slides.length} شرائح) — ${courseTitle}`}
              </h2>
              <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                {slideDir === 'ltr'
                  ? 'Edit any slide title or narration script before exporting MP4.'
                  : 'يمكنك تعديل عنوان أي شريحة أو نص الشرح الصوتي قبل الإنتاج.'}
              </p>
            </div>

            <button
              type="button"
              disabled={isRenderingVideo}
              onClick={handleRenderMp4}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] dark:bg-[#1E40AF] px-6 py-3.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {isRenderingVideo ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>جاري إنتاج الفيديو MP4...</span>
                </>
              ) : (
                <>
                  <Film className="h-4 w-4 text-[#60A5FA]" />
                  <span>إنتاج وتحميل الفيديو التعليمي (MP4)</span>
                </>
              )}
            </button>
          </div>

          {(isRenderingVideo || isGeneratingSlides) && progressText && (
            <div className="rounded-xl bg-[#0F172A] p-4 text-sm text-[#CBD5E1]">
              {progressText}
            </div>
          )}

          {videoUrl && !isRenderingVideo && (
            <div className="rounded-xl bg-[#0F172A] p-6 space-y-4">
              <video
                src={videoUrl}
                controls
                className="mx-auto w-full max-w-3xl rounded-lg border border-[#334155] bg-black"
              />
              <div className="flex justify-center">
                <a
                  href={videoUrl}
                  download={buildExportFilename(courseTitle, 'فيديو-تعليمي', 'mp4')}
                  onClick={() => {
                    if (autoClearOnDownload) {
                      setTimeout(() => {
                        clearVideoMemory(
                          'تم تنزيل الفيديو التعليمي ومسحه من ذاكرة الموقع تلقائياً حتى لا يأخذ أي مساحة.'
                        );
                      }, 1800);
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FFFFFF] px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#E2E8F0]"
                >
                  <Download className="h-4 w-4 text-[#1E40AF]" />
                  <span>تحميل الفيديو التعليمي MP4</span>
                </a>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {slides.map((s, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[#CBD5E1] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#111827] p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA] tabular-nums">
                    {slideDir === 'ltr' ? `Slide ${idx + 1}` : `شريحة ${idx + 1}`}
                  </span>
                  {s.imageDataUrl && (
                    <img
                      src={s.imageDataUrl}
                      alt={s.title}
                      className="h-10 w-10 rounded border object-cover"
                    />
                  )}
                </div>
                <input
                  type="text"
                  value={s.title}
                  onChange={(e) => handleUpdateSlide(idx, 'title', e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] px-3 py-2 font-display text-base font-bold text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
                />
                <ul className="space-y-1 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {s.bullets.map((b, bIdx) => (
                    <li key={bIdx}>• {b}</li>
                  ))}
                </ul>
                <div>
                  <label className="block text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] mb-1">
                    {slideDir === 'ltr' ? 'Slide Narration:' : 'الشرح الصوتي لهذه الشريحة:'}
                  </label>
                  <textarea
                    rows={3}
                    value={s.narration}
                    onChange={(e) =>
                      handleUpdateSlide(idx, 'narration', e.target.value)
                    }
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#334155] bg-[#F8FAFC] dark:bg-[#0F172A] p-2.5 text-sm text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ToolHistoryDrawer<{title?: string; slides?: EducationalSlide[]}>
        toolKey="edu_video"
        title="سجل مشاريع الفيديو التعليمي المحفوظة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData?.slides?.length) {
            if (job.resultData.title) setCourseTitle(job.resultData.title);
            setSlides(job.resultData.slides);
            setVideoUrl(null);
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingSlides(job.id, generateSlideArt);
          }
        }}
      />
    </div>
  );
}
