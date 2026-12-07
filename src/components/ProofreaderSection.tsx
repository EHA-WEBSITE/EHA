import React, {useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  FileImage,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
  SpellCheck,
} from 'lucide-react';
import {
  buildExportFilename,
  exportProofreadDocx,
  exportProofreadPdf,
  exportProofreadPng,
  type ProofreadResultData,
} from '../utils/documentExporters';
import {
  clearLocalDraft,
  fetchLatestServerJobs,
  fetchServerJob,
  loadLocalDraft,
  saveLocalDraft,
  startServerBackgroundJob,
} from '../utils/jobPersistence';
import {ToolHistoryDrawer} from './ToolHistoryDrawer';
import {EhaBrandBadge} from './EhaBrandBadge';

type ProofreadMode = 'both' | 'partial_tashkeel' | 'spelling_only';

interface ProofreaderDraft {
  title: string;
  inputText: string;
  mode: ProofreadMode;
  result: ProofreadResultData | null;
  activeJobId: string | null;
}

const DRAFT_KEY = 'proofreader_v1';

export const ProofreaderSection: React.FC = () => {
  const initialDraft = loadLocalDraft<ProofreaderDraft>(DRAFT_KEY);

  const [title, setTitle] = useState(initialDraft?.title || '');
  const [inputText, setInputText] = useState(initialDraft?.inputText || '');
  const [mode, setMode] = useState<ProofreadMode>(initialDraft?.mode || 'both');
  const [result, setResult] = useState<ProofreadResultData | null>(
    initialDraft?.result || null
  );
  const [activeJobId, setActiveJobId] = useState<string | null>(
    initialDraft?.activeJobId || null
  );
  const [isLoading, setIsLoading] = useState(Boolean(initialDraft?.activeJobId));
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [historyRefreshTick, setHistoryRefreshTick] = useState(0);
  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    saveLocalDraft<ProofreaderDraft>(DRAFT_KEY, {
      title,
      inputText,
      mode,
      result,
      activeJobId,
    });
  }, [title, inputText, mode, result, activeJobId]);

  useEffect(() => {
    let cancelled = false;
    const resume = async () => {
      if (activeJobId) {
        const job = await fetchServerJob<unknown, {result?: ProofreadResultData}>(activeJobId);
        if (cancelled) return;
        if (job) {
          setProgressLabel(job.progressLabel || '');
          if (job.status === 'completed' && job.resultData?.result) {
            setResult(job.resultData.result);
            setActiveJobId(null);
            setIsLoading(false);
            return;
          }
          if (job.status === 'failed') {
            setError(job.errorMessage || 'تعذر إتمام التدقيق.');
            setActiveJobId(null);
            setIsLoading(false);
            return;
          }
          setIsLoading(true);
          return;
        }
      }

      if (!result) {
        const recent = await fetchLatestServerJobs<unknown, {result?: ProofreadResultData}>(
          'proofread',
          3
        );
        if (cancelled || recent.length === 0) return;
        const latestRunning = recent.find(
          (j) => j.status === 'running' || j.status === 'pending'
        );
        if (latestRunning) {
          setActiveJobId(latestRunning.id);
          setIsLoading(true);
          setProgressLabel(latestRunning.progressLabel);
        } else {
          const latestDone = recent.find(
            (j) => j.status === 'completed' && j.resultData?.result
          );
          if (latestDone?.resultData?.result) {
            setResult(latestDone.resultData.result);
          }
        }
      }
    };
    void resume();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeJobId) {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }

    const pollOnce = async () => {
      const job = await fetchServerJob<unknown, {result?: ProofreadResultData}>(activeJobId);
      if (!job) {
        setIsLoading(false);
        setActiveJobId(null);
        return;
      }
      setProgressLabel(job.progressLabel || 'جاري التدقيق والتحريك...');
      if (job.status === 'completed' && job.resultData?.result) {
        setResult(job.resultData.result);
        setActiveJobId(null);
        setIsLoading(false);
        setHistoryRefreshTick((t) => t + 1);
      } else if (job.status === 'failed') {
        setError(job.errorMessage || 'تعذر إتمام التدقيق والتحريك.');
        setActiveJobId(null);
        setIsLoading(false);
      }
    };

    void pollOnce();
    pollRef.current = window.setInterval(() => {
      void pollOnce();
    }, 700);

    return () => {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [activeJobId]);

  const handleRunProofread = async () => {
    if (!inputText.trim()) {
      setError('من فضلك أدخل النص العربي المطلوب تدقيقه أو تحريكه.');
      return;
    }
    setError(null);
    setIsLoading(true);
    setProgressLabel('يتم إرسال النص للتدقيق الإملائي والتحريك...');

    try {
      const docTitle = title.trim() || 'نص مدقق ومشكل';
      const job = await startServerBackgroundJob<
        {text: string; title: string; mode: ProofreadMode},
        unknown,
        {result?: ProofreadResultData}
      >('proofread', docTitle, {
        text: inputText,
        title: docTitle,
        mode,
      });
      setActiveJobId(job.id);
    } catch (err) {
      setIsLoading(false);
      setError(err instanceof Error ? err.message : 'تعذر بدء التدقيق.');
    }
  };

  const handleCopy = async () => {
    if (!result?.correctedText) return;
    await navigator.clipboard.writeText(result.correctedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleReset = () => {
    setTitle('');
    setInputText('');
    setResult(null);
    setActiveJobId(null);
    setIsLoading(false);
    setError(null);
    clearLocalDraft(DRAFT_KEY);
  };

  const handleDownloadTxt = () => {
    if (!result?.correctedText) return;
    const blob = new Blob([result.correctedText], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = buildExportFilename(result.title || title || 'نص-مدقق', '', 'txt');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  };

  const handleExport = async (kind: 'png' | 'pdf' | 'docx') => {
    if (!result) return;
    const targetData: ProofreadResultData = {
      ...result,
      title: title.trim() || result.title || 'نص مدقق ومشكل',
    };
    setIsExporting(kind);
    try {
      if (kind === 'png') await exportProofreadPng(targetData);
      else if (kind === 'pdf') await exportProofreadPdf(targetData);
      else await exportProofreadDocx(targetData);
    } catch {
      setError('تعذر تصدير الملف حالياً.');
    } finally {
      setIsExporting(null);
    }
  };

  const modeOptions: Array<{id: ProofreadMode; label: string; desc: string}> = [
    {
      id: 'both',
      label: 'تدقيق إملائي + تحريك كامل',
      desc: 'تصحيح الأخطاء الإملائية والنحوية وضبط كل الحروف بالحركات الكاملة',
    },
    {
      id: 'partial_tashkeel',
      label: 'تدقيق إملائي + تحريك أواخر الكلمات',
      desc: 'تصحيح الإملاء مع ضبط أواخر الكلمات ومنع التباس القراءة',
    },
    {
      id: 'spelling_only',
      label: 'تدقيق إملائي ونحوي فقط',
      desc: 'تصحيح الهمزات والتاء المربوطة والأخطاء النحوية بدون حركات تشكيل',
    },
  ];

  return (
    <section
      className="bg-white rounded-3xl border border-[#EFE2B8] shadow-[0_14px_40px_rgba(68,51,14,0.06)] overflow-hidden"
      dir="rtl"
    >
      <div className="px-6 py-5 bg-gradient-to-l from-[#FFFDF5] via-[#FCF8E8] to-[#F7EECA] border-b border-[#EFE2B8] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#9E7316] text-white flex items-center justify-center shadow-sm">
            <SpellCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-display font-bold text-xl text-[#241C0B]">
              التدقيق الإملائي والتحريك الذكي
            </h2>
            <p className="text-xs text-[#6B5A2C] mt-0.5">
              تصحيح الأخطاء الإملائية والنحوية وضبط التشكيل العربي الكامل بدقة عالية وتصدير فوري
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {(result || inputText) && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFC989] bg-white/80 hover:bg-white text-xs font-semibold text-[#5C491A] transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              نص جديد
            </button>
          )}
          <EhaBrandBadge variant="corner" />
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-2">
            <label className="block text-sm font-bold text-[#241C0B]">
              عنوان النص أو الموضوع (يُستخدم كاسم للملف المُصدّر)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: بحث التشريح أو كتاب رسمي أو مقالة"
              className="w-full px-4 py-3 rounded-xl border border-[#E6D5A1] bg-[#FFFEFA] text-sm text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#9E7316]/30 focus:border-[#9E7316]"
            />
          </div>

          <div className="lg:col-span-7 space-y-2">
            <label className="block text-sm font-bold text-[#241C0B]">
              نوع المعالجة المطلوبة
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {modeOptions.map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`text-right p-3 rounded-xl border transition-all ${
                      active
                        ? 'bg-[#FCF6DE] border-[#9E7316] ring-2 ring-[#9E7316]/20 shadow-sm'
                        : 'bg-[#FFFEFA] border-[#E6D5A1] hover:border-[#C9A449]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#241C0B]">{opt.label}</div>
                    <div className="text-[11px] text-[#6B5A2C] mt-1 leading-relaxed">
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-[#241C0B]">
              النص الأصلي المطلوب تدقيقه وتحريكه
            </label>
            <span className="text-xs text-[#7B6A3B] font-mono">
              {inputText.length.toLocaleString('ar-IQ')} حرف
            </span>
          </div>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            rows={7}
            placeholder="الصق أو اكتب هنا النص العربي المراد تصحيح إملائه وتحريكه بالكامل..."
            className="w-full px-4 py-3.5 rounded-2xl border border-[#E6D5A1] bg-[#FFFEFA] text-[15px] leading-8 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#9E7316]/30 focus:border-[#9E7316] resize-y"
          />
        </div>

        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRunProofread}
            disabled={isLoading || !inputText.trim()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9E7316] hover:bg-[#825E10] disabled:opacity-50 text-white font-bold text-sm shadow-sm transition cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{progressLabel || 'جاري التدقيق والتحريك...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>بدء التدقيق والتحريك</span>
              </>
            )}
          </button>
          {isLoading && (
            <span className="text-xs text-[#6B5A2C]">
              تكتمل المعالجة تلقائياً في الخلفية حتى عند تنقّلك بين الأقسام.
            </span>
          )}
        </div>

        {result && (
          <div className="mt-6 pt-6 border-t border-[#EFE2B8] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg text-[#241C0B]">
                  النص المدقّق والمضبوط بالشكل
                </h3>
                <p className="text-xs text-[#6B5A2C] mt-0.5">{result.summary}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FCF6DE] hover:bg-[#F5E8BA] border border-[#DFC989] text-xs font-bold text-[#5C491A] transition"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      تم النسخ
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      نسخ النص
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#FCF8E8] border border-[#DFC989] text-xs font-bold text-[#334155] transition"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-600" />
                  TXT
                </button>
                <button
                  type="button"
                  disabled={Boolean(isExporting)}
                  onClick={() => void handleExport('docx')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-xs font-bold text-blue-800 transition disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isExporting === 'docx' ? '...' : 'Word'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(isExporting)}
                  onClick={() => void handleExport('pdf')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-bold text-rose-800 transition disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  {isExporting === 'pdf' ? '...' : 'PDF فائق الدقة'}
                </button>
                <button
                  type="button"
                  disabled={Boolean(isExporting)}
                  onClick={() => void handleExport('png')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-emerald-800 transition disabled:opacity-50"
                >
                  <FileImage className="w-3.5 h-3.5" />
                  {isExporting === 'png' ? '...' : 'صورة PNG عالية الدقة'}
                </button>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#FFFDF8] border border-[#E5D9AD] shadow-inner">
              <div className="text-[17px] leading-[2.2] text-[#1C1917] font-serif whitespace-pre-wrap select-all">
                {result.correctedText}
              </div>
            </div>

            {Array.isArray(result.changes) && result.changes.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-bold text-sm text-[#241C0B]">
                  أبرز التصحيحات اللغوية والإملائية ({result.changes.length})
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-[#EFE2B8]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#FCF8E8] text-[#5C491A] font-bold">
                      <tr>
                        <th className="px-4 py-3 border-b border-[#EFE2B8]">قبل التصحيح</th>
                        <th className="px-4 py-3 border-b border-[#EFE2B8]">بعد التصحيح والتحريك</th>
                        <th className="px-4 py-3 border-b border-[#EFE2B8]">السبب اللغوي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EBD0] bg-white">
                      {result.changes.map((item, idx) => (
                        <tr key={idx} className="hover:bg-[#FFFDF7]">
                          <td className="px-4 py-2.5 text-rose-700 line-through font-medium">
                            {item.original}
                          </td>
                          <td className="px-4 py-2.5 text-emerald-800 font-bold text-sm">
                            {item.corrected}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{item.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
        <ToolHistoryDrawer<{result?: ProofreadResultData}>
          toolKey="proofread"
          title="سجل النصوص المدقّقة والمشكّلة"
          refreshTrigger={historyRefreshTick}
          onRestore={(job) => {
            if (job.resultData?.result) {
              setResult(job.resultData.result);
              if (job.resultData.result.title) setTitle(job.resultData.result.title);
            } else if (job.status === 'running' || job.status === 'pending') {
              setActiveJobId(job.id);
              setIsLoading(true);
            }
          }}
        />
      </div>
    </section>
  );
};
