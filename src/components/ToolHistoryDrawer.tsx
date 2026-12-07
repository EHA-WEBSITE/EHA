import {useCallback, useEffect, useState} from 'react';
import {ChevronDown, ChevronUp, History, RefreshCw, RotateCcw, Trash2} from 'lucide-react';
import {
  BackgroundJobRecord,
  dismissServerJob,
  fetchLatestServerJobs,
} from '../utils/jobPersistence';

interface ToolHistoryDrawerProps<TResult = unknown, TPartial = unknown> {
  toolKey: string;
  title?: string;
  refreshTrigger?: number | string;
  onRestore: (job: BackgroundJobRecord<TPartial, TResult>) => void;
}

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('ar-IQ', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function ToolHistoryDrawer<TResult = unknown, TPartial = unknown>({
  toolKey,
  title = 'سجل الأعمال السابقة',
  refreshTrigger,
  onRestore,
}: ToolHistoryDrawerProps<TResult, TPartial>) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [jobs, setJobs] = useState<Array<BackgroundJobRecord<TPartial, TResult>>>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchLatestServerJobs<TPartial, TResult>(toolKey, 40);
      setJobs(items.filter((j) => j.status === 'completed' || j.status === 'running' || Boolean(j.partialData)));
    } finally {
      setLoading(false);
    }
  }, [toolKey]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshTrigger]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await dismissServerJob(id);
      setJobs((prev) => prev.filter((j) => j.id !== id));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] overflow-hidden">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void loadHistory();
        }}
        className="flex w-full items-center justify-between px-4 py-3 text-right hover:bg-[#FCF8E8] dark:hover:bg-[#262012] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#9E7316]" />
          <span className="font-display text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            {title}
          </span>
          <span className="rounded-md border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
            {jobs.length}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#6B5A32] dark:text-[#C5B488]">
          <span>{open ? 'إخفاء السجل' : 'عرض واستعادة السجل'}</span>
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {open && (
        <div className="border-t border-[#E5D9AD] dark:border-[#3A301A] p-4 space-y-2.5 bg-[#FCF8E8]/50 dark:bg-[#161209]/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
              تُحفظ نتائجك السابقة تلقائياً لتتمكن من الرجوع إليها أو حذفها في أي وقت.
            </span>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FFFDF6] dark:bg-[#1E190E] px-2.5 py-1 text-[11px] font-semibold text-[#5C4B24] dark:text-[#D4C59A] cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>

          {loading && jobs.length === 0 ? (
            <div className="py-4 text-center text-xs text-[#6B5A32] dark:text-[#C5B488]">
              جاري تحميل السجل المحفوظ...
            </div>
          ) : jobs.length === 0 ? (
            <div className="py-4 text-center text-xs text-[#6B5A32] dark:text-[#C5B488]">
              لا توجد عمليات سابقة محفوظة لهذه الأداة بعد.
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-2 pr-0.5">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                      {job.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#6B5A32] dark:text-[#C5B488]">
                      <span>{formatShortDate(job.updatedAt || job.createdAt)}</span>
                      <span>·</span>
                      <span
                        className={
                          job.status === 'completed'
                            ? 'text-[#2E6B3E] dark:text-[#6EE7B7] font-semibold'
                            : 'text-[#9E7316] font-semibold'
                        }
                      >
                        {job.status === 'completed' ? 'مكتمل' : `قيد المعالجة (${job.progress}%)`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestore(job)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#9E7316] hover:bg-[#825D10] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>فتح</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === job.id}
                      onClick={() => void handleDelete(job.id)}
                      title="حذف من السجل"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#F5B7B1] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-2 py-1.5 text-[11px] font-semibold text-[#991B1B] dark:text-[#FCA5A5] disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
