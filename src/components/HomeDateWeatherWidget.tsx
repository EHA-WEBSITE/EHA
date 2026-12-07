import {useEffect, useState} from 'react';
import {CalendarDays, Clock, CloudSun, LocateFixed, Wind} from 'lucide-react';
import {safeReadJson} from '../utils/apiClient';

interface WeatherSnapshot {
  tempC: number;
  windKmh: number;
  conditionAr: string;
  locationLabel: string;
  updatedAt: number;
}

function mapWeatherCodeAr(code: number): string {
  if (code === 0) return 'سماء صافية';
  if (code === 1 || code === 2) return 'غائم جزئياً';
  if (code === 3) return 'غائم';
  if (code === 45 || code === 48) return 'ضباب خفيف';
  if (code >= 51 && code <= 67) return 'أمطار خفيفة إلى متوسطة';
  if (code >= 71 && code <= 77) return 'تساقط ثلوج';
  if (code >= 80 && code <= 82) return 'زخات مطر';
  if (code >= 95) return 'عواصف رعدية';
  return 'طقس معتدل';
}

export function HomeDateWeatherWidget() {
  const [now, setNow] = useState<Date>(() => new Date());
  const [locating, setLocating] = useState(false);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(() => {
    try {
      const cached = localStorage.getItem('eha_weather_cache_v1');
      if (cached) return JSON.parse(cached) as WeatherSnapshot;
    } catch {}
    return null;
  });

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  const fetchWeatherAt = async (lat: number, lon: number, locationLabel: string) => {
    try {
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,wind_speed_10m`
      );
      if (!res.ok) return;
      const data = await safeReadJson<{
        current?: {temperature_2m?: number; weather_code?: number; wind_speed_10m?: number};
      }>(res, {});
      if (!data.current) return;
      const snap: WeatherSnapshot = {
        tempC: Math.round(Number(data.current.temperature_2m ?? 25)),
        windKmh: Math.round(Number(data.current.wind_speed_10m ?? 10)),
        conditionAr: mapWeatherCodeAr(Number(data.current.weather_code ?? 0)),
        locationLabel,
        updatedAt: Date.now(),
      };
      setWeather(snap);
      try {
        localStorage.setItem('eha_weather_cache_v1', JSON.stringify(snap));
      } catch {}
    } catch {
      // offline fallback keeps cached snapshot
    }
  };

  useEffect(() => {
    const cachedFresh = weather && Date.now() - weather.updatedAt < 15 * 60 * 1000;
    if (!cachedFresh) {
      // Silently default to Baghdad weather without triggering annoying geolocation permission prompts
      void fetchWeatherAt(33.3152, 44.3661, 'بغداد');
    }
  }, []);

  const handleManualUseMyLocation = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator) || locating) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await fetchWeatherAt(
          Number(pos.coords.latitude.toFixed(4)),
          Number(pos.coords.longitude.toFixed(4)),
          'موقعك الحالي'
        );
        setLocating(false);
      },
      () => {
        setLocating(false);
        void fetchWeatherAt(33.3152, 44.3661, 'بغداد');
      },
      {timeout: 6000, maximumAge: 600_000}
    );
  };

  return (
    <div className="mt-6 w-full max-w-4xl mx-auto grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* Clock & Day */}
      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-3.5 flex items-center justify-between gap-3 shadow-xs">
        <div>
          <div className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
            الساعة واليوم
          </div>
          <div className="mt-0.5 font-mono text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC] tabular-nums" dir="ltr">
            {now.toLocaleTimeString('ar-IQ', {hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true})}
          </div>
          <div className="text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
            {now.toLocaleDateString('ar-IQ', {weekday: 'long'})}
          </div>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
          <Clock className="h-4 w-4" />
        </div>
      </div>

      {/* Hijri & Gregorian Date */}
      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-3.5 flex items-center justify-between gap-3 shadow-xs">
        <div>
          <div className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
            التاريخ الهجري والميلادي
          </div>
          <div className="mt-0.5 text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#F8FAFC]">
            {now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
          <div className="text-[11px] font-medium text-[#5C4B24] dark:text-[#CBD5E1]">
            {now.toLocaleDateString('ar-IQ', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </div>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
          <CalendarDays className="h-4 w-4" />
        </div>
      </div>

      {/* Weather */}
      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-3.5 flex items-center justify-between gap-3 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
              الطقس الآن {weather ? `· ${weather.locationLabel}` : ''}
            </span>
            <button
              type="button"
              onClick={handleManualUseMyLocation}
              disabled={locating}
              title="تحديث الطقس حسب موقعي الحالي"
              className="inline-flex items-center gap-0.5 rounded border border-[#E5D9AD] dark:border-[#475569] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B5A32] dark:text-[#CBD5E1] hover:border-[#9E7316] cursor-pointer disabled:opacity-50"
            >
              <LocateFixed className="h-2.5 w-2.5" />
              <span>{locating ? '...' : 'موقعي'}</span>
            </button>
          </div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-mono text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC]" dir="ltr">
              {weather ? `${weather.tempC}°C` : '—'}
            </span>
            <span className="text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1]">
              {weather ? weather.conditionAr : 'جاري قراءة الطقس...'}
            </span>
          </div>
          {weather && (
            <div className="inline-flex items-center gap-1 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
              <Wind className="h-3 w-3" />
              <span>الرياح: {weather.windKmh} كم/س</span>
            </div>
          )}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#9E7316]">
          <CloudSun className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
