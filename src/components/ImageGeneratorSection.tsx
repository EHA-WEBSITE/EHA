import {useEffect, useRef, useState} from 'react';
import {
  Download,
  ImagePlus,
  Palette,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {buildExportFilename} from '../utils/documentExporters';
import {readImageFileAsPayload} from '../utils/imageFileHelper';
import {
  clearLocalDraft,
  dismissServerJob,
  fetchLatestServerJobs,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {renderSvgMarkupToPngDataUrl} from '../utils/svgToPng';
import {EhaBrandBadge} from './EhaBrandBadge';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {ZeroStorageBar} from './ZeroStorageBar';

interface GeneratedImageItem {
  id: string;
  prompt: string;
  styleLabel: string;
  aspectRatio: string;
  imageUrl: string;
  captionText?: string;
}

const IMAGE_STYLES = [
  {
    id: 'drawn',
    label: 'صور مرسومة',
    desc: 'رسومات فنية ويدوية وتوضيحية بخطوط متقنة',
  },
  {
    id: 'human_organs',
    label: 'صور من أعضاء جسم الإنسان',
    desc: 'تشريح أعضاء الجسم البشري: القلب، الدماغ، الرئتين، الكبد، الكليتين',
  },
  {
    id: 'realistic',
    label: 'صور حقيقية',
    desc: 'تصوير بصري واقعي بإضاءة استوديو وتظليل عميق',
  },
  {
    id: 'infographic',
    label: 'إنفوجرافيك ومخطط تعليمي',
    desc: 'ألوان متناسقة ومخططات تعليمية منظمة',
  },
];

const ASPECT_RATIOS = [
  {id: '1:1', label: 'مربع 1:1'},
  {id: '16:9', label: 'عريض 16:9'},
  {id: '4:3', label: 'كلاسيكي 4:3'},
  {id: '3:4', label: 'عمودي 3:4'},
  {id: '9:16', label: 'ستوري 9:16'},
];

const QUICK_PROMPTS = [
  {
    label: 'تشريح القلب والشرايين',
    style: 'human_organs',
    prompt:
      'Detailed anatomical illustration of the human heart with coronary arteries, chambers, aorta, and valves, crisp studio lighting',
  },
  {
    label: 'الدماغ والأعصاب',
    style: 'human_organs',
    prompt:
      'Anatomical illustration of the human brain hemispheres, cerebellum, brainstem, and neural pathways with warm cream backdrop',
  },
  {
    label: 'الرئتين والجهاز التنفسي',
    style: 'human_organs',
    prompt:
      'Clear human anatomy illustration of the trachea, bronchi, and lungs showing pulmonary lobes and alveoli',
  },
  {
    label: 'الكبد والكليتين',
    style: 'human_organs',
    prompt:
      'Detailed human organs anatomical diagram of the liver, gallbladder, kidneys, and renal vessels on clean ivory canvas',
  },
  {
    label: 'رسم فني كلاسيكي',
    style: 'drawn',
    prompt:
      'Hand-drawn classic ink and watercolor botanical architectural sketch on warm cream parchment paper with gold accents',
  },
  {
    label: 'صورة واقعية استوديو',
    style: 'realistic',
    prompt:
      'Photorealistic luxury editorial golden hourglass resting on warm travertine marble with natural sunlight shadows',
  },
];

interface ImageGenDraftState {
  prompt: string;
  style: string;
  aspectRatio: string;
  gallery: GeneratedImageItem[];
  activeJobId: string | null;
  pendingMeta: {prompt: string; styleLabel: string; aspectRatio: string} | null;
}

const IMAGE_GEN_DRAFT_KEY = 'image_gen_v1';

export function ImageGeneratorSection() {
  const refInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);
  const hydratedRef = useRef(false);

  const [prompt, setPrompt] = useState(QUICK_PROMPTS[0].prompt);
  const [style, setStyle] = useState('human_organs');
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [referenceImage, setReferenceImage] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    dataUrl: string;
  } | null>(null);

  const [autoClear, setAutoClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [pendingMeta, setPendingMeta] = useState<{
    prompt: string;
    styleLabel: string;
    aspectRatio: string;
  } | null>(null);
  const [gallery, setGallery] = useState<GeneratedImageItem[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const applyCompletedImage = async (
    data: {
      svgMarkup?: string;
      aspectRatio?: string;
      imageUrl?: string;
      captionText?: string;
    },
    meta: {prompt: string; styleLabel: string; aspectRatio: string},
    jobId: string
  ) => {
    let pngUrl = data.imageUrl;
    if (!pngUrl && data.svgMarkup) {
      pngUrl = await renderSvgMarkupToPngDataUrl(
        data.svgMarkup,
        data.aspectRatio || meta.aspectRatio
      );
    }
    if (!pngUrl) {
      setErrorMessage('تعذر تحويل الصورة المولّدة للتحميل.');
      return;
    }
    setGallery((prev) => {
      if (prev.some((g) => g.id === jobId)) return prev;
      return [
        {
          id: jobId,
          prompt: meta.prompt,
          styleLabel: meta.styleLabel,
          aspectRatio: data.aspectRatio || meta.aspectRatio,
          imageUrl: pngUrl!,
          captionText: data.captionText,
        },
        ...prev,
      ];
    });
  };

  const startPollingImage = (
    jobId: string,
    meta: {prompt: string; styleLabel: string; aspectRatio: string}
  ) => {
    stopPolling();
    setActiveJobId(jobId);
    setPendingMeta(meta);
    setIsGenerating(true);

    const pollOnce = async () => {
      const job = await fetchServerJob<
        unknown,
        {
          svgMarkup?: string;
          aspectRatio?: string;
          imageUrl?: string;
          captionText?: string;
        }
      >(jobId);
      if (!job) return;
      if (job.status === 'completed' && job.resultData) {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setPendingMeta(null);
        setHistoryRefreshTick((t) => t + 1);
        await applyCompletedImage(job.resultData, meta, jobId);
      } else if (job.status === 'failed') {
        stopPolling();
        setIsGenerating(false);
        setActiveJobId(null);
        setPendingMeta(null);
        setErrorMessage(job.errorMessage || 'تعذر توليد الصورة.');
      }
    };

    void pollOnce();
    pollTimerRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);
  };

  useEffect(() => {
    const draft = loadLocalDraft<ImageGenDraftState>(IMAGE_GEN_DRAFT_KEY);
    if (draft) {
      if (draft.prompt) setPrompt(draft.prompt);
      if (draft.style) setStyle(draft.style);
      if (draft.aspectRatio) setAspectRatio(draft.aspectRatio);
      if (Array.isArray(draft.gallery)) setGallery(draft.gallery);
      if (draft.activeJobId) {
        const styleObj = IMAGE_STYLES.find((s) => s.id === (draft.style || style));
        startPollingImage(
          draft.activeJobId,
          draft.pendingMeta || {
            prompt: draft.prompt || prompt,
            styleLabel: styleObj?.label || draft.style || style,
            aspectRatio: draft.aspectRatio || aspectRatio,
          }
        );
      }
    } else {
      void (async () => {
        const jobs = await fetchLatestServerJobs<
          unknown,
          {
            svgMarkup?: string;
            aspectRatio?: string;
            imageUrl?: string;
            captionText?: string;
          }
        >('image', 1);
        const latest = jobs[0];
        if (!latest) return;
        const meta = {
          prompt: latest.title || prompt,
          styleLabel: 'EHA',
          aspectRatio: aspectRatio,
        };
        if (latest.status === 'running' || latest.status === 'pending') {
          startPollingImage(latest.id, meta);
        } else if (latest.status === 'completed' && latest.resultData) {
          await applyCompletedImage(latest.resultData, meta, latest.id);
        }
      })();
    }
    hydratedRef.current = true;
    return () => stopPolling();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveLocalDraft<ImageGenDraftState>(IMAGE_GEN_DRAFT_KEY, {
      prompt,
      style,
      aspectRatio,
      gallery,
      activeJobId,
      pendingMeta,
    });
  }, [prompt, style, aspectRatio, gallery, activeJobId, pendingMeta]);

  const handlePickReference = async (file: File | undefined) => {
    if (!file) return;
    try {
      const payload = await readImageFileAsPayload(file);
      setReferenceImage(payload);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر قراءة الصورة.');
    }
  };

  const handleGenerate = async () => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setErrorMessage('من فضلك اكتب وصف الصورة التي تريد تصميمها.');
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const styleObj = IMAGE_STYLES.find((s) => s.id === style);
      const meta = {
        prompt: cleanPrompt,
        styleLabel: styleObj?.label || style,
        aspectRatio,
      };
      const job = await startServerBackgroundJob(
        'image',
        cleanPrompt.slice(0, 60),
        {
          prompt: cleanPrompt,
          style,
          aspectRatio,
          referenceImageBase64: referenceImage?.base64,
          referenceMimeType: referenceImage?.mimeType,
        }
      );

      startPollingImage(job.id, meta);
    } catch (err) {
      setIsGenerating(false);
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ أثناء توليد الصورة.'
      );
    }
  };

  const handleDownloadAndMaybeClear = (item: GeneratedImageItem) => {
    const link = document.createElement('a');
    link.href = item.imageUrl;
    link.download = buildExportFilename(
      item.captionText || item.prompt.slice(0, 45),
      item.styleLabel,
      'png'
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (autoClear) {
      setTimeout(() => {
        setGallery((prev) => prev.filter((g) => g.id !== item.id));
        setReferenceImage(null);
        clearLocalDraft(IMAGE_GEN_DRAFT_KEY);
        setStatusMessage(
          'تم تنزيل الصورة ومسحها من ذاكرة الموقع تلقائياً (لم تأخذ أي مساحة).'
        );
      }, 1000);
    }
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-7">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            EHA · قسم توليد الصور الذكي · صور مرسومة، أعضاء جسم الإنسان، وصور حقيقية PNG
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#241C0B] dark:text-[#FAF3DC] [text-wrap:balance]">
            توليد الصور المرسومة وأعضاء جسم الإنسان والصور الحقيقية
          </h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-[#5C4B24] dark:text-[#D4C59A]">
            اختر النمط المطلوب — صور مرسومة، تشريح أعضاء جسم الإنسان، صور حقيقية، أو إنفوجرافيك — واكتب وصفاً بالعربية أو الإنجليزية وحمّل النتيجة بصيغة PNG.
          </p>
        </div>
        <EhaBrandBadge variant="corner" />
      </section>

      <ZeroStorageBar
        autoClearOnDownload={autoClear}
        onToggleAutoClear={setAutoClear}
        onClearNow={() => {
          stopPolling();
          if (activeJobId) void dismissServerJob(activeJobId);
          setActiveJobId(null);
          setPendingMeta(null);
          setIsGenerating(false);
          setGallery([]);
          setReferenceImage(null);
          clearLocalDraft(IMAGE_GEN_DRAFT_KEY);
          setStatusMessage('تم مسح جميع الصور من الذاكرة.');
        }}
        hasData={gallery.length > 0 || Boolean(referenceImage)}
        clearLabel="مسح الصور الآن"
      />

      {statusMessage && (
        <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-4 py-3 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7]">
          {statusMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-7">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setPrompt(q.prompt);
                  setStyle(q.style);
                }}
                className="rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-3.5 py-2 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:border-[#9E7316] cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-4">
            <label
              htmlFor="image-gen-prompt"
              className="block text-sm font-semibold text-[#241C0B] dark:text-[#FAF3DC]"
            >
              وصف الصورة المطلوب توليدها (بالعربية أو الإنجليزية)
            </label>
            <textarea
              id="image-gen-prompt"
              rows={5}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="مثال: رسم تشريحي للقلب والشرايين، أو صورة حقيقية..."
              className="w-full resize-y rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] p-4 text-sm sm:text-base text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
            />

            {/* Optional Reference Image Upload */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
              <input
                ref={refInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handlePickReference(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => refInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3.5 py-2 text-xs font-semibold text-[#5C4B24] dark:text-[#E5D9AD] hover:border-[#9E7316] cursor-pointer"
              >
                <ImagePlus className="h-4 w-4 text-[#9E7316]" />
                <span>إرفاق صورة مرجعية للاستلهام (اختياري)</span>
              </button>

              {referenceImage && (
                <div className="flex items-center gap-2 rounded-lg border border-[#D9A74A] bg-[#FEF3C7]/60 dark:bg-[#3A301A] px-3 py-1.5 text-xs text-[#8A6212] dark:text-[#FDE68A]">
                  <img
                    src={referenceImage.dataUrl}
                    alt="Reference"
                    className="h-7 w-7 rounded object-cover"
                  />
                  <span className="max-w-[140px] truncate">{referenceImage.name}</span>
                  <button
                    type="button"
                    onClick={() => setReferenceImage(null)}
                    aria-label="إزالة الصورة المرجعية"
                    className="text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 sm:p-6 space-y-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
              <Palette className="h-4 w-4 text-[#9E7316]" />
              <span>نوع وأسلوب الصورة</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2">
              {IMAGE_STYLES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStyle(st.id)}
                  className={`rounded-lg border p-3 text-right transition-colors cursor-pointer ${
                    style === st.id
                      ? 'border-[#9E7316] bg-[#F7F0D4] dark:bg-[#3A301A] text-[#7D5A0E] dark:text-[#FDE68A]'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold">{st.label}</div>
                  <div className="text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
                    {st.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-4">
            <h2 className="font-display text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] mb-2">
              أبعاد الصورة
            </h2>
            <div className="flex flex-wrap gap-2">
              {ASPECT_RATIOS.map((ar) => (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setAspectRatio(ar.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    aspectRatio === ar.id
                      ? 'border-[#9E7316] bg-[#9E7316] text-white'
                      : 'border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#D4C59A]'
                  }`}
                >
                  {ar.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating || !prompt.trim()}
            onClick={handleGenerate}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-5 py-3.5 text-sm sm:text-base font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>جاري رسم وتوليد الصورة...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>توليد الصورة الآن</span>
              </>
            )}
          </button>
        </aside>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] dark:bg-[#450A0A]/40 dark:border-[#991B1B] px-4 py-3 text-sm text-[#B91C1C] dark:text-[#FCA5A5]"
        >
          {errorMessage}
        </div>
      )}

      {gallery.length > 0 && (
        <section className="border-t border-[#E5D9AD] dark:border-[#3A301A] pt-8 space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            الصور المولّدة المؤقتة ({gallery.length})
          </h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.prompt}
                  className="w-full max-h-[460px] object-contain bg-[#FAF6E8] dark:bg-[#161209]"
                />
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                      {item.styleLabel} · {item.aspectRatio}
                    </div>
                    <p className="mt-1 text-xs text-[#5C4B24] dark:text-[#C5B488] truncate">
                      {item.captionText || item.prompt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadAndMaybeClear(item)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#2E6B3E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#235430] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>تحميل PNG</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <ToolHistoryDrawer<{
        svgMarkup?: string;
        aspectRatio?: string;
        imageUrl?: string;
        captionText?: string;
      }>
        toolKey="image"
        title="سجل الصور المولّدة المحفوظة"
        refreshTrigger={historyRefreshTick}
        onRestore={(job) => {
          if (job.resultData) {
            void applyCompletedImage(
              job.resultData,
              {
                prompt: job.title || prompt,
                styleLabel: 'EHA',
                aspectRatio: job.resultData.aspectRatio || aspectRatio,
              },
              job.id
            );
          } else if (job.status === 'running' || job.status === 'pending') {
            startPollingImage(job.id, {
              prompt: job.title || prompt,
              styleLabel: 'EHA',
              aspectRatio,
            });
          }
        }}
      />
    </div>
  );
}
