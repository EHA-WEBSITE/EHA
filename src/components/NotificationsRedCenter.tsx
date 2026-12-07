import {Bell, RefreshCw, UserPlus} from 'lucide-react';
import {AuthUser} from './AuthGate';

interface NotificationsRedCenterProps {
  pendingUsersCount: number;
  currentUser: AuthUser;
  onOpenUsers: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function NotificationsRedCenter({
  pendingUsersCount,
  currentUser,
  onOpenUsers,
  onRefresh,
  refreshing = false,
}: NotificationsRedCenterProps) {
  if (currentUser.role !== 'admin') return null;

  return (
    <div className="rounded-2xl border-2 border-[#DC2626] bg-[#FEF2F2] dark:bg-[#450A0A]/40 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DC2626]/30 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DC2626] text-white animate-pulse">
            <Bell className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#991B1B] dark:text-[#FCA5A5]">
              مركز الإشعارات والتنبيهات الفورية (طلبات التسجيل)
            </h3>
            <p className="text-xs text-[#7F1D1D] dark:text-[#F87171]">
              جميع الإشعارات والطلبات الجديدة تظهر باللون الأحمر للمتابعة السريعة
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {pendingUsersCount > 0 && (
            <span className="rounded-full bg-[#DC2626] px-3 py-1 text-xs font-bold text-white shadow">
              {pendingUsersCount} طلب جديد بانتظار الموافقة
            </span>
          )}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'جاري التحديث...' : 'تحديث الطلبات'}</span>
            </button>
          )}
        </div>
      </div>

      {pendingUsersCount === 0 ? (
        <div className="rounded-xl border border-[#DC2626]/20 bg-white/60 dark:bg-[#1E293B]/60 p-6 text-center text-xs text-[#991B1B] dark:text-[#FCA5A5]">
          لا توجد إشعارات أو طلبات معلقة حالياً. يتم تنبيهك فوراً باللون الأحمر وبجرس التنبيه عند تسجيل أي مستخدم جديد.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#1E293B] p-4 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#DC2626]/10 text-[#DC2626]">
                <UserPlus className="h-5 w-5" />
              </div>
              <div>
                <p className="font-bold text-xs sm:text-sm text-[#991B1B] dark:text-[#FCA5A5]">
                  يوجد {pendingUsersCount} مستخدم جديد تقدموا بطلبات لإنشاء حسابات في المنصة
                </p>
                <p className="text-[11px] text-[#6B5A32] dark:text-[#94A3B8] mt-0.5">
                  انقر على الزر أدناه لمراجعة بياناتهم والموافقة عليها فوراً.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenUsers}
              className="rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2.5 text-xs font-bold text-white shadow transition-colors cursor-pointer shrink-0"
            >
              مراجعة وقبول الطلبات
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
