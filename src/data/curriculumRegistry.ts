import {
  ECG_DISCIPLINE,
  ENGLISH_DISCIPLINE,
  OSCE_DISCIPLINE,
  PHARMACOLOGY_DISCIPLINE,
} from './curriculumMedicalA';
import {
  MEDICINE_DISCIPLINE,
  OBGYN_DISCIPLINE,
  PEDIATRICS_DISCIPLINE,
  SURGERY_DISCIPLINE,
} from './curriculumMedicalB';
import {CurriculumDiscipline, CurriculumDisciplineId} from './curriculumTypes';
import {EHA_INSTITUTIONS} from './ehaInstitutions';

export const CURRICULUM_DISCIPLINES: CurriculumDiscipline[] = [
  OSCE_DISCIPLINE,
  PHARMACOLOGY_DISCIPLINE,
  ENGLISH_DISCIPLINE,
  OBGYN_DISCIPLINE,
  MEDICINE_DISCIPLINE,
  SURGERY_DISCIPLINE,
  PEDIATRICS_DISCIPLINE,
  ECG_DISCIPLINE,
];

export const DISCIPLINE_BY_ID: Record<CurriculumDisciplineId, CurriculumDiscipline> = {
  osce: OSCE_DISCIPLINE,
  pharmacology: PHARMACOLOGY_DISCIPLINE,
  english: ENGLISH_DISCIPLINE,
  obgyn: OBGYN_DISCIPLINE,
  medicine: MEDICINE_DISCIPLINE,
  surgery: SURGERY_DISCIPLINE,
  pediatrics: PEDIATRICS_DISCIPLINE,
  ecg: ECG_DISCIPLINE,
};

export interface SiteSearchResult {
  id: string;
  sectionId:
    | 'voiceover'
    | 'handout'
    | 'transcribe'
    | 'medical'
    | 'video'
    | 'cartoon'
    | 'images'
    | 'handwriting'
    | 'flashcards'
    | 'converter'
    | 'file-compressor'
    | 'proofreader'
    | 'pharmacology'
    | 'english'
    | 'obgyn'
    | 'medicine'
    | 'surgery'
    | 'pediatrics'
    | 'ecg'
    | 'osce'
    | 'watermarker'
    | 'study-space'
    | 'profile'
    | 'eha-d'
    | 'shared-lectures'
    | 'downloader'
    | 'video-summary'
    | 'video-to-slides'
    | 'ppt-studio'
    | 'research'
    | 'users';
  topicId?: string;
  departmentId?: string;
  title: string;
  subtitle: string;
  groupLabel: string;
}

