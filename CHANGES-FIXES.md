# EHA - Fixes applied (Dec 7, 2026)

## Security
1. **Session forgery (critical)** - `server/ehaStore.ts`: tokens signed with a key derived from public
   project ids were always accepted. Now they are rejected as soon as `AUTH_SECRET` is configured.
   Old encrypted subscriber passcodes still decrypt after you set it (fallback keys added).
2. **Stored XSS** - `server.ts` (`/api/shared-lectures/:id/download`): an uploaded HTML/XML/JS file could be
   opened inline on the site origin. Such files are now download-only. SVG is never rendered inline.
3. **Login brute force / DoS** - `server.ts`: failed-login throttling (10 per account and 40 per IP per
   15 minutes). Registration limit lowered from 1000 to 60 per IP per 15 minutes.
4. **Huge anonymous bodies** - `/api/auth/*` now accepts at most 256 KB (was 500 MB for every route).
5. **Secrets leaking into source export** - `/api/admin/export-source-zip` no longer includes `eha-data/`
   (`.hmac-secret`, users backup, uploads).
6. Safe response headers added (`nosniff`, `Referrer-Policy`), `X-Powered-By` removed, stray WebSocket
   upgrade requests are closed in production.
7. **SVG sanitizer** - `src/utils/sanitizeSvg.ts` (DOM allow-list) replaces the bypassable regex version
   in `CurriculumStudioSection.tsx`.

## Fixes
- Range requests `bytes=-N` on shared lecture downloads returned the wrong bytes.

## Config
- `.env.example` documents `AUTH_SECRET`; PWA manifest now declares `lang: ar` and `dir: rtl`.

## You must do
- Add a secret named `AUTH_SECRET` (32+ random characters) in AI Studio > Settings > Secrets.
  Everyone will need to log in once after that.
- Never commit or share the `eha-data/` folder (it is already in `.gitignore`).

---

## الدفعة الثانية (Round 2)

### 1) مشكلة إعادة التحميل (Reload) — حل جذري
الأسباب التي وُجدت في الكود:
- السيرفر كان يرجع `index.html` (حالة 200) عند طلب ملف `/assets/...js` غير موجود، فيفشل المتصفح بتحميل الجزء ويدخل في لوب reload. الآن يرجع 404 حقيقي.
- `getActiveBuildId()` كان يرجع وقت تشغيل السيرفر إذا غاب `dist/.build-id`؛ كل نسخة سيرفر لها رقم مختلف فيظن المتصفح أن هناك تحديثاً جديداً باستمرار. الآن يرجع قيمة فارغة (تُتجاهل).
- `controllerchange` كان يعيد تحميل الصفحة حتى عند أول زيارة. الآن لا يعيد التحميل.
- التحديث كان يُطبَّق فوراً وأنت تكتب. الآن يُؤجَّل حتى ترجع للتبويب بعد 20 ثانية على الأقل وبدون نص مكتوب.
- ملف جديد `src/utils/safeReload.ts`: كل إعادة تحميل تلقائية بحد أقصى مرتين كل 10 دقائق، وبعدها تظهر شاشة الخطأ بزر يدوي بدل اللوب.
- فحص النسخة صار كل 5 دقائق بدل دقيقة.

### 2) جودة الذكاء الاصطناعي
- كل استدعاءات النص تحاول أولاً النموذج الأقوى (`GEMINI_QUALITY_MODEL`، الافتراضي `gemini-4-hydrogen`) مع تفكير متوسط، وإذا لم يتوفر أو فشل تنتقل تلقائياً للنموذج السريع. لإرجاع السرعة: `EHA_AI_QUALITY=fast`.
- متغيرات جديدة: `GEMINI_FAST_MODEL`, `GEMINI_QUALITY_MODEL`, `GEMINI_MAX_CONCURRENCY`.
- ملاحظة: حدود Google للمفتاح لا يمكن إزالتها من الكود.

### 3) أداة البوربوينت
- ملف جديد `src/utils/pptDeckExporter.ts`: يصدّر PPTX بتخطيطات حقيقية (غلاف، نقاط، عمودين، بطاقات، خطوات، أرقام، جدول، اقتباس، شكراً) مع دعم RTL كامل ولوحة ألوان القالب.
- السيرفر يطلب من الذكاء الاصطناعي تخطيطاً لكل شريحة (`normalizePptSlide`) وبمستوى الجودة العالي.
- `PptStudioSection.tsx` يستخدم المُصدِّر الجديد، وإذا فشل يرجع تلقائياً للقديم.

### 4) معاينة الرابط
- `index.html` فيه وسوم og/twitter مع صورة، والسيرفر يضع الرابط المطلق حسب نطاق الموقع.

### 5) تحديثات إضافية (الدفعة الثالثة)
- **البوربوينت:** عدد الشرائح من 1 إلى 60 بالكتابة؛ العروض الطويلة تتولد على دفعات من 12 شريحة. قائمة انتقالات (Morph / Fade / Push / Wipe / Zoom / Split). لوحة تعديل للشريحة: العنوان والنقاط والخلاصة، إضافة حتى 3 صور، إضافة/حذف/نقل الشرائح (الصور تدخل ملف PPTX فقط، لا ملف PDF).
- **الصور:** توليد صور حقيقية بنموذج `GEMINI_IMAGE_MODEL` (الافتراضي `gemini-2.5-flash-image`)، وإذا لم يتوفر على المفتاح يرجع تلقائياً لرسم SVG. لإيقافه: `EHA_IMAGE_RASTER=off`.
- **تحميل يوتيوب:** `bin/yt-dlp` يُشغَّل الآن عبر `python3` (كان ملفاً بلا صلاحية تنفيذ)، ويحاول تحديث نفسه عند التشغيل وكل 24 ساعة (`EHA_YTDLP_AUTOUPDATE=off` للإيقاف).
- **الفيديو التعليمي:** الحد الأقصى للشرائح من 12 إلى 40.

### 6) الدفعة الرابعة
- **نتائج ثابتة:** كل استدعاءات النص تستخدم `temperature` منخفضة (0.2) و`seed` ثابت، والتفريغ الصوتي `temperature=0`. يمكن تغييرها بـ `EHA_AI_TEMPERATURE` و`EHA_AI_SEED`.
- **بدون حدود عملية:** مهلة ffmpeg في تقسيم الصوت وتحويل الفيديو لسلايدات صارت 180 دقيقة (`EHA_MEDIA_TIMEOUT_MIN`)، وحد التحميل من الروابط 8GB (`EHA_MAX_REMOTE_MEDIA_MB`)، وأقصى عدد سلايدات من فيديو 400 (`EHA_MAX_VIDEO_SLIDES`)، وخطوة أخذ العينات تكبر مع طول الفيديو.
- **قوالب حسب الموضوع:** 8 قوالب جديدة (طبي، قلب، أعصاب، أدوية، مختبر، تقنية، قانون/إدارة، تاريخ/أدب) مع اختيار تلقائي من محتوى العرض (`src/utils/pptTopicTheme.ts`)، ويمكن إيقافه من الواجهة.