const STATIC_TOOL_ENTRIES: Array<SiteSearchResult & {keywords: string[]}> = [
  {
    id: 'tool-voiceover',
    sectionId: 'voiceover',
    title: 'التعليق الصوتي متعدد اللغات',
    subtitle: 'عربي عراقي ومصري وفصحى + ٥ لغات · ولد وبنية · WAV / MP3 / MP4',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['صوت', 'تعليق', 'voiceover', 'tts', 'iraqi', 'mp3', 'wav'],
  },
  {
    id: 'tool-handout',
    sectionId: 'handout',
    title: 'تلخيص الملازم والملفات',
    subtitle: 'تلخيص قليل/متوسط/كثير، صور تعليمية، وأسئلة MCQs من PDF و PPTX',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['ملزمة', 'تلخيص', 'pdf', 'pptx', 'mcqs', 'handout', 'summary'],
  },
  {
    id: 'tool-transcribe',
    sectionId: 'transcribe',
    title: 'تفريغ المحاضرات الصوتية',
    subtitle: 'تحويل الصوت لكتابة دقيقة كاملة مع تظليل وتصدير PNG / PDF / Word',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['تفريغ', 'صوت', 'محاضرة', 'transcribe', 'audio', 'highlights'],
  },
  {
    id: 'tool-medical',
    sectionId: 'medical',
    title: 'الملخصات الطبية المخصصة',
    subtitle: 'تحويل أي نص أو PDF أو صور طبية لملخص سريري شامل مع تضمين أبحاث PubMed',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['ملخص طبي', 'medical summary', 'slides', 'pubmed'],
  },
  {
    id: 'tool-research',
    sectionId: 'research',
    title: 'أحدث الأبحاث العلمية (PubMed & المجلات المحكمة)',
    subtitle: 'بحث وقراءة أحدث أبحاث NEJM و Lancet و JAMA و Cochrane بالعربية أو الإنجليزية أو مكس وتلخيصها',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['ابحاث', 'أبحاث', 'pubmed', 'research', 'journal', 'nejm', 'lancet', 'cochrane', 'ترجمة'],
  },
  {
    id: 'tool-ppt-studio',
    sectionId: 'ppt-studio',
    title: 'مولد العروض التقديمية PPT',
    subtitle: 'قوالب Canva وانتقالات Morph حقيقية مع اختيار العربية RTL أو الإنجليزية LTR',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['بوربوينت', 'powerpoint', 'pptx', 'slides', 'canva', 'morph'],
  },
  {
    id: 'tool-video',
    sectionId: 'video',
    title: 'صانع الفيديو التعليمي',
    subtitle: 'تحويل المحاضرات والنصوص والـ PDF لفيديو HD MP4 بصوت ورسوم',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['فيديو', 'video', 'mp4', 'educational video'],
  },
  {
    id: 'tool-cartoon',
    sectionId: 'cartoon',
    title: 'توليد أفلام كارتون تعليمية',
    subtitle: 'صناعة فيلم كارتون متحرك بشخصيات وحوار وألوان تعليمية بصيغة MP4',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['كارتون', 'افلام كارتون', 'انمي', 'cartoon', 'animation', 'movie', 'mp4'],
  },
  {
    id: 'tool-images',
    sectionId: 'images',
    title: 'توليد الصور والرسوم الإبداعية',
    subtitle: 'صور مرسومة · أعضاء جسم الإنسان · صور حقيقية · إنفوجرافيك',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['صور', 'توليد', 'أعضاء', 'جسم الإنسان', 'organs', 'drawn', 'realistic'],
  },
  {
    id: 'tool-handwriting',
    sectionId: 'handwriting',
    title: 'تحويل الكتابة اليدوية إلى PDF وصور مطبوعة',
    subtitle: 'تصوير الدفاتر والملاحظات وتحويلها لملف مطبوع بوضوح',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['خط اليد', 'كتابة يدوية', 'ocr', 'handwriting', 'pdf'],
  },
  {
    id: 'tool-flashcards',
    sectionId: 'flashcards',
    title: 'فلاش كارد',
    subtitle: 'توليد حتى ٢٠٠ بطاقة مراجعة (سؤال واحد/بطاقة) وتنزيلها PDF / Word / CSV / PNG',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['فلاش كارد', 'بطاقات', 'flashcards', 'anki', 'active recall', 'csv'],
  },
  {
    id: 'tool-watermarker',
    sectionId: 'watermarker',
    title: 'الكتابة على الصور والخطوط والفلاتر',
    subtitle: 'رفع صورة والكتابة عليها بالسحب المباشر والخطوط العربية والإنكليزية والتركية',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['كتابة على الصور', 'خطوط', 'فلاتر', 'صور', 'watermarker', 'fonts'],
  },
  {
    id: 'tool-converter',
    sectionId: 'converter',
    title: 'تحويل صيغ الملفات',
    subtitle: 'تحويل شامل بين PDF و Word و PowerPoint والصوتيات والفيديو والصور',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['تحويل', 'صيغ', 'mp3', 'mp4', 'pdf', 'word', 'docx', 'pptx', 'converter'],
  },
  {
    id: 'tool-video-to-slides',
    sectionId: 'video-to-slides',
    title: 'تحويل الفيديو إلى سلايدات (PPT / PDF)',
    subtitle: 'استخراج شرائح المحاضرة من الفيديو مطابقة تماماً للأصل مع خيار شعار EHA أو تحويل الشرح الصوتي',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['سلايدات', 'شرائح', 'بوربوينت', 'فيديو', 'يوتيوب', 'slides', 'pptx', 'pdf', 'eha'],
  },
  {
    id: 'tool-file-compressor',
    sectionId: 'file-compressor',
    title: 'ضغط الملفات الذكي',
    subtitle: 'ضغط الفيديو والصوت وPDF وPPT والصور بأحجام كبيرة بدون فقدان الجودة',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['ضغط', 'تصغير', 'حجم', 'ملفات', 'compress', 'compressor', 'pdf', 'mp4', 'ppt', 'pptx'],
  },
  {
    id: 'tool-proofreader',
    sectionId: 'proofreader',
    title: 'التدقيق الإملائي والتحريك',
    subtitle: 'تصحيح الأخطاء الإملائية وإضافة التشكيل والحركات وتصدير Word / PDF / PNG',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['تدقيق', 'املاء', 'إملاء', 'تحريك', 'تشكيل', 'حركات', 'proofread', 'tashkeel'],
  },
  {
    id: 'tool-shared-lectures',
    sectionId: 'shared-lectures',
    title: 'مكتبة المحاضرات المشتركة',
    subtitle: 'رفع وتنزيل ومشاركة المحاضرات والملازم بين جميع مستخدمي المنصة',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['مكتبة', 'محاضرات', 'ملازم', 'مشاركة', 'shared', 'lectures', 'library'],
  },
  {
    id: 'tool-downloader',
    sectionId: 'downloader',
    title: 'تنزيل الفيديوهات والصور من أي موقع',
    subtitle: 'ألصق رابط أي فيديو أو صورة من يوتيوب أو تيك توك أو إنستغرام أو غيرها لتحميله مباشرة',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['تنزيل', 'تحميل', 'فيديو', 'صورة', 'رابط', 'downloader', 'youtube', 'tiktok', 'instagram'],
  },
  {
    id: 'tool-video-summary',
    sectionId: 'video-summary',
    title: 'تلخيص الفيديوهات الطويلة',
    subtitle: 'رفع فيديو طويل أو وضع رابطه وتلخيصه (عربي / إنكليزي / مكس) بحجم قليل أو وسط أو كثير',
    groupLabel: 'أدوات الإنتاج والتلخيص',
    keywords: ['تلخيص', 'فيديو', 'طويل', 'محاضرة', 'video summary', 'summarize'],
  },
  {
    id: 'space-study',
    sectionId: 'study-space',
    title: 'المساحة الدراسية',
    subtitle: 'المهام، الجدول الدراسي، مؤقت التركيز والمؤقت المفتوح، الميتنج الجماعي، المصحف والأذكار',
    groupLabel: 'المساحة الدراسية',
    keywords: ['مهام', 'جدول', 'مؤقت', 'تركيز', 'ميتنج', 'فيديو', 'قرآن', 'أذكار', 'تسبيح'],
  },
  {
    id: 'user-profile',
    sectionId: 'profile',
    title: 'الملف الشخصي',
    subtitle: 'عرض التقدم والإحصاءات وتعديل الاسم واسم المستخدم والمعلومات',
    groupLabel: 'الحساب الشخصي',
    keywords: ['ملف شخصي', 'تقدم', 'حساب', 'profile', 'username'],
  },
];

export function searchSiteCatalog(rawQuery: string, isAdmin = false): SiteSearchResult[] {
  const q = rawQuery.trim().toLowerCase();
  const results: Array<{score: number; item: SiteSearchResult}> = [];

  if (!q) {
    // Return helpful featured quick destinations when input is empty
    const defaults: SiteSearchResult[] = [
      ...CURRICULUM_DISCIPLINES.map((d) => ({
        id: `disc-${d.id}`,
        sectionId: d.id,
        title: d.titleEn,
        subtitle: d.titleAr,
        groupLabel: d.badgeLabel,
      })),
      ...STATIC_TOOL_ENTRIES.slice(0, 4).map(({keywords: _k, ...rest}) => rest),
    ];
    return defaults;
  }

  for (const tool of STATIC_TOOL_ENTRIES) {
    const hay = `${tool.title} ${tool.subtitle} ${tool.keywords.join(' ')}`.toLowerCase();
    if (hay.includes(q)) {
      const score = tool.title.toLowerCase().includes(q) ? 95 : 70;
      const {keywords: _k, ...rest} = tool;
      results.push({score, item: rest});
    }
  }

  for (const disc of CURRICULUM_DISCIPLINES) {
    const discHay = `${disc.titleAr} ${disc.titleEn} ${disc.subtitle} ${disc.curriculumSource}`.toLowerCase();
    if (discHay.includes(q)) {
      results.push({
        score: 90,
        item: {
          id: `disc-${disc.id}`,
          sectionId: disc.id,
          title: disc.titleEn,
          subtitle: `${disc.titleAr} · ${disc.curriculumSource}`,
          groupLabel: disc.badgeLabel,
        },
      });
    }

    for (const topic of disc.topics) {
      const topicHay = [
        topic.titleAr,
        topic.titleEn,
        topic.category,
        topic.summarySimple,
        ...topic.keyPoints,
        ...topic.managementOrRules,
        ...topic.examPearls,
        ...topic.keywords,
      ]
        .join(' ')
        .toLowerCase();
      if (topicHay.includes(q)) {
        const titleHit =
          topic.titleAr.toLowerCase().includes(q) ||
          topic.titleEn.toLowerCase().includes(q) ||
          topic.keywords.some((k) => k.toLowerCase().includes(q));
        results.push({
          score: titleHit ? 100 : 75,
          item: {
            id: `${disc.id}-${topic.id}`,
            sectionId: disc.id,
            topicId: topic.id,
            title: topic.titleEn,
            subtitle: `${disc.titleEn} · ${topic.titleAr}`,
            groupLabel: disc.titleEn,
          },
        });
      }
    }
  }

  if (isAdmin) {
    for (const inst of EHA_INSTITUTIONS) {
      const hay = `${inst.name} ${inst.code} eha-d`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          score: 88,
          item: {
            id: `ehad-${inst.id}`,
            sectionId: 'eha-d',
            departmentId: inst.id,
            title: inst.code ? `${inst.name} (${inst.code})` : inst.name,
            subtitle: 'بوابة EHA-D لحفظ ومراجعة المستندات والصور',
            groupLabel: 'EHA-D',
          },
        });
      }
    }
  }

  if (isAdmin && 'المستخدمون إدارة الحسابات users'.includes(q)) {
    results.push({
      score: 80,
      item: {
        id: 'admin-users',
        sectionId: 'users',
        title: 'إدارة المستخدمين',
        subtitle: 'إضافة وحذف المستخدمين وتعيين الصلاحيات',
        groupLabel: 'الإدارة',
      },
    });
  }

  return results
    .sort((a, b) => b.score - a.score)
    .slice(0, 24)
    .map((r) => r.item);
}
