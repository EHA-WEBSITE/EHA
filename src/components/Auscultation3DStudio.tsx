import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Activity,
  Eye,
  Heart,
  Info,
  Pause,
  Play,
  RotateCcw,
  Stethoscope,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';

export type AuscultationStationMode = 'heart' | 'lung';

type HeartSynthType =
  | 'normal'
  | 'split_s2_phys'
  | 'split_s2_fixed'
  | 's3_gallop'
  | 's4_gallop'
  | 'as_murmur'
  | 'ar_murmur'
  | 'mr_murmur'
  | 'ms_murmur'
  | 'mvp'
  | 'tr_murmur'
  | 'ps_murmur'
  | 'pda_murmur'
  | 'pericardial_rub';

type LungSynthType =
  | 'vesicular'
  | 'bronchial'
  | 'bronchovesicular'
  | 'fine_crackles'
  | 'coarse_crackles'
  | 'wheeze_exp'
  | 'rhonchi'
  | 'stridor'
  | 'pleural_rub'
  | 'diminished';

interface AuscultationPreset {
  id: string;
  station: AuscultationStationMode;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  pinLabel: string;
  siteAr: string;
  siteEn: string;
  chestpiece: 'diaphragm' | 'bell';
  patientPositionAr: string;
  timingAr: string;
  pitchAr: string;
  radiationAr: string;
  keyFeaturesAr: string[];
  causesAr: string[];
  /** theta (rad): 0 = mid-anterior, +PI/2 = patient left (+X), -PI/2 = patient right (-X), PI = posterior spine */
  theta: number;
  /** vertical coordinate on torso [-0.85 .. 0.92], >0.74 maps onto neck/trachea */
  y: number;
  isNeck?: boolean;
  isPosterior?: boolean;
  defaultRate: number;
  heartSynth?: HeartSynthType;
  lungSynth?: LungSynthType;
}

const HEART_PRESETS: AuscultationPreset[] = [
  {
    id: 'heart-normal-apex',
    station: 'heart',
    nameAr: 'صوتا القلب الطبيعيان S1 و S2 (القمة)',
    nameEn: 'Normal S1 & S2 (Apex)',
    categoryAr: 'أصوات أساسية',
    pinLabel: 'Apex (M)',
    siteAr: 'قمة القلب — الورب الخامس الأيسر على خط منتصف الترقوة (Left 5th ICS, MCL)',
    siteEn: 'Left 5th ICS Midclavicular Line (Mitral Area)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي بزاوية 30°–45° أو مستلقي على الظهر',
    timingAr: 'S1 عند بداية الانقباض (إغلاق التاجي والثلاثي الشرف) · S2 عند بداية الانبساط (الأبهري والرئوي)',
    pitchAr: 'واضح ومحدد (Lub-Dub) — S1 أعلى وأشد قليلاً في القمة',
    radiationAr: 'صوت طبيعي غير منتشر',
    keyFeaturesAr: [
      'إيقاع منتظم (Lub-Dub) يتزامن فيه S1 مع النبض السباتي (Carotid pulse).',
      'S1 ينتج عن انغلاق الصمام التاجي (M1) ثم ثلاثي الشرف (T1).',
      'فترة الانقباض (Systole) أقصر من فترة الانبساط (Diastole) في النبض الطبيعي.',
    ],
    causesAr: ['فحص قلبي طبيعي سليم (Normal physiological closure of AV & semilunar valves)'],
    theta: 0.42,
    y: -0.22,
    defaultRate: 72,
    heartSynth: 'normal',
  },
  {
    id: 'heart-normal-aortic',
    station: 'heart',
    nameAr: 'بؤرة الصمام الأبهري — S2 طبيعي (A2)',
    nameEn: 'Normal Aortic Area (A2)',
    categoryAr: 'أصوات أساسية',
    pinLabel: 'Aortic R2',
    siteAr: 'الورب الثاني الأيمن بمحاذاة القص (Right 2nd ICS Sternal Border)',
    siteEn: 'Right 2nd Intercostal Space, Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي بزاوية 30° أو جالس',
    timingAr: 'S2 أعلى وأوضح من S1 في قاعدة القلب',
    pitchAr: 'حاد وواضح (S2 > S1)',
    radiationAr: 'فحص قاعدة القلب الأساسية',
    keyFeaturesAr: [
      'قاعدة القلب (Base): يكون الصوت الثاني S2 أعلى شدة من S1.',
      'يُفحص باستخدام غشاء السماعة (Diaphragm) بضغط ثابت.',
    ],
    causesAr: ['انغلاق الصمام الأبهري السليم في نهاية الانقباض البطيني'],
    theta: -0.21,
    y: 0.34,
    defaultRate: 72,
    heartSynth: 'normal',
  },
  {
    id: 'heart-split-s2-phys',
    station: 'heart',
    nameAr: 'انقسام S2 الفسيولوجي (Physiological Split S2)',
    nameEn: 'Physiological Split S2',
    categoryAr: 'أصوات أساسية',
    pinLabel: 'Pulm L2',
    siteAr: 'الورب الثاني الأيسر بمحاذاة القص (Left 2nd ICS — البؤرة الرئوية)',
    siteEn: 'Left 2nd ICS Sternal Border (Pulmonic Area)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي أو جالس مع شهيق هادئ عميق',
    timingAr: 'انقسام A2 ثم P2 يظهر أو يزداد مع الشهيق ويختفي مع الزفير',
    pitchAr: 'حاد قصير متتابع (Lub — Tu-Dub أثناء الشهيق)',
    radiationAr: 'متمركز في البؤرة الرئوية L 2nd ICS',
    keyFeaturesAr: [
      'أثناء الشهيق يزداد العود الوريدي للبطين الأيمن فيتأخر انغلاق الصمام الرئوي P2.',
      'أثناء الزفير يتوحد A2 و P2 في صوت واحد.',
      'علامة فسيولوجية طبيعية تماماً خصوصاً لدى الشباب.',
    ],
    causesAr: ['ظاهرة فسيولوجية طبيعية مع التنفس (Delayed P2 on inspiration)'],
    theta: 0.21,
    y: 0.34,
    defaultRate: 70,
    heartSynth: 'split_s2_phys',
  },
  {
    id: 'heart-split-s2-fixed',
    station: 'heart',
    nameAr: 'انقسام S2 الثابت الواسع (Fixed Split S2 — ASD)',
    nameEn: 'Fixed Wide Split S2 (ASD)',
    categoryAr: 'أصوات مضافة وانقسامات',
    pinLabel: 'ASD L2',
    siteAr: 'الورب الثاني الأيسر بمحاذاة القص (Left 2nd ICS)',
    siteEn: 'Left 2nd ICS Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي مع المراقبة خلال الشهيق والزفير',
    timingAr: 'فجوة ثابتة بين A2 و P2 لا تتغير بين الشهيق والزفير',
    pitchAr: 'نغمة مزدوجة ثابتة (Lub — Tu-Dub دائماً)',
    radiationAr: 'البؤرة الرئوية L 2nd ICS',
    keyFeaturesAr: [
      'يبقى الانقسام واضحاً وثابتاً سواء في الشهيق أو الزفير.',
      'العلامة السماعية الكلاسيكية لعيب الحاجز الأذيني (ASD).',
    ],
    causesAr: ['Atrial Septal Defect (ASD)', 'Right Ventricular Volume Overload'],
    theta: 0.23,
    y: 0.31,
    defaultRate: 76,
    heartSynth: 'split_s2_fixed',
  },
  {
    id: 'heart-s3',
    station: 'heart',
    nameAr: 'الصوت الثالث S3 — خبب البطين (Ventricular Gallop)',
    nameEn: 'S3 Gallop ("Ken-tuck-y")',
    categoryAr: 'أصوات مضافة وانقسامات',
    pinLabel: 'S3 Apex',
    siteAr: 'قمة القلب (Left 5th ICS MCL) باستخدام الجرس (Bell)',
    siteEn: 'Apex (Left 5th ICS MCL) — Bell lightly applied',
    chestpiece: 'bell',
    patientPositionAr: 'الاستلقاء على الجانب الأيسر (Left Lateral Decubitus) في نهاية الزفير',
    timingAr: 'مبكر في الانبساط بعد S2 مباشرة — إيقاع ثلاثي يشبه كلمة Ken-tuck-y',
    pitchAr: 'منخفض خافت ومكتوم (يُسمع بالجرس برفق بدون ضغط قوي)',
    radiationAr: 'متمركز في قمة القلب فقط',
    keyFeaturesAr: [
      'يحدث أثناء الامتلاء البطيني السريع (Rapid Ventricular Filling).',
      'يُعد طبيعياً تحت عمر 40 سنة أو لدى الرياضيين والحوامل، ومرضياً فوق الـ40.',
      'أول علامة سماعية لفشل القلب الاحتقاني وزيادة الحمل الحجمي.',
    ],
    causesAr: [
      'Heart Failure (HFrEF — Volume overload)',
      'Severe Mitral Regurgitation',
      'Physiological in <40 yrs / Pregnancy',
    ],
    theta: 0.44,
    y: -0.24,
    defaultRate: 88,
    heartSynth: 's3_gallop',
  },
  {
    id: 'heart-s4',
    station: 'heart',
    nameAr: 'الصوت الرابع S4 — خبب الأذين (Atrial Gallop)',
    nameEn: 'S4 Gallop ("Ten-nes-see")',
    categoryAr: 'أصوات مضافة وانقسامات',
    pinLabel: 'S4 Apex',
    siteAr: 'قمة القلب (Left 5th ICS MCL) باستخدام الجرس (Bell)',
    siteEn: 'Apex (Left 5th ICS MCL) — Bell lightly applied',
    chestpiece: 'bell',
    patientPositionAr: 'الاستلقاء على الجانب الأيسر (Left Lateral Decubitus)',
    timingAr: 'قبيل الانقباض (Presystolic) مباشرة قبل S1 — إيقاع يشبه Ten-nes-see',
    pitchAr: 'منخفض التردد مكتوم (Low-pitched presystolic thud)',
    radiationAr: 'متمركز عند قمة القلب',
    keyFeaturesAr: [
      'ينتج عن انقباض أذين قوي ضد بطين أيسر متيبس وقليل المطاوعة.',
      'يغيب تماماً في الرجفان الأذيني (AFib) لأن الأذين لا ينقبض بفعالية!',
      'مؤشر مهم على تضخم البطين الأيسر أو الإقفار القلبي.',
    ],
    causesAr: [
      'Long-standing Hypertension (LVH)',
      'Aortic Stenosis',
      'Hypertrophic Cardiomyopathy / Acute Ischemia',
    ],
    theta: 0.40,
    y: -0.20,
    defaultRate: 80,
    heartSynth: 's4_gallop',
  },
  {
    id: 'heart-as',
    station: 'heart',
    nameAr: 'نفخة تضيق الصمام الأبهري (Aortic Stenosis)',
    nameEn: 'Aortic Stenosis (Crescendo-Decrescendo)',
    categoryAr: 'نفخات انقباضية (Systolic)',
    pinLabel: 'AS R2',
    siteAr: 'الورب الثاني الأيمن بمحاذاة القص (Right 2nd ICS — بؤرة الأبهر)',
    siteEn: 'Right 2nd ICS Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس ومائل للأمام في نهاية الزفير مع متابعة الانتشار نحو الرقبة',
    timingAr: 'انقباضية وسطية بشكل معيني (Crescendo-Decrescendo Ejection Systolic Murmur)',
    pitchAr: 'خشنة متوسطة-عالية التردد (Harsh, rasping systolic murmur) مع A2 خافت',
    radiationAr: 'تنتشر بقوة إلى الشريانين السباتيين (Radiates to Carotids)',
    keyFeaturesAr: [
      'ذروة متأخرة (Late-peaking) كلما زادت شدة التضيق، مع خفوت أو غياب A2.',
      'تترافق سريرياً مع نبض ضعيف بطيء الصعود (Pulsus parvus et tardus).',
      'الثالوث الكلاسيكي: ذبحة صدرية، غشي (Syncope)، وضيق نفس.',
    ],
    causesAr: ['Calcific Degenerative AS (كبار السن)', 'Bicuspid Aortic Valve', 'Rheumatic Heart Disease'],
    theta: -0.22,
    y: 0.35,
    defaultRate: 74,
    heartSynth: 'as_murmur',
  },
  {
    id: 'heart-mr',
    station: 'heart',
    nameAr: 'نفخة ارتجاع الصمام التاجي (Mitral Regurgitation)',
    nameEn: 'Mitral Regurgitation (Holosystolic)',
    categoryAr: 'نفخات انقباضية (Systolic)',
    pinLabel: 'MR Apex',
    siteAr: 'قمة القلب (Left 5th ICS MCL) باستخدام الغشاء (Diaphragm)',
    siteEn: 'Apex (Left 5th ICS Midclavicular Line)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي على الجانب الأيسر (Left Lateral Decubitus) في نهاية الزفير',
    timingAr: 'شاملة للانقباض (Holosystolic / Pansystolic) تبدأ مع S1 وتستمر حتى S2',
    pitchAr: 'عالية التردد، ناعمة نافخة (High-pitched blowing plateau)',
    radiationAr: 'تنتشر نحو الإبط الأيسر (Radiates to Left Axilla)',
    keyFeaturesAr: [
      'مستوى شدة ثابت (Plateau) طوال الانقباض ويطمس S1.',
      'يزداد مع مناورات زيادة المقاومة الطرفية (Handgrip increases MR).',
      'شائعة بعد احتشاء العضلة القلبية أو في تمدد البطين الأيسر.',
    ],
    causesAr: [
      'Mitral Valve Prolapse / Chordae Rupture',
      'Ischemic Papillary Muscle Dysfunction',
      'Rheumatic Heart Disease / Infective Endocarditis',
    ],
    theta: 0.46,
    y: -0.23,
    defaultRate: 82,
    heartSynth: 'mr_murmur',
  },
  {
    id: 'heart-mvp',
    station: 'heart',
    nameAr: 'تدلّي الصمام التاجي (Mitral Valve Prolapse)',
    nameEn: 'Mitral Valve Prolapse (Click-Murmur)',
    categoryAr: 'نفخات انقباضية (Systolic)',
    pinLabel: 'MVP',
    siteAr: 'قمة القلب (Left 5th ICS MCL)',
    siteEn: 'Apex (Left 5th ICS MCL)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مقارنة بين الاستلقاء والوقوف / مناورة فالسالفا (Valsalva)',
    timingAr: 'طقطقة منتصف الانقباض (Mid-systolic Click) تليها نفخة متأخرة حتى S2',
    pitchAr: 'طقطقة حادة قصيرة تليها نفخة متوسطة-عالية',
    radiationAr: 'متمركزة في القمة وأحياناً نحو الإبط',
    keyFeaturesAr: [
      'عند الوقوف أو فالسالفا (نقص حجم البطين): يتقدم الـ Click مبكراً وتطول النفخة!',
      'عند القرفصاء (Squatting — زيادة الحجم): يتأخر الـ Click وتقصر النفخة!',
    ],
    causesAr: ['Myxomatous Degeneration of Mitral Leaflets', 'Marfan / Ehlers-Danlos Syndrome'],
    theta: 0.43,
    y: -0.19,
    defaultRate: 78,
    heartSynth: 'mvp',
  },
  {
    id: 'heart-tr',
    station: 'heart',
    nameAr: 'ارتجاع الصمام ثلاثي الشرف (Tricuspid Regurgitation)',
    nameEn: 'Tricuspid Regurgitation (Carvallo Sign)',
    categoryAr: 'نفخات انقباضية (Systolic)',
    pinLabel: 'TR L4',
    siteAr: 'الورب الرابع الأيسر أسفل القص (Left Lower Sternal Border — 4th ICS)',
    siteEn: 'Left 4th ICS Lower Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي على الظهر — راقب التغير مع الشهيق العميق',
    timingAr: 'شاملة للانقباض (Holosystolic) تزداد شدتها مع الشهيق (Carvallo Sign)',
    pitchAr: 'نافخة متوسطة-عالية التردد',
    radiationAr: 'نحو الجانب الأيمن للقص وليس للإبط',
    keyFeaturesAr: [
      'علامة كارفالو (Carvallo Sign): تزداد شدة النفخة أثناء الشهيق لزيادة العود الوريدي للأيمن.',
      'تترافق مع موجات v ضخمة في الوريد الوداجي (Giant V waves in JVP) وكبد نابض.',
    ],
    causesAr: ['Pulmonary Hypertension / Cor Pulmonale', 'Infective Endocarditis (IVDU)', 'Ebstein Anomaly'],
    theta: 0.16,
    y: -0.14,
    defaultRate: 80,
    heartSynth: 'tr_murmur',
  },
  {
    id: 'heart-ps',
    station: 'heart',
    nameAr: 'تضيق الصمام الرئوي (Pulmonic Stenosis)',
    nameEn: 'Pulmonic Stenosis',
    categoryAr: 'نفخات انقباضية (Systolic)',
    pinLabel: 'PS L2',
    siteAr: 'الورب الثاني الأيسر بمحاذاة القص (Left 2nd ICS)',
    siteEn: 'Left 2nd ICS Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي أو جالس — تزداد مع الشهيق',
    timingAr: 'انقباضية قاذفة معينية (Crescendo-Decrescendo) مع P2 متأخر وخافت',
    pitchAr: 'خشنة متوسطة التردد',
    radiationAr: 'نحو الكتف الأيسر والترقوة اليسرى (على عكس الأبهر الذي ينتشر للرقبة)',
    keyFeaturesAr: [
      'أقوى ما تكون في L 2nd ICS ولا تنتشر إلى الشرايين السباتية.',
      'تزداد شدتها مع الشهيق وتتقارب مع طقطقة قذف رئوية مبكرة.',
    ],
    causesAr: ['Congenital Pulmonary Valve Stenosis', 'Noonan Syndrome', 'Carcinoid Heart Disease'],
    theta: 0.22,
    y: 0.35,
    defaultRate: 76,
    heartSynth: 'ps_murmur',
  },
  {
    id: 'heart-ar',
    station: 'heart',
    nameAr: 'ارتجاع الصمام الأبهري (Aortic Regurgitation)',
    nameEn: 'Aortic Regurgitation (Early Diastolic)',
    categoryAr: 'نفخات انبساطية (Diastolic)',
    pinLabel: 'AR Erb',
    siteAr: 'نقطة إيرب — الورب الثالث الأيسر بمحاذاة القص (Erb Point — Left 3rd ICS)',
    siteEn: "Erb's Point (Left 3rd ICS Sternal Border)",
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس، مائل للأمام، مع كتم النفس في نهاية الزفير (Sitting forward, full expiration)',
    timingAr: 'انبساطية مبكرة متناقصة (Early Diastolic Decrescendo) تبدأ فور S2',
    pitchAr: 'عالية التردد جداً ناعمة نافخة (High-pitched blowing) — تحتاج غشاء مشدود',
    radiationAr: 'نحو الحافة السفلية اليسرى للقص',
    keyFeaturesAr: [
      'يُفضّل فحصها في نقطة إيرب (L 3rd ICS) والمريض منحني للأمام مع حبس الزفير.',
      'تترافق مع اتساع ضغط النبض (Wide Pulse Pressure) ونبض المطرقة المائية (Water-hammer pulse).',
    ],
    causesAr: ['Aortic Root Dilatation / Hypertension', 'Bicuspid Valve / Endocarditis', 'Marfan / Aortic Dissection'],
    theta: 0.19,
    y: 0.14,
    defaultRate: 75,
    heartSynth: 'ar_murmur',
  },
  {
    id: 'heart-ms',
    station: 'heart',
    nameAr: 'تضيق الصمام التاجي (Mitral Stenosis)',
    nameEn: 'Mitral Stenosis (Opening Snap + Rumble)',
    categoryAr: 'نفخات انبساطية (Diastolic)',
    pinLabel: 'MS Bell',
    siteAr: 'قمة القلب (Left 5th ICS MCL) باستخدام الجرس (Bell)',
    siteEn: 'Apex (Left 5th ICS MCL) — Bell',
    chestpiece: 'bell',
    patientPositionAr: 'مستلقي على الجانب الأيسر (Left Lateral Decubitus) بنهاية الزفير',
    timingAr: 'S1 عالي + طقطقة انفتاح (Opening Snap) بعد S2 + قرقرة انبساطية متناقصة (Mid-diastolic Rumble)',
    pitchAr: 'منخفض التردد خشن كالرعد الخافت (Low-pitched diastolic rumble) بالجرس',
    radiationAr: 'متمركز بشدة في بقعة صغيرة عند القمة',
    keyFeaturesAr: [
      'كلما قصر الزمن بين S2 و Opening Snap كلما دلّ على تضيق أشد!',
      'تزداد قرقرة الانبساط مع التمرين الخفيف أو تقاطع الساقين.',
      'علامة كلاسيكية لحمى الروماتيزم (Rheumatic Mitral Stenosis).',
    ],
    causesAr: ['Rheumatic Heart Disease (>95%)', 'Severe Mitral Annular Calcification'],
    theta: 0.45,
    y: -0.21,
    defaultRate: 78,
    heartSynth: 'ms_murmur',
  },
  {
    id: 'heart-pda',
    station: 'heart',
    nameAr: 'القناة الشريانية المفتوحة (PDA — Machinery Murmur)',
    nameEn: 'Patent Ductus Arteriosus (Continuous)',
    categoryAr: 'نفخات مستمرة واحتكاكية',
    pinLabel: 'PDA L1',
    siteAr: 'أسفل الترقوة اليسرى / الورب الأول-الثاني الأيسر (Left Infraclavicular)',
    siteEn: 'Left Infraclavicular Area (1st–2nd ICS)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'مستلقي أو جالس',
    timingAr: 'نفخة مستمرة طوال الانقباض والانبساط تبلغ ذروتها حول S2 ("صوت الماكنة")',
    pitchAr: 'مستمرة خشنة كصوت آلة أو قطار مستمر',
    radiationAr: 'نحو الظهر بين لوحي الكتف الأيسر',
    keyFeaturesAr: [
      'تستمر عبر S2 بدون انقطاع لأن ضغط الأبهر أعلى من الرئوي في الانقباض والانبساط معاً.',
      'تترافق مع نبض قافز واتساع ضغط النبض.',
    ],
    causesAr: ['Prematurity', 'Congenital Rubella Syndrome'],
    theta: 0.30,
    y: 0.44,
    defaultRate: 84,
    heartSynth: 'pda_murmur',
  },
  {
    id: 'heart-pericardial',
    station: 'heart',
    nameAr: 'الاحتكاك التاموري (Pericardial Friction Rub)',
    nameEn: 'Pericardial Friction Rub',
    categoryAr: 'نفخات مستمرة واحتكاكية',
    pinLabel: 'Rub L4',
    siteAr: 'الحافة السفلية اليسرى للقص (Left Lower Sternal Border)',
    siteEn: 'Left Lower Sternal Border',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس، منحني للأمام مع حبس النفس (لتفريقه عن الاحتكاك الجنبي!)',
    timingAr: 'صوت ثلاثي الأطوار (أذيني، بطيني انقباضي، بطيني انبساطي)',
    pitchAr: 'صوت خشن كصوت حك الجلد الجاف أو المشي على الثلج (Scratchy, leathery)',
    radiationAr: 'لا ينتشر، سطحي جداً وقريب من السماعة',
    keyFeaturesAr: [
      'يستمر حتى عندما يحبس المريض نفسه (على عكس Pleural Rub الذي يتوقف عند حبس النفس!).',
      'يخف ألم التهاب التامور ويزداد وضوح الصوت عند الانحناء للأمام.',
    ],
    causesAr: ['Acute Viral / Idiopathic Pericarditis', 'Post-MI (Dressler Syndrome)', 'Uremia'],
    theta: 0.14,
    y: -0.02,
    defaultRate: 86,
    heartSynth: 'pericardial_rub',
  },
];

const LUNG_PRESETS: AuscultationPreset[] = [
  {
    id: 'lung-vesicular-ant',
    station: 'lung',
    nameAr: 'أصوات التنفس الحويصلية الطبيعية (Vesicular — أمامي)',
    nameEn: 'Normal Vesicular Breath Sounds',
    categoryAr: 'أصوات تنفس طبيعية',
    pinLabel: 'Vesic R',
    siteAr: 'مناطق الصدر المحيطية الأمامية (أعلى وأسفل الترقوة / تحت الإبط)',
    siteEn: 'Peripheral Lung Fields (Anterior & Lateral)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس مع التنفس العميق من الفم المفتوح بهدوء',
    timingAr: 'الشهيق أطول وأوضح من الزفير (I : E ≈ 2 : 1) بدون فجوة صامتة بينهما',
    pitchAr: 'ناعم هادئ كحفيف النسيم (Soft, low-pitched rustling)',
    radiationAr: 'يُسمع بشكل متناظر في كلا الرئتين ومقارنة اليمين باليسار',
    keyFeaturesAr: [
      'يغلب صوت الشهيق (Inspiration) بينما يُسمع الثلث الأول فقط من الزفير.',
      'يجب مقارنة الجهة اليمنى باليسرى عند كل مستوى على شكل سُلّم متناظر.',
    ],
    causesAr: ['تهوية حويصلية سليمة وطبيعية في أنسجة الرئة الطرفية'],
    theta: -0.42,
    y: 0.16,
    defaultRate: 14,
    lungSynth: 'vesicular',
  },
  {
    id: 'lung-bronchial',
    station: 'lung',
    nameAr: 'أصوات التنفس القصبية (Bronchial Breath Sounds)',
    nameEn: 'Bronchial Breath Sounds',
    categoryAr: 'أصوات تنفس طبيعية / علامات التصلد',
    pinLabel: 'Bronch',
    siteAr: 'طبيعي فوق قبضة القص (Manubrium) — ومرضي إذا سُمع في المحيط (Consolidation!)',
    siteEn: 'Manubrium (Normal) · Peripheral Lung (Pathological Consolidation)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — تنفس عميق عبر الفم',
    timingAr: 'الزفير أطول وأعلى صوتاً من الشهيق (E ≥ I) مع فجوة صامتة واضحة بينهما!',
    pitchAr: 'عالي التردد مجوّف أنبوبي (Loud, hollow, tubular)',
    radiationAr: 'فوق القص طبيعياً، أو فوق فص رئوي متكثف في ذات الرئة',
    keyFeaturesAr: [
      'توجد فترة صمت واضحة (Inspiratory–Expiratory Pause) بين الشهيق والزفير.',
      'سماعه في الحقول الطرفية للرئة علامة ذهبية على التكثف الرئوي (Pneumonia Consolidation) مع بقاء القصبة الهوائية مفتوحة.',
    ],
    causesAr: ['طبيعي فوق القصبة/قبضة القص', 'مرضي في: Lobar Pneumonia Consolidation', 'فوق مستوى الانصباب الجنبي'],
    theta: 0.0,
    y: 0.45,
    defaultRate: 15,
    lungSynth: 'bronchial',
  },
  {
    id: 'lung-bronchovesicular',
    station: 'lung',
    nameAr: 'الأصوات القصبية الحويصلية (Bronchovesicular)',
    nameEn: 'Bronchovesicular Breath Sounds',
    categoryAr: 'أصوات تنفس طبيعية',
    pinLabel: 'B-Ves L2',
    siteAr: 'الأرب الأيمن والأيسر الأول والثاني بمحاذاة القص، وبين لوحي الكتف خلفاً',
    siteEn: '1st–2nd ICS Parasternal & Posterior Interscapular Space',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس مع ثني الكتفين قليلاً للأمام عند فحص ما بين اللوحين',
    timingAr: 'الشهيق مساوٍ للزفير تماماً (I = E) بدون فجوة صامتة بينهما',
    pitchAr: 'متوسط التردد والشدة (Intermediate pitch & intensity)',
    radiationAr: 'حول التفرع القصبي الرئيسي (Carina & Mainstem Bronchi)',
    keyFeaturesAr: [
      'طبيعي في المنطقة المركزية المجاورة للقص وبين لوحي الكتف.',
      'مرضي إذا وُجد في القاعدتين الطرفيتين (يشير لتكثف جزئي مبكر).',
    ],
    causesAr: ['طبيعي قرب القصبات الكبرى (Main Bronchi)', 'تكثف رئوي مبكر إذا سُمع محيطياً'],
    theta: 0.23,
    y: 0.30,
    defaultRate: 14,
    lungSynth: 'bronchovesicular',
  },
  {
    id: 'lung-fine-crackles',
    station: 'lung',
    nameAr: 'الكراكل الناعم / الخراخر الدقيقة (Fine Late-Inspiratory Crackles)',
    nameEn: 'Fine Crackles (Velcro Rales)',
    categoryAr: 'أصوات إضافية متقطعة (Crackles)',
    pinLabel: 'Fine Cr',
    siteAr: 'قاعدتا الرئتين من الخلف (Posterior Lower Lung Bases — 7th–9th ICS)',
    siteEn: 'Posterior Bilateral Lower Lung Bases',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس مع تقاطع الذراعين للأمام لإبعاد لوحي الكتف (فحص خلفي)',
    timingAr: 'فرقعة دقيقة متأخرة في نهاية الشهيق (Late Inspiratory) ولا تزول بالسعال',
    pitchAr: 'عالية التردد قصيرة جداً تشبه صوت فتح شريط الفيلكرو (Velcro)',
    radiationAr: 'غالباً ثنائية الجانب في القاعدتين (Bilateral Basal)',
    keyFeaturesAr: [
      'تحدث بسبب الانفتاح المفاجئ للحويصلات الصغيرة المنخمصة في نهاية الشهيق.',
      'ثابتة في موضعها ولا تتغير بعد السعال.',
      'العلامة المميزة لتليف الرئة (IPF) ووذمة الرئة (Pulmonary Edema).',
    ],
    causesAr: ['Idiopathic Pulmonary Fibrosis (Velcro crackles)', 'Heart Failure / Pulmonary Edema', 'Early Pneumonia'],
    theta: Math.PI - 0.38,
    y: -0.32,
    isPosterior: true,
    defaultRate: 18,
    lungSynth: 'fine_crackles',
  },
  {
    id: 'lung-coarse-crackles',
    station: 'lung',
    nameAr: 'الكراكل الخشن / الفقاعات الرطبة (Coarse Crackles)',
    nameEn: 'Coarse Crackles',
    categoryAr: 'أصوات إضافية متقطعة (Crackles)',
    pinLabel: 'Coarse Cr',
    siteAr: 'المناطق الوسطى والسفلية من الرئة (خلفياً أو أمامياً)',
    siteEn: 'Mid-to-Lower Lung Zones (Posterior/Anterior)',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — يُطلب من المريض السعال ثم إعادة الفحص لملاحظة التغير',
    timingAr: 'مبكرة إلى متوسطة في الشهيق وقد تمتد للزفير المبكر',
    pitchAr: 'منخفضة التردد، أعلى صوتاً وأطول مدة كصوت الفقاعات (Bubbling / Popping)',
    radiationAr: 'تتغير أو تخف أحياناً بعد السعال',
    keyFeaturesAr: [
      'تنتج عن مرور الهواء عبر إفرازات ومخاط في القصبات المتوسطة والكبيرة.',
      'قد تتحسن أو يتبدل صوتها بعد أن يسعل المريض (Secretions clearing).',
    ],
    causesAr: ['Bronchiectasis', 'Chronic Bronchitis / COPD Exacerbation', 'Resolving Pneumonia'],
    theta: Math.PI + 0.38,
    y: -0.20,
    isPosterior: true,
    defaultRate: 17,
    lungSynth: 'coarse_crackles',
  },
  {
    id: 'lung-wheeze',
    station: 'lung',
    nameAr: 'الأزيز الزفيري (Expiratory Polyphonic Wheezes)',
    nameEn: 'Expiratory Wheezes (Asthma / COPD)',
    categoryAr: 'أصوات إضافية موسيقية مستمرة',
    pinLabel: 'Wheeze',
    siteAr: 'منتشر في جميع حقول الرئتين أمامياً وخلفياً (Diffuse Lung Fields)',
    siteEn: 'Diffuse Bilateral Anterior & Posterior Fields',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — لاحظ استطالة الزفير مع استخدام عضلات التنفس المساعدة',
    timingAr: 'أزيز موسيقي طويل يغلب في الزفير المتطاول (Prolonged Expiration)',
    pitchAr: 'عالي التردد موسيقي مستمر يشبه الصفير (High-pitched musical whistle)',
    radiationAr: 'منتشر ثنائي الجانب (أما الأزيز الأحادي الثابت موضعي لورم أو جسم غريب)',
    keyFeaturesAr: [
      'ينتج عن تضيق القصيبات الهوائية واهتزاز جدرانها (Bronchospasm).',
      'انتبه: اختفاء الأزيز فجأة عند مريض ربو منهك قد يعني "الصدر الصامت" (Silent Chest — خطر توقف تنفس!).',
    ],
    causesAr: ['Bronchial Asthma', 'COPD / Emphysema', 'Acute Bronchiolitis / Cardiac Asthma'],
    theta: 0.45,
    y: 0.05,
    defaultRate: 20,
    lungSynth: 'wheeze_exp',
  },
  {
    id: 'lung-rhonchi',
    station: 'lung',
    nameAr: 'الخرخرة القصبية المنخفضة (Rhonchi)',
    nameEn: 'Rhonchi (Low-pitched Secretion Sounds)',
    categoryAr: 'أصوات إضافية موسيقية مستمرة',
    pinLabel: 'Rhonchi',
    siteAr: 'فوق القصبات الكبيرة المركزية أمامياً (Mid-Anterior Chest)',
    siteEn: 'Central Mid-Anterior Lung Fields',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — تختفي أو تتغير غالباً بعد السعال العميق',
    timingAr: 'مستمرة خلال الزفير وأحياناً الشهيق',
    pitchAr: 'منخفضة التردد خشنة تشبه صوت الشخير (Low-pitched snoring / gurgling)',
    radiationAr: 'مركزية فوق المجاري الهوائية الكبيرة',
    keyFeaturesAr: [
      'تنجم عن وجود بلغم لزج كثيف في الممرات الهوائية الكبيرة.',
      'تزول أو يتغير مكانها بوضوح بعد السعال (على عكس الكراكل الناعم الثابت).',
    ],
    causesAr: ['Acute / Chronic Bronchitis', 'Retained Airway Secretions', 'Cystic Fibrosis'],
    theta: -0.25,
    y: 0.22,
    defaultRate: 16,
    lungSynth: 'rhonchi',
  },
  {
    id: 'lung-stridor',
    station: 'lung',
    nameAr: 'الصرير الشهيقي (Inspiratory Stridor — حالة طارئة)',
    nameEn: 'Inspiratory Stridor (Upper Airway)',
    categoryAr: 'طوارئ المجرى الهوائي العلوي',
    pinLabel: 'Stridor',
    siteAr: 'فوق القصبة الهوائية في مقدمة الرقبة (Anterior Cervical Trachea)',
    siteEn: 'Anterior Neck over Trachea',
    chestpiece: 'diaphragm',
    patientPositionAr: 'المريض جالس أو بوضع مريح — لا تفحص البلعوم بخشونة في الاشتباه بالتهاب لسان المزمار!',
    timingAr: 'صوت شهيقي صريح وواضح (Inspiratory) قد يُسمع حتى بدون سماعة',
    pitchAr: 'عالي التردد أحادي النغمة قاسٍ كصوت النعيق (Loud harsh inspiratory crow)',
    radiationAr: 'يُسمع بأعلى شدة فوق الحنجرة والقصبة الهوائية',
    keyFeaturesAr: [
      'يدل على انسداد خطير في المجرى الهوائي العلوي (الحنجرة أو القصبة الهوائية).',
      'يتطلب تقييماً إسعافياً فورياً لمجرى الهواء (Airway Emergency).',
    ],
    causesAr: ['Croup (Laryngotracheobronchitis)', 'Anaphylaxis / Laryngeal Edema', 'Foreign Body Aspiration / Epiglottitis'],
    theta: 0.0,
    y: 0.88,
    isNeck: true,
    defaultRate: 22,
    lungSynth: 'stridor',
  },
  {
    id: 'lung-pleural-rub',
    station: 'lung',
    nameAr: 'الاحتكاك الجنبي (Pleural Friction Rub)',
    nameEn: 'Pleural Friction Rub',
    categoryAr: 'أصوات غشاء الجنب',
    pinLabel: 'Pleural',
    siteAr: 'الجدار الصدري الجانبي السفلي (Inferolateral Chest Wall)',
    siteEn: 'Inferolateral Thoracic Wall',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — اطلب من المريض حبس النفس فيختفي الصوت فوراً (على عكس التاموري!)',
    timingAr: 'يظهر في الشهيق والزفير في نفس البقعة المتألمة',
    pitchAr: 'خشن جاف متقطع يشبه صرير الجلد أو المشي على الثلج (Coarse grating creak)',
    radiationAr: 'موضعي تماماً في بؤرة الألم الجنبي (Pleuritic Chest Pain)',
    keyFeaturesAr: [
      'ينجم عن احتكاك وريقات الجنب الملتهبة الخشنة ببعضها أثناء التنفس.',
      'يختفي تماماً عند حبس النفس (Breath-holding abolishes Pleural Rub).',
    ],
    causesAr: ['Pleurisy / Pneumonia adjacent to pleura', 'Pulmonary Embolism (Infarction)', 'Autoimmune Pleuritis'],
    theta: 1.05,
    y: -0.25,
    defaultRate: 16,
    lungSynth: 'pleural_rub',
  },
  {
    id: 'lung-diminished',
    station: 'lung',
    nameAr: 'انخفاض أو غياب أصوات التنفس (Diminished / Absent)',
    nameEn: 'Diminished / Absent Breath Sounds',
    categoryAr: 'انصباب / استرواح الصدر',
    pinLabel: 'Abs Base',
    siteAr: 'القاعدة الخلفية للرئة اليمنى أو منطقة الاسترواح (Posterior Basal Zone)',
    siteEn: 'Posterior Lower Lung Zone',
    chestpiece: 'diaphragm',
    patientPositionAr: 'جالس — يُفحص مع القرع (Percussion) والاهتزاز الصوتي (TVF)',
    timingAr: 'ضعف شديد أو اختفاء كامل لحركة الهواء السماعية مقارنة بالجهة السليمة',
    pitchAr: 'مكتوم وبعيد جداً أو صامت',
    radiationAr: 'القرع يكشف السبب: أصمية (Dullness) = انصباب جنبي · رنين (Hyperresonance) = استرواح صدر',
    keyFeaturesAr: [
      'مع أصمية في القرع ونقص TVF = انصباب جنبي (Pleural Effusion).',
      'مع فرط رنين في القرع ونقص TVF = استرواح الصدر (Pneumothorax).',
      'مع عدم انتظام أو انخماص = انسداد قصبي (Collapse / Atelectasis).',
    ],
    causesAr: ['Pleural Effusion', 'Pneumothorax', 'Severe Emphysema / Airway Obstruction'],
    theta: Math.PI + 0.42,
    y: -0.35,
    isPosterior: true,
    defaultRate: 15,
    lungSynth: 'diminished',
  },
];

// Parametric Anatomical Thorax Surface Evaluator
// theta = 0: mid-anterior sternum; +PI/2: patient left (+X); -PI/2: patient right (-X); PI: spine (-Z)
function evalThoraxSurface(
  theta: number,
  y: number,
  isNeck = false
): {pos: THREE.Vector3; normal: THREE.Vector3} {
  if (isNeck) {
    const rNeck = 0.225;
    const x = rNeck * Math.sin(theta);
    const z = rNeck * Math.cos(theta) + 0.02;
    const pos = new THREE.Vector3(x, y, z);
    const normal = new THREE.Vector3(Math.sin(theta), 0.04, Math.cos(theta)).normalize();
    return {pos, normal};
  }

  // y spans [-0.85 .. 0.72]
  const t = THREE.MathUtils.clamp((y + 0.85) / 1.57, 0, 1);
  // Subtle ribcage swell peaking around upper-mid chest then softly tapering into shoulder collar
  const arch = Math.sin(t * Math.PI * 0.88);
  const shoulderCap = t > 0.85 ? 1 - Math.pow((t - 0.85) / 0.15, 2) * 0.42 : 1;
  const rx = (0.64 + 0.23 * arch) * shoulderCap;
  const rzBase = (0.39 + 0.11 * arch) * (t > 0.88 ? 1 - ((t - 0.88) / 0.12) * 0.28 : 1);

  // Anatomical slight sternal dip at front midline & gentle pectoral prominence
  const sternalContour = 1 + 0.045 * Math.sin(theta * 2) * Math.sin(theta * 2) - 0.03 * Math.cos(theta);
  const rxEff = rx;
  const rzEff = rzBase * sternalContour;

  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const x = rxEff * sinT;
  const z = rzEff * cosT;

  // Finite-difference surface tangent for exact outward normal
  const eps = 0.015;
  const xT = rxEff * Math.sin(theta + eps);
  const zT = rzBase * (1 + 0.045 * Math.pow(Math.sin((theta + eps) * 2), 2) - 0.03 * Math.cos(theta + eps)) * Math.cos(theta + eps);
  const dTheta = new THREE.Vector3(xT - x, 0, zT - z);

  const yUp = Math.min(0.71, y + eps);
  const tUp = THREE.MathUtils.clamp((yUp + 0.85) / 1.57, 0, 1);
  const archUp = Math.sin(tUp * Math.PI * 0.88);
  const capUp = tUp > 0.85 ? 1 - Math.pow((tUp - 0.85) / 0.15, 2) * 0.42 : 1;
  const rxUp = (0.64 + 0.23 * archUp) * capUp;
  const rzUp = (0.39 + 0.11 * archUp) * (tUp > 0.88 ? 1 - ((tUp - 0.88) / 0.12) * 0.28 : 1) * sternalContour;
  const dY = new THREE.Vector3(rxUp * sinT - x, yUp - y, rzUp * cosT - z);

  // Tangent dTheta goes counter-clockwise from +Z toward +X; dY goes +Y.
  // dTheta x dY points outward!
  const normal = new THREE.Vector3().crossVectors(dTheta, dY).normalize();
  if (normal.dot(new THREE.Vector3(x, 0, z)) < 0) {
    normal.negate();
  }
  return {pos: new THREE.Vector3(x, y, z), normal};
}

function createTorsoGeometry(): THREE.BufferGeometry {
  const segTheta = 64;
  const segY = 36;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const y = -0.85 + v * 1.57;
    for (let it = 0; it <= segTheta; it++) {
      const u = it / segTheta;
      const theta = (u - 0.5) * Math.PI * 2;
      const {pos, normal} = evalThoraxSurface(theta, y, false);
      positions.push(pos.x, pos.y, pos.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let it = 0; it < segTheta; it++) {
      const a = iy * (segTheta + 1) + it;
      const b = a + 1;
      const c = (iy + 1) * (segTheta + 1) + it;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.996 * b0 + white * 0.032;
    b1 = 0.984 * b1 + white * 0.036;
    b2 = 0.945 * b2 + white * 0.055;
    data[i] = (b0 + b1 + b2 + white * 0.08) * 0.9;
  }
  return buffer;
}

interface Auscultation3DStudioProps {
  station: AuscultationStationMode;
}

export function Auscultation3DStudio({station}: Auscultation3DStudioProps) {
  const presets = useMemo(
    () => (station === 'heart' ? HEART_PRESETS : LUNG_PRESETS),
    [station]
  );

  const [selectedId, setSelectedId] = useState<string>(presets[0].id);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [rate, setRate] = useState<number>(presets[0].defaultRate);
  const [volume, setVolume] = useState<number>(0.85);
  const [viewSide, setViewSide] = useState<'anterior' | 'posterior'>('anterior');

  // Ensure selectedId stays valid when station changes
  const activePreset = useMemo(
    () => presets.find((p) => p.id === selectedId) || presets[0],
    [presets, selectedId]
  );

  useEffect(() => {
    setSelectedId(presets[0].id);
    setRate(presets[0].defaultRate);
    setViewSide(presets[0].isPosterior ? 'posterior' : 'anterior');
  }, [presets]);

  // Update default rate and anterior/posterior camera focus when selecting a new sound
  const handleSelectPreset = useCallback((preset: AuscultationPreset) => {
    setSelectedId(preset.id);
    setRate(preset.defaultRate);
    setViewSide(preset.isPosterior ? 'posterior' : 'anterior');
  }, []);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs synced to 3D animation & audio loop
  const activePresetRef = useRef<AuscultationPreset>(activePreset);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const rateRef = useRef<number>(rate);
  const volumeRef = useRef<number>(volume);
  const viewSideRef = useRef<'anterior' | 'posterior'>(viewSide);
  const cameraTargetOrbitRef = useRef<{azimuth: number; polar: number; dist: number} | null>(null);
  const pulsePhaseRef = useRef<number>(0);

  useEffect(() => {
    activePresetRef.current = activePreset;
    cameraTargetOrbitRef.current = activePreset.isPosterior
      ? {azimuth: Math.PI + 0.15, polar: 1.42, dist: 3.35}
      : {azimuth: activePreset.theta * 0.35, polar: 1.40, dist: 3.35};
  }, [activePreset]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    if (viewSideRef.current !== viewSide) {
      viewSideRef.current = viewSide;
      cameraTargetOrbitRef.current =
        viewSide === 'posterior'
          ? {azimuth: Math.PI, polar: 1.42, dist: 3.35}
          : {azimuth: 0, polar: 1.40, dist: 3.35};
    }
  }, [viewSide]);

  const handleResetView = useCallback(() => {
    const p = activePresetRef.current;
    const isBack = Boolean(p.isPosterior);
    setViewSide(isBack ? 'posterior' : 'anterior');
    cameraTargetOrbitRef.current = isBack
      ? {azimuth: Math.PI, polar: 1.42, dist: 3.35}
      : {azimuth: 0, polar: 1.40, dist: 3.35};
  }, []);

  // =========================================================================
  // 1. THREE.JS 3D ANATOMICAL THORAX & MOVING STETHOSCOPE ENGINE
  // =========================================================================
  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    // Software renderer detection per Three.js skill guidelines
    let isSoftwareRenderer = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        isSoftwareRenderer = /llvmpipe|swiftshader|softpipe/i.test(rendererStr);
      }
    } catch {
      isSoftwareRenderer = false;
    }

    renderer.setPixelRatio(isSoftwareRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const initW = Math.max(320, container.clientWidth || 700);
    const initH = Math.max(340, container.clientHeight || 460);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0c121e');

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 40);
    camera.position.set(0.15, 0.25, 3.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.0;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = 0.65;
    controls.maxPolarAngle = 2.35;
    controls.target.set(0, 0.04, 0);

    // Cancel camera auto-glide immediately if user manually orbits
    const onControlStart = () => {
      cameraTargetOrbitRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Environment & Lighting
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const hemiLight = new THREE.HemisphereLight(0xfff4dd, 0x1a2639, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e3, 1.35);
    keyLight.position.set(2.4, 3.2, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.85);
    rimLight.position.set(-2.8, 1.6, -3.2);
    scene.add(rimLight);

    // Subtle clinical grid plinth underneath
    const plinthRingGeo = new THREE.RingGeometry(0.78, 0.80, 64);
    const plinthRingMat = new THREE.MeshBasicMaterial({
      color: 0xb48a28,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const plinthRing = new THREE.Mesh(plinthRingGeo, plinthRingMat);
    plinthRing.rotation.x = -Math.PI / 2;
    plinthRing.position.y = -0.95;
    scene.add(plinthRing);

    const thoraxGroup = new THREE.Group();
    scene.add(thoraxGroup);

    // 1) Semi-transparent Sculpted Torso Surface
    const torsoGeo = createTorsoGeometry();
    const torsoMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8c3a5,
      roughness: 0.38,
      metalness: 0.0,
      transparent: true,
      opacity: 0.32,
      transmission: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
      clearcoat: 0.35,
      clearcoatRoughness: 0.25,
    });
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
    thoraxGroup.add(torsoMesh);

    // Subtle Neck / Trachea Outer Cylinder
    const neckGeo = new THREE.CylinderGeometry(0.215, 0.24, 0.44, 36, 1, true);
    const neckMesh = new THREE.Mesh(neckGeo, torsoMat);
    neckMesh.position.set(0, 0.88, 0.02);
    thoraxGroup.add(neckMesh);

    // 2) Skeletal Landmarks: Sternum, Clavicles, Rib Cage, Spine
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe7dec8,
      roughness: 0.55,
      metalness: 0.05,
    });

    // Manubrium + Sternum Body
    const sternumGroup = new THREE.Group();
    const manubrium = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.17, 0.042), boneMat);
    manubrium.position.set(0, 0.45, 0.415);
    manubrium.rotation.x = -0.18;
    sternumGroup.add(manubrium);

    const sternalBody = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.44, 0.036), boneMat);
    sternalBody.position.set(0, 0.16, 0.455);
    sternalBody.rotation.x = -0.04;
    sternumGroup.add(sternalBody);

    const xiphoid = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 8), boneMat);
    xiphoid.position.set(0, -0.09, 0.45);
    xiphoid.rotation.x = Math.PI;
    sternumGroup.add(xiphoid);
    thoraxGroup.add(sternumGroup);

    // Clavicles (Left + Right)
    [-1, 1].forEach((side) => {
      const clavPts = [
        new THREE.Vector3(side * 0.06, 0.56, 0.38),
        new THREE.Vector3(side * 0.28, 0.61, 0.31),
        new THREE.Vector3(side * 0.56, 0.62, 0.12),
      ];
      const clavCurve = new THREE.CatmullRomCurve3(clavPts);
      const clavMesh = new THREE.Mesh(new THREE.TubeGeometry(clavCurve, 18, 0.022, 8, false), boneMat);
      thoraxGroup.add(clavMesh);
    });

    // 7 Pairs of Rib Arcs
    const ribHeights = [0.46, 0.34, 0.21, 0.08, -0.05, -0.18, -0.32];
    ribHeights.forEach((ry, idx) => {
      [-1, 1].forEach((side) => {
        const pts: THREE.Vector3[] = [];
        const steps = 14;
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps; // 0 = front parasternal -> 1 = posterior spine
          const theta = side * (0.14 + frac * (Math.PI - 0.26));
          // Slight downward anatomical slope anteriorly
          const ySlope = ry + Math.sin(frac * Math.PI * 0.65) * 0.06 + frac * 0.08;
          const surf = evalThoraxSurface(theta, ySlope, false);
          pts.push(surf.pos.clone().addScaledVector(surf.normal, -0.042));
        }
        const ribCurve = new THREE.CatmullRomCurve3(pts);
        const ribGeo = new THREE.TubeGeometry(ribCurve, 22, idx < 5 ? 0.015 : 0.013, 7, false);
        thoraxGroup.add(new THREE.Mesh(ribGeo, boneMat));
      });
    });

    // Posterior Vertebral Column Spine
    for (let v = 0; v < 11; v++) {
      const vy = 0.56 - v * 0.11;
      const surfBack = evalThoraxSurface(Math.PI, vy, false);
      const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.068, 12), boneMat);
      vert.position.copy(surfBack.pos).addScaledVector(surfBack.normal, -0.065);
      thoraxGroup.add(vert);
    }

    // 3) Internal Organs: Heart + Great Vessels AND Trachea + Lung Lobes
    const heartGroup = new THREE.Group();
    const heartOpacity = station === 'heart' ? 0.88 : 0.36;
    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      emissive: 0x3b0707,
      roughness: 0.32,
      metalness: 0.05,
      transparent: true,
      opacity: heartOpacity,
      clearcoat: 0.45,
    });
    const vesselRedMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.35,
      transparent: true,
      opacity: heartOpacity,
    });
    const vesselBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      roughness: 0.35,
      transparent: true,
      opacity: heartOpacity,
    });

    // Heart Ventricular Cone tilted toward Left 5th ICS Apex (+X)
    const heartBody = new THREE.Mesh(new THREE.SphereGeometry(0.20, 24, 20), heartMat);
    heartBody.scale.set(0.92, 1.25, 0.82);
    heartBody.position.set(0.11, -0.02, 0.10);
    heartBody.rotation.z = 0.46;
    heartBody.rotation.x = 0.25;
    heartGroup.add(heartBody);

    // Ascending Aorta arch
    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.12, 0.10),
      new THREE.Vector3(-0.04, 0.30, 0.12),
      new THREE.Vector3(0.02, 0.41, 0.02),
      new THREE.Vector3(0.05, 0.24, -0.14),
    ]);
    heartGroup.add(new THREE.Mesh(new THREE.TubeGeometry(aortaCurve, 20, 0.042, 10, false), vesselRedMat));

    // Pulmonary Trunk
    const pulmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.07, 0.08, 0.16),
      new THREE.Vector3(0.11, 0.26, 0.12),
      new THREE.Vector3(0.18, 0.30, -0.02),
    ]);
    heartGroup.add(new THREE.Mesh(new THREE.TubeGeometry(pulmCurve, 14, 0.036, 10, false), vesselBlueMat));
    thoraxGroup.add(heartGroup);

    // Lungs + Trachea
    const lungGroup = new THREE.Group();
    const lungOpacity = station === 'lung' ? 0.62 : 0.22;
    const lungMat = new THREE.MeshPhysicalMaterial({
      color: 0xe69a9e,
      emissive: 0x2c1117,
      roughness: 0.55,
      transparent: true,
      opacity: lungOpacity,
      depthWrite: false,
    });
    const tracheaMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      transparent: true,
      opacity: station === 'lung' ? 0.85 : 0.35,
    });

    // Right Lung (-X) & Left Lung (+X)
    const rightLung = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 20), lungMat);
    rightLung.scale.set(0.76, 1.55, 0.68);
    rightLung.position.set(-0.33, 0.11, -0.01);
    lungGroup.add(rightLung);

    const leftLung = new THREE.Mesh(new THREE.SphereGeometry(0.30, 24, 20), lungMat);
    leftLung.scale.set(0.72, 1.52, 0.68);
    leftLung.position.set(0.35, 0.12, -0.02);
    lungGroup.add(leftLung);

    // Trachea & Bifurcation
    const trachea = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.56, 16), tracheaMat);
    trachea.position.set(0, 0.66, 0.03);
    lungGroup.add(trachea);

    [-1, 1].forEach((side) => {
      const bronchusCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.39, 0.03),
        new THREE.Vector3(side * 0.16, 0.29, 0.01),
        new THREE.Vector3(side * 0.27, 0.22, -0.01),
      ]);
      lungGroup.add(new THREE.Mesh(new THREE.TubeGeometry(bronchusCurve, 12, 0.025, 8, false), tracheaMat));
    });
    thoraxGroup.add(lungGroup);

    // 4) Interactive Landmark Pins on Surface
    const pinEntries: Array<{
      id: string;
      preset: AuscultationPreset;
      mesh: THREE.Mesh;
      halo: THREE.Mesh;
      surfacePos: THREE.Vector3;
      normal: THREE.Vector3;
    }> = [];

    const pinBaseGeo = new THREE.SphereGeometry(0.026, 16, 16);
    const haloBaseGeo = new THREE.RingGeometry(0.036, 0.050, 24);

    presets.forEach((preset) => {
      const {pos, normal} = evalThoraxSurface(preset.theta, preset.y, preset.isNeck);
      const pinMat = new THREE.MeshStandardMaterial({
        color: preset.id === activePresetRef.current.id ? 0x10b981 : 0xfbbf24,
        emissive: preset.id === activePresetRef.current.id ? 0x059669 : 0x78350f,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.4,
      });
      const pinMesh = new THREE.Mesh(pinBaseGeo, pinMat);
      pinMesh.position.copy(pos).addScaledVector(normal, 0.014);
      pinMesh.userData = {presetId: preset.id};
      thoraxGroup.add(pinMesh);

      const haloMat = new THREE.MeshBasicMaterial({
        color: preset.id === activePresetRef.current.id ? 0x34d399 : 0xfcd34d,
        transparent: true,
        opacity: preset.id === activePresetRef.current.id ? 0.95 : 0.45,
        side: THREE.DoubleSide,
      });
      const haloMesh = new THREE.Mesh(haloBaseGeo, haloMat);
      haloMesh.position.copy(pos).addScaledVector(normal, 0.012);
      haloMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      thoraxGroup.add(haloMesh);

      pinEntries.push({
        id: preset.id,
        preset,
        mesh: pinMesh,
        halo: haloMesh,
        surfacePos: pos,
        normal,
      });
    });

    // 5) Composite Machined Chrome & Acoustic Stethoscope Head + Dynamic Tube
    const stethGroup = new THREE.Group();
    scene.add(stethGroup);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.92,
      roughness: 0.18,
    });
    const membraneMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.65,
      metalness: 0.1,
    });
    const activeHeadRingMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x047857,
      emissiveIntensity: 0.85,
      roughness: 0.3,
    });

    // Diaphragm face sits at y = 0.008 facing -Y (touching skin); +Y points along surface outward normal
    const diaphragmDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, 0.024, 32), chromeMat);
    diaphragmDisc.position.y = 0.020;
    stethGroup.add(diaphragmDisc);

    const diaphragmMembrane = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.006, 32), membraneMat);
    diaphragmMembrane.position.y = 0.007;
    stethGroup.add(diaphragmMembrane);

    const diaphragmRing = new THREE.Mesh(new THREE.TorusGeometry(0.091, 0.007, 12, 32), activeHeadRingMat);
    diaphragmRing.rotation.x = Math.PI / 2;
    diaphragmRing.position.y = 0.016;
    stethGroup.add(diaphragmRing);

    // Tapered Neck + Bell Crown on top (y = 0.032..0.095)
    const waistCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.038, 0.032, 20), chromeMat);
    waistCollar.position.y = 0.048;
    stethGroup.add(waistCollar);

    const bellCup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.024, 0.034, 24), chromeMat);
    bellCup.position.y = 0.079;
    stethGroup.add(bellCup);

    const bellRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 12, 24), activeHeadRingMat);
    bellRing.rotation.x = Math.PI / 2;
    bellRing.position.y = 0.095;
    stethGroup.add(bellRing);

    // Lateral acoustic stem exiting waist collar along +X
    const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.065, 14), chromeMat);
    stemMesh.rotation.z = Math.PI / 2;
    stemMesh.position.set(0.052, 0.050, 0);
    stethGroup.add(stemMesh);

    // Dynamic Rubber Stethoscope Tubing rebuilt cleanly with updated CatmullRomCurve3
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.55,
      metalness: 0.12,
    });
    const initialTubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.1, 0.5),
      new THREE.Vector3(0.2, -0.1, 0.8),
      new THREE.Vector3(0.35, -0.5, 0.9),
      new THREE.Vector3(0.45, -1.0, 0.7),
    ]);
    let tubeMesh = new THREE.Mesh(new THREE.TubeGeometry(initialTubeCurve, 24, 0.014, 10, false), tubeMat);
    scene.add(tubeMesh);

    // Initialize stethoscope at current preset
    const initEval = evalThoraxSurface(
      activePresetRef.current.theta,
      activePresetRef.current.y,
      activePresetRef.current.isNeck
    );
    const currentPos = initEval.pos.clone();
    const currentNormal = initEval.normal.clone();
    stethGroup.position.copy(currentPos);
    stethGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), currentNormal);

    // Click Raycaster to select any anatomical pin directly on the 3D thorax
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownXY = {x: 0, y: 0};

    const onPointerDown = (e: PointerEvent) => {
      pointerDownXY = {x: e.clientX, y: e.clientY};
    };

    const onPointerUp = (e: PointerEvent) => {
      const moveDist = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
      if (moveDist > 6) return; // Was dragging to orbit
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        pinEntries.map((p) => p.mesh),
        false
      );
      if (hits.length > 0) {
        const hitId = hits[0].object.userData?.presetId as string | undefined;
        const found = presets.find((p) => p.id === hitId);
        if (found) {
          handleSelectPreset(found);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp container fitting
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, Math.floor(entry.contentRect.width));
        const h = Math.max(320, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    ro.observe(container);

    // Animation Loop
    let rafId = 0;
    let lastTime = performance.now();
    const upVec = new THREE.Vector3(0, 1, 0);
    const tmpTargetQuat = new THREE.Quaternion();
    const tmpStemWorld = new THREE.Vector3();
    const tmpSpherical = new THREE.Spherical();
    let frameCounter = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      frameCounter++;

      const sel = activePresetRef.current;
      const targetEval = evalThoraxSurface(sel.theta, sel.y, sel.isNeck);

      // Smoothly glide stethoscope over thorax skin
      currentPos.x = THREE.MathUtils.damp(currentPos.x, targetEval.pos.x, 7.5, dt);
      currentPos.y = THREE.MathUtils.damp(currentPos.y, targetEval.pos.y, 7.5, dt);
      currentPos.z = THREE.MathUtils.damp(currentPos.z, targetEval.pos.z, 7.5, dt);

      currentNormal.x = THREE.MathUtils.damp(currentNormal.x, targetEval.normal.x, 7.5, dt);
      currentNormal.y = THREE.MathUtils.damp(currentNormal.y, targetEval.normal.y, 7.5, dt);
      currentNormal.z = THREE.MathUtils.damp(currentNormal.z, targetEval.normal.z, 7.5, dt);
      currentNormal.normalize();

      stethGroup.position.copy(currentPos);
      tmpTargetQuat.setFromUnitVectors(upVec, currentNormal);
      stethGroup.quaternion.slerp(tmpTargetQuat, 1 - Math.exp(-8 * dt));

      // Flip Bell vs Diaphragm visual highlight cleanly
      const useBell = sel.chestpiece === 'bell';
      bellRing.visible = useBell;
      diaphragmRing.visible = !useBell;
      activeHeadRingMat.color.setHex(useBell ? 0xf59e0b : 0x10b981);
      activeHeadRingMat.emissive.setHex(useBell ? 0xb45309 : 0x047857);

      // Update Pin highlights
      for (const entry of pinEntries) {
        const isSel = entry.id === sel.id;
        const m = entry.mesh.material as THREE.MeshStandardMaterial;
        const hm = entry.halo.material as THREE.MeshBasicMaterial;
        m.color.setHex(isSel ? 0x10b981 : 0xfbbf24);
        m.emissive.setHex(isSel ? 0x059669 : 0x78350f);
        entry.mesh.scale.setScalar(isSel ? 1.38 : 0.92);
        hm.color.setHex(isSel ? 0x34d399 : 0xfcd34d);
        hm.opacity = isSel ? 0.95 : 0.4;
        entry.halo.scale.setScalar(isSel ? 1.25 : 0.9);
      }

      // Dynamic flexible tubing geometry from stem tip out & downward
      if (frameCounter % 2 === 0 || dt > 0.025) {
        tmpStemWorld.set(0.082, 0.050, 0).applyQuaternion(stethGroup.quaternion).add(stethGroup.position);
        const dirOut = currentNormal.clone().normalize();
        const mid1 = tmpStemWorld
          .clone()
          .addScaledVector(dirOut, 0.24)
          .add(new THREE.Vector3(0.08 * Math.sign(dirOut.x || 1), -0.14, 0));
        const mid2 = tmpStemWorld
          .clone()
          .addScaledVector(dirOut, 0.42)
          .add(new THREE.Vector3(0.18 * Math.sign(dirOut.x || 1), -0.52, 0.04));
        const endPt = new THREE.Vector3(
          tmpStemWorld.x + dirOut.x * 0.55 + 0.24 * Math.sign(dirOut.x || 1),
          -1.02,
          tmpStemWorld.z + dirOut.z * 0.55
        );
        const curve = new THREE.CatmullRomCurve3([tmpStemWorld.clone(), mid1, mid2, endPt]);
        const nextGeo = new THREE.TubeGeometry(curve, 20, 0.0135, 8, false);
        tubeMesh.geometry.dispose();
        tubeMesh.geometry = nextGeo;
      }

      // Subtle physiological animation when playing
      if (isPlayingRef.current) {
        if (station === 'heart') {
          const beatHz = Math.max(0.5, rateRef.current / 60);
          pulsePhaseRef.current = (pulsePhaseRef.current + dt * beatHz) % 1;
          const beatScale =
            1 +
            0.055 * Math.exp(-Math.pow((pulsePhaseRef.current - 0.12) / 0.07, 2)) +
            0.03 * Math.exp(-Math.pow((pulsePhaseRef.current - 0.38) / 0.08, 2));
          heartGroup.scale.setScalar(beatScale);
        } else {
          const respHz = Math.max(0.14, rateRef.current / 60);
          pulsePhaseRef.current = (pulsePhaseRef.current + dt * respHz) % 1;
          const breathExpand = 1 + 0.055 * Math.sin(pulsePhaseRef.current * Math.PI);
          rightLung.scale.set(0.76 * breathExpand, 1.55 * (1 + 0.025 * (breathExpand - 1)), 0.68 * breathExpand);
          leftLung.scale.set(0.72 * breathExpand, 1.52 * (1 + 0.025 * (breathExpand - 1)), 0.68 * breathExpand);
        }
      } else {
        heartGroup.scale.setScalar(1);
      }

      // Camera smooth auto-orbit when switching anterior/posterior or picking pins
      if (cameraTargetOrbitRef.current) {
        const tgt = cameraTargetOrbitRef.current;
        const offset = camera.position.clone().sub(controls.target);
        tmpSpherical.setFromVector3(offset);
        // Shortest angular delta for theta
        let dTheta = ((tgt.azimuth - tmpSpherical.theta + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (dTheta < -Math.PI) dTheta += Math.PI * 2;
        tmpSpherical.theta += dTheta * (1 - Math.exp(-5.5 * dt));
        tmpSpherical.phi = THREE.MathUtils.damp(tmpSpherical.phi, tgt.polar, 5.5, dt);
        tmpSpherical.radius = THREE.MathUtils.damp(tmpSpherical.radius, tgt.dist, 5.5, dt);
        offset.setFromSpherical(tmpSpherical);
        camera.position.copy(controls.target).add(offset);
        if (Math.abs(dTheta) < 0.015 && Math.abs(tmpSpherical.phi - tgt.polar) < 0.015) {
          cameraTargetOrbitRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });

      envRT.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [station, presets, handleSelectPreset]);

  // =========================================================================
  // 2. PROCEDURAL REALISTIC CARDIAC & PULMONARY WEB AUDIO SYNTHESIZER
  // =========================================================================
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        void audioCtxRef.current.suspend();
      }
      return;
    }

    let cancelled = false;
    let schedulerId: number | null = null;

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

      const noiseBuf = createNoiseBuffer(ctx, 4.0);
      let beatCount = 0;

      const makeThump = (when: number, startHz: number, endHz: number, dur: number, amp: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(startHz, when);
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), when + dur);
        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(amp * volumeRef.current, when + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + dur + 0.015);
      };

      const makeSnapOrClick = (when: number, hz: number, amp: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, when);
        osc.frequency.exponentialRampToValueAtTime(hz * 0.45, when + 0.025);
        gain.gain.setValueAtTime(amp * volumeRef.current, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(when);
        osc.stop(when + 0.035);
      };

      const makeFilteredNoise = (
        when: number,
        dur: number,
        freqHz: number,
        q: number,
        shape: 'diamond' | 'decrescendo' | 'plateau' | 'rumble' | 'continuous' | 'scratch',
        amp: number
      ) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = shape === 'rumble' ? 'lowpass' : 'bandpass';
        filter.frequency.setValueAtTime(freqHz, when);
        filter.Q.setValueAtTime(q, when);

        const gain = ctx.createGain();
        const peak = Math.max(0.01, amp * volumeRef.current);
        gain.gain.setValueAtTime(0.001, when);
        if (shape === 'diamond') {
          gain.gain.linearRampToValueAtTime(peak, when + dur * 0.48);
          gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
        } else if (shape === 'decrescendo') {
          gain.gain.linearRampToValueAtTime(peak, when + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.002, when + dur);
        } else if (shape === 'plateau') {
          gain.gain.linearRampToValueAtTime(peak, when + 0.02);
          gain.gain.setValueAtTime(peak * 0.92, when + Math.max(0.03, dur - 0.025));
          gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
        } else if (shape === 'rumble') {
          gain.gain.linearRampToValueAtTime(peak, when + 0.06);
          gain.gain.exponentialRampToValueAtTime(0.003, when + dur);
        } else if (shape === 'scratch') {
          gain.gain.linearRampToValueAtTime(peak, when + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
        } else {
          // continuous machinery
          gain.gain.linearRampToValueAtTime(peak * 0.55, when + 0.04);
          gain.gain.linearRampToValueAtTime(peak, when + dur * 0.36);
          gain.gain.linearRampToValueAtTime(peak * 0.45, when + dur);
        }

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(when);
        src.stop(when + dur + 0.02);
      };

      const scheduleHeartCycle = () => {
        if (cancelled || ctx.state !== 'running') return;
        const synth = activePresetRef.current.heartSynth || 'normal';
        const bpm = Math.max(40, Math.min(160, rateRef.current));
        const cycleSec = 60 / bpm;
        const systoleSec = Math.min(0.30, cycleSec * 0.34);
        const diastoleSec = Math.max(0.24, cycleSec - systoleSec);
        const now = ctx.currentTime + 0.03;
        const s2Time = now + systoleSec;
        const isInsp = beatCount % 4 === 1 || beatCount % 4 === 2;
        beatCount++;

        switch (synth) {
          case 'normal':
            makeThump(now, 102, 48, 0.11, 0.52);
            makeThump(s2Time, 152, 82, 0.085, 0.42);
            break;
          case 'split_s2_phys':
            makeThump(now, 100, 48, 0.11, 0.48);
            makeThump(s2Time, 158, 92, 0.075, 0.40);
            if (isInsp) {
              makeThump(s2Time + 0.052, 146, 86, 0.07, 0.34);
            }
            break;
          case 'split_s2_fixed':
            makeThump(now, 100, 48, 0.11, 0.48);
            makeThump(s2Time, 160, 92, 0.072, 0.38);
            makeThump(s2Time + 0.062, 146, 86, 0.072, 0.36);
            break;
          case 's3_gallop':
            makeThump(now, 100, 48, 0.11, 0.48);
            makeThump(s2Time, 148, 84, 0.085, 0.38);
            makeThump(s2Time + 0.14, 68, 38, 0.12, 0.36);
            break;
          case 's4_gallop':
            makeThump(now + 0.01, 64, 36, 0.10, 0.35);
            makeThump(now + 0.105, 104, 48, 0.11, 0.50);
            makeThump(now + 0.105 + systoleSec, 148, 84, 0.085, 0.40);
            break;
          case 'as_murmur':
            makeThump(now, 96, 48, 0.10, 0.40);
            makeFilteredNoise(now + 0.03, Math.max(0.16, systoleSec - 0.04), 390, 2.2, 'diamond', 0.46);
            makeThump(s2Time, 130, 80, 0.06, 0.20); // Diminished A2
            break;
          case 'ar_murmur':
            makeThump(now, 100, 48, 0.10, 0.46);
            makeThump(s2Time, 154, 88, 0.08, 0.42);
            makeFilteredNoise(s2Time + 0.015, Math.min(0.46, diastoleSec * 0.85), 1180, 2.8, 'decrescendo', 0.38);
            break;
          case 'mr_murmur':
            makeThump(now, 92, 46, 0.08, 0.25); // Soft S1
            makeFilteredNoise(now + 0.01, systoleSec - 0.01, 660, 1.9, 'plateau', 0.42);
            makeThump(s2Time, 148, 84, 0.085, 0.38);
            break;
          case 'ms_murmur':
            makeThump(now, 128, 60, 0.10, 0.65); // Loud snapping S1
            makeThump(s2Time, 150, 85, 0.08, 0.40);
            makeSnapOrClick(s2Time + 0.085, 920, 0.44); // Opening snap
            makeFilteredNoise(s2Time + 0.11, Math.max(0.18, diastoleSec - 0.14), 150, 1.4, 'rumble', 0.55);
            break;
          case 'mvp':
            makeThump(now, 102, 48, 0.10, 0.48);
            makeSnapOrClick(now + systoleSec * 0.48, 1220, 0.48); // Mid-systolic click
            makeFilteredNoise(now + systoleSec * 0.52, systoleSec * 0.46, 700, 2.2, 'plateau', 0.30);
            makeThump(s2Time, 150, 84, 0.085, 0.40);
            break;
          case 'tr_murmur': {
            const carvalloGain = isInsp ? 0.50 : 0.28;
            makeThump(now, 98, 48, 0.09, 0.36);
            makeFilteredNoise(now + 0.01, systoleSec - 0.01, 560, 2.0, 'plateau', carvalloGain);
            makeThump(s2Time, 146, 82, 0.08, 0.38);
            break;
          }
          case 'ps_murmur':
            makeThump(now, 100, 48, 0.10, 0.44);
            makeFilteredNoise(now + 0.02, systoleSec - 0.03, 440, 2.4, 'diamond', isInsp ? 0.44 : 0.32);
            makeThump(s2Time + 0.035, 134, 78, 0.07, 0.24);
            break;
          case 'pda_murmur':
            makeThump(now, 98, 48, 0.10, 0.40);
            makeThump(s2Time, 150, 86, 0.08, 0.40);
            makeFilteredNoise(now, cycleSec - 0.02, 480, 1.7, 'continuous', 0.42);
            break;
          case 'pericardial_rub':
            // Scratchy triphasic rub: atrial systole, ventricular systole, early diastole
            makeFilteredNoise(now - 0.02, 0.09, 980, 3.2, 'scratch', 0.38);
            makeFilteredNoise(now + 0.09, 0.14, 1120, 3.4, 'scratch', 0.44);
            makeFilteredNoise(s2Time + 0.06, 0.11, 920, 3.0, 'scratch', 0.36);
            break;
        }
      };

      const makeTone = (when: number, dur: number, freqs: number[], amp: number, q = 3.5) => {
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, when);
          osc.frequency.linearRampToValueAtTime(f * 0.96, when + dur);
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(f, when);
          filter.Q.setValueAtTime(q, when);
          const v = (amp * volumeRef.current) / freqs.length;
          gain.gain.setValueAtTime(0.001, when);
          gain.gain.linearRampToValueAtTime(v, when + dur * 0.22);
          gain.gain.setValueAtTime(v * 0.85, when + dur * 0.72);
          gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          osc.start(when);
          osc.stop(when + dur + 0.02);
        });
      };

      const makeCrackleBurst = (when: number, count: number, spanSec: number, fine: boolean) => {
        for (let i = 0; i < count; i++) {
          const t = when + (i / Math.max(1, count - 1)) * spanSec + (Math.random() - 0.5) * 0.03;
          const src = ctx.createBufferSource();
          src.buffer = noiseBuf;
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(
            fine ? 1750 + Math.random() * 1100 : 520 + Math.random() * 380,
            Math.max(ctx.currentTime, t)
          );
          filter.Q.setValueAtTime(fine ? 3.5 : 2.2, Math.max(ctx.currentTime, t));
          const gain = ctx.createGain();
          const dur = fine ? 0.008 : 0.018;
          const peak = (fine ? 0.42 : 0.48) * volumeRef.current;
          gain.gain.setValueAtTime(peak, Math.max(ctx.currentTime, t));
          gain.gain.exponentialRampToValueAtTime(0.001, Math.max(ctx.currentTime, t) + dur);
          src.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          src.start(Math.max(ctx.currentTime, t));
          src.stop(Math.max(ctx.currentTime, t) + dur + 0.01);
        }
      };

      const scheduleLungCycle = () => {
        if (cancelled || ctx.state !== 'running') return;
        const synth = activePresetRef.current.lungSynth || 'vesicular';
        const rr = Math.max(10, Math.min(28, rateRef.current));
        const cycleSec = 60 / rr;
        const now = ctx.currentTime + 0.04;

        if (synth === 'vesicular' || synth === 'diminished') {
          const amp = synth === 'diminished' ? 0.09 : 0.30;
          const hz = synth === 'diminished' ? 210 : 320;
          makeFilteredNoise(now, cycleSec * 0.44, hz, 1.1, 'plateau', amp);
          makeFilteredNoise(now + cycleSec * 0.44, cycleSec * 0.24, hz * 0.85, 1.1, 'decrescendo', amp * 0.65);
        } else if (synth === 'bronchial') {
          makeFilteredNoise(now, cycleSec * 0.28, 540, 2.8, 'plateau', 0.38);
          // Distinct pause, then longer louder expiration
          makeFilteredNoise(now + cycleSec * 0.38, cycleSec * 0.42, 500, 2.8, 'plateau', 0.44);
        } else if (synth === 'bronchovesicular') {
          makeFilteredNoise(now, cycleSec * 0.36, 400, 1.8, 'plateau', 0.34);
          makeFilteredNoise(now + cycleSec * 0.38, cycleSec * 0.36, 370, 1.8, 'plateau', 0.32);
        } else if (synth === 'fine_crackles') {
          makeFilteredNoise(now, cycleSec * 0.44, 320, 1.1, 'plateau', 0.24);
          makeFilteredNoise(now + cycleSec * 0.44, cycleSec * 0.22, 270, 1.1, 'decrescendo', 0.16);
          // Velcro pops late in inspiration
          makeCrackleBurst(now + cycleSec * 0.20, 14, cycleSec * 0.24, true);
        } else if (synth === 'coarse_crackles') {
          makeFilteredNoise(now, cycleSec * 0.42, 300, 1.1, 'plateau', 0.24);
          makeFilteredNoise(now + cycleSec * 0.43, cycleSec * 0.28, 260, 1.1, 'decrescendo', 0.20);
          makeCrackleBurst(now + cycleSec * 0.05, 7, cycleSec * 0.32, false);
          makeCrackleBurst(now + cycleSec * 0.45, 4, cycleSec * 0.18, false);
        } else if (synth === 'wheeze_exp') {
          makeFilteredNoise(now, cycleSec * 0.34, 340, 1.2, 'plateau', 0.24);
          makeFilteredNoise(now + cycleSec * 0.36, cycleSec * 0.48, 420, 1.6, 'decrescendo', 0.24);
          makeTone(now + cycleSec * 0.37, cycleSec * 0.46, [440, 615, 835], 0.28, 6.0);
        } else if (synth === 'rhonchi') {
          makeFilteredNoise(now, cycleSec * 0.34, 240, 1.5, 'plateau', 0.25);
          makeTone(now + cycleSec * 0.36, cycleSec * 0.44, [135, 205], 0.34, 2.2);
          makeCrackleBurst(now + cycleSec * 0.38, 4, cycleSec * 0.32, false);
        } else if (synth === 'stridor') {
          makeTone(now, cycleSec * 0.42, [740, 1110], 0.38, 5.0);
          makeFilteredNoise(now, cycleSec * 0.42, 760, 3.0, 'plateau', 0.26);
          makeFilteredNoise(now + cycleSec * 0.48, cycleSec * 0.26, 400, 1.8, 'decrescendo', 0.16);
        } else if (synth === 'pleural_rub') {
          makeFilteredNoise(now + cycleSec * 0.14, cycleSec * 0.24, 680, 3.2, 'scratch', 0.40);
          makeCrackleBurst(now + cycleSec * 0.15, 8, cycleSec * 0.22, false);
          makeFilteredNoise(now + cycleSec * 0.46, cycleSec * 0.24, 620, 3.2, 'scratch', 0.36);
          makeCrackleBurst(now + cycleSec * 0.47, 7, cycleSec * 0.20, false);
        }
      };

      const runCycle = () => {
        if (cancelled) return;
        if (station === 'heart') {
          scheduleHeartCycle();
          const nextMs = Math.round(60000 / Math.max(40, Math.min(160, rateRef.current)));
          schedulerId = window.setTimeout(runCycle, nextMs);
        } else {
          scheduleLungCycle();
          const nextMs = Math.round(60000 / Math.max(10, Math.min(28, rateRef.current)));
          schedulerId = window.setTimeout(runCycle, nextMs);
        }
      };

      runCycle();

      return () => {
        cancelled = true;
        if (schedulerId) {
          window.clearTimeout(schedulerId);
        }
      };
    } catch {
      return undefined;
    }
  }, [isPlaying, station, activePreset.id]);

  // Dispose AudioContext on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // =========================================================================
  // 3. REAL-TIME PHONOCARDIOGRAM / RESPIRATORY WAVEFORM STRIP
  // =========================================================================
  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.parentElement?.clientWidth || 640;
    canvas.width = width;
    canvas.height = 104;
    const midY = canvas.height / 2;
    const trace = new Array<number>(width).fill(0);
    let phase = 0;
    let last = performance.now();
    let raf = 0;

    const renderWave = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.008, (now - last) / 1000));
      last = now;

      if (isPlayingRef.current) {
        const cur = activePresetRef.current;
        const speedHz =
          station === 'heart'
            ? Math.max(0.5, rateRef.current / 60)
            : Math.max(0.14, rateRef.current / 60);
        phase = (phase + dt * speedHz) % 1;

        let val = 0;
        if (station === 'heart') {
          const hs = cur.heartSynth || 'normal';
          const sysEnd = 0.34;
          const s1 = Math.exp(-Math.pow((phase - 0.04) / 0.018, 2)) * Math.sin(phase * 140);
          const s2 = Math.exp(-Math.pow((phase - sysEnd) / 0.016, 2)) * Math.sin(phase * 180) * 0.85;
          val = s1 + s2;

          if (hs === 'split_s2_phys' || hs === 'split_s2_fixed') {
            val +=
              Math.exp(-Math.pow((phase - (sysEnd + 0.045)) / 0.014, 2)) *
              Math.sin(phase * 180) *
              0.72;
          } else if (hs === 's3_gallop') {
            val +=
              Math.exp(-Math.pow((phase - (sysEnd + 0.14)) / 0.025, 2)) *
              Math.sin(phase * 85) *
              0.62;
          } else if (hs === 's4_gallop') {
            val +=
              Math.exp(-Math.pow((phase - 0.92) / 0.024, 2)) *
              Math.sin(phase * 85) *
              0.55;
          } else if (hs === 'as_murmur' || hs === 'ps_murmur') {
            if (phase > 0.06 && phase < sysEnd - 0.02) {
              const env = Math.sin(((phase - 0.06) / (sysEnd - 0.08)) * Math.PI);
              val += (Math.random() - 0.5) * 1.15 * env;
            }
          } else if (hs === 'mr_murmur' || hs === 'tr_murmur') {
            if (phase > 0.05 && phase < sysEnd) {
              val += (Math.random() - 0.5) * 0.85;
            }
          } else if (hs === 'ar_murmur') {
            if (phase > sysEnd + 0.02 && phase < 0.88) {
              const env = Math.exp(-(phase - sysEnd) * 3.8);
              val += (Math.random() - 0.5) * 0.95 * env;
            }
          } else if (hs === 'ms_murmur') {
            const os = Math.exp(-Math.pow((phase - (sysEnd + 0.08)) / 0.01, 2)) * 0.75;
            val += os;
            if (phase > sysEnd + 0.10 && phase < 0.94) {
              const env = 1 - (phase - (sysEnd + 0.10)) / (0.84 - sysEnd);
              val += (Math.random() - 0.5) * 0.65 * Math.max(0.2, env);
            }
          } else if (hs === 'mvp') {
            val += Math.exp(-Math.pow((phase - 0.20) / 0.009, 2)) * 0.95;
            if (phase > 0.21 && phase < sysEnd) {
              val += (Math.random() - 0.5) * 0.65;
            }
          } else if (hs === 'pda_murmur') {
            const env = 0.4 + 0.7 * Math.exp(-Math.pow((phase - sysEnd) / 0.16, 2));
            val += (Math.random() - 0.5) * env;
          } else if (hs === 'pericardial_rub') {
            if (
              (phase > 0.07 && phase < 0.22) ||
              (phase > sysEnd + 0.05 && phase < sysEnd + 0.16) ||
              phase > 0.9
            ) {
              val += (Math.random() - 0.5) * 1.1;
            }
          }
        } else {
          const ls = cur.lungSynth || 'vesicular';
          const inInsp = phase < 0.44;
          const inExp = phase >= 0.45 && phase < 0.82;
          if (ls === 'vesicular' || ls === 'diminished') {
            const amp = ls === 'diminished' ? 0.16 : 0.45;
            if (inInsp) val = (Math.random() - 0.5) * amp * Math.sin((phase / 0.44) * Math.PI);
            else if (phase >= 0.44 && phase < 0.66) val = (Math.random() - 0.5) * amp * 0.55 * (1 - (phase - 0.44) / 0.22);
          } else if (ls === 'bronchial') {
            if (phase < 0.28) val = (Math.random() - 0.5) * 0.65;
            else if (phase > 0.38 && phase < 0.80) val = (Math.random() - 0.5) * 0.82;
          } else if (ls === 'bronchovesicular') {
            if (phase < 0.36 || (phase > 0.38 && phase < 0.74)) val = (Math.random() - 0.5) * 0.58;
          } else if (ls === 'fine_crackles') {
            if (inInsp) {
              val = (Math.random() - 0.5) * 0.34;
              if (phase > 0.20 && Math.random() < 0.36) val += (Math.random() > 0.5 ? 1 : -1) * 0.92;
            }
          } else if (ls === 'coarse_crackles') {
            if (inInsp || phase < 0.62) {
              val = (Math.random() - 0.5) * 0.38;
              if (Math.random() < 0.22) val += (Math.random() > 0.5 ? 1 : -1) * 0.85;
            }
          } else if (ls === 'wheeze_exp') {
            if (inInsp) val = (Math.random() - 0.5) * 0.30;
            else if (inExp) val = 0.55 * Math.sin(phase * 220) + 0.25 * Math.sin(phase * 340);
          } else if (ls === 'rhonchi') {
            if (inExp) val = 0.55 * Math.sin(phase * 75) + (Math.random() - 0.5) * 0.28;
          } else if (ls === 'stridor') {
            if (phase < 0.42) val = 0.75 * Math.sin(phase * 280) + (Math.random() - 0.5) * 0.2;
          } else if (ls === 'pleural_rub') {
            if ((phase > 0.14 && phase < 0.38) || (phase > 0.46 && phase < 0.70)) {
              val = (Math.random() - 0.5) * 0.98;
            }
          }
        }

        trace.push(THREE.MathUtils.clamp(val, -1.1, 1.1));
        if (trace.length > width) trace.shift();
      }

      ctx.fillStyle = '#090e18';
      ctx.fillRect(0, 0, width, canvas.height);

      // Baseline grid
      ctx.strokeStyle = 'rgba(148,163,184,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      ctx.strokeStyle = station === 'heart' ? '#34d399' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < trace.length; i++) {
        const yPx = midY - trace[i] * (canvas.height * 0.38);
        if (i === 0) ctx.moveTo(i, yPx);
        else ctx.lineTo(i, yPx);
      }
      ctx.stroke();

      raf = requestAnimationFrame(renderWave);
    };

    raf = requestAnimationFrame(renderWave);
    return () => cancelAnimationFrame(raf);
  }, [station]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
            {station === 'heart'
              ? 'EHA · محطة أصوات القلب ثلاثية الأبعاد (3D Cardiac Auscultation · Macleod OSCE)'
              : 'EHA · محطة أصوات التنفس ثلاثية الأبعاد (3D Pulmonary Auscultation · Macleod OSCE)'}
          </p>
          <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
            {station === 'heart'
              ? 'محاكاة أصوات القلب S1 و S2 والنفخات (Murmurs) مع مجسم 3D وحركة السماعة'
              : 'محاكاة أصوات التنفس والكراكل والأزيز والصرير مع مجسم 3D أمامي وخلفي'}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#5C4B24] dark:text-[#D4C59A]">
            اختر أي صوت من القائمة أو انقر مباشرة على النقاط التشريحية المضيئة على المجسم ثلاثي الأبعاد لتتحرك السماعة إلى البؤرة الصحيحة وتسمع الصوت الطبي بدقة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-[#DC2626] text-white shadow-sm'
                : 'bg-[#059669] text-white shadow-sm'
            }`}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'إيقاف الصوت والحركة' : 'تشغيل الصوت وفحص البؤرة'}</span>
          </button>
        </div>
      </div>

      {/* Main 3D + Library Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Sound Selector List (Right in RTL) */}
        <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-4 space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5D9AD] dark:border-[#3A301A] pb-2.5">
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              {station === 'heart' ? (
                <Heart className="h-4 w-4 text-[#DC2626]" />
              ) : (
                <Wind className="h-4 w-4 text-[#0284C7]" />
              )}
              <span>
                {station === 'heart'
                  ? `قائمة أصوات القلب والنفخات (${presets.length} حالة)`
                  : `قائمة أصوات التنفس والفحص الرئوي (${presets.length} حالة)`}
              </span>
            </span>
            <span className="text-[11px] font-semibold text-[#8A6212] dark:text-[#FBBF24]">
              Macleod&apos;s Clinical Exam
            </span>
          </div>

          <div className="max-h-[470px] overflow-y-auto space-y-2 pr-1">
            {presets.map((preset) => {
              const selected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`w-full text-right rounded-lg border p-3 transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-sm'
                      : 'border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] text-[#241C0B] dark:text-[#FAF3DC] hover:border-[#B88920]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs sm:text-sm font-bold leading-snug">{preset.nameAr}</div>
                      <div className="text-[11px] opacity-85 mt-0.5">{preset.nameEn}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        selected
                          ? 'bg-black/25 text-white'
                          : preset.chestpiece === 'bell'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {preset.chestpiece === 'bell' ? 'الجرس Bell' : 'الغشاء Diaphragm'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] opacity-90">
                    <span>📍 {preset.pinLabel}</span>
                    <span>{preset.categoryAr}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Rate & Volume Controls */}
          <div className="space-y-3 border-t border-[#E5D9AD] dark:border-[#3A301A] pt-3">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                <span>
                  {station === 'heart' ? 'سرعة ضربات القلب (BPM):' : 'معدل التنفس (Breaths / min):'}
                </span>
                <span className="font-mono font-bold text-[#9E7316] dark:text-[#FBBF24]">
                  {rate} {station === 'heart' ? 'bpm' : '/min'}
                </span>
              </div>
              <input
                type="range"
                min={station === 'heart' ? 45 : 10}
                max={station === 'heart' ? 140 : 28}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[#9E7316]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#5C4B24] dark:text-[#D4C59A] mb-1">
                <span className="inline-flex items-center gap-1.5">
                  {volume > 0 ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>شدة صوت السماعة:</span>
                </span>
                <span className="font-mono font-bold">{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-[#059669]"
              />
            </div>
          </div>
        </div>

        {/* 3D Interactive Thorax + Waveform + Clinical Card (Left in RTL) */}
        <div className="space-y-5 lg:col-span-7">
          {/* 3D Canvas Viewport */}
          <div className="rounded-xl border border-[#334155] bg-[#0c121e] shadow-xl overflow-hidden">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e293b] bg-[#111827] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                <Stethoscope className="h-4 w-4" />
                <span>الموضع الحالي: {activePreset.pinLabel}</span>
                <span className="hidden sm:inline text-slate-400">
                  ({activePreset.chestpiece === 'bell' ? 'Bell · جرس' : 'Diaphragm · غشاء'})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewSide('anterior')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    viewSide === 'anterior'
                      ? 'bg-[#9E7316] text-white'
                      : 'bg-[#1e293b] text-slate-300 hover:bg-[#334155]'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>أمام الصدر (Anterior)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewSide('posterior')}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    viewSide === 'posterior'
                      ? 'bg-[#9E7316] text-white'
                      : 'bg-[#1e293b] text-slate-300 hover:bg-[#334155]'
                  }`}
                >
                  <Eye className="h-3 w-3" />
                  <span>خلف الظهر (Posterior)</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  title="إعادة ضبط الزاوية"
                  className="inline-flex items-center gap-1 rounded bg-[#1e293b] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-[#334155] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Anatomical R / L Reference Strip + 3D Canvas */}
            <div className="relative">
              <div
                ref={viewportRef}
                className="h-[390px] sm:h-[450px] w-full cursor-grab active:cursor-grabbing"
              />
              <div className="pointer-events-none absolute top-3 inset-x-3 flex items-center justify-between text-[11px] font-bold">
                <span className="rounded bg-black/55 px-2 py-0.5 text-amber-300">
                  {viewSide === 'anterior' ? 'يسار المريض (Patient Left)' : 'يمين المريض (Patient Right)'}
                </span>
                <span className="rounded bg-black/55 px-2 py-0.5 text-amber-300">
                  {viewSide === 'anterior' ? 'يمين المريض (Patient Right)' : 'يسار المريض (Patient Left)'}
                </span>
              </div>
              <div className="pointer-events-none absolute bottom-2.5 inset-x-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
                <span className="rounded bg-black/60 px-2 py-1">
                  اسحب للتدوير 360° · عجلة الفأرة للتقريب · انقر على أي نقطة مضيئة لتحريك السماعة
                </span>
                <span
                  className={`rounded px-2 py-1 font-bold ${
                    activePreset.chestpiece === 'bell'
                      ? 'bg-amber-600/80 text-white'
                      : 'bg-emerald-700/80 text-white'
                  }`}
                >
                  الجهة الفعالة: {activePreset.chestpiece === 'bell' ? 'الجرس (Bell - تردد منخفض)' : 'الغشاء (Diaphragm - تردد عالٍ)'}
                </span>
              </div>
            </div>

            {/* Live Acoustic Waveform Strip */}
            <div className="border-t border-[#1e293b] bg-[#090e18] p-3">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    {station === 'heart'
                      ? 'مخطط الموجة الصوتية للقلب (Phonocardiogram)'
                      : 'مخطط الموجة الصوتية للتنفس (Respiratory Acoustic Trace)'}
                  </span>
                </span>
                <span className="font-mono text-emerald-400">
                  {isPlaying ? '● LIVE AUDIO' : 'اضغط تشغيل لسماع البؤرة'}
                </span>
              </div>
              <canvas
                ref={waveCanvasRef}
                className="w-full rounded border border-[#1e293b]"
                style={{height: '104px'}}
              />
            </div>
          </div>

          {/* Clinical OSCE Guide for Selected Site & Sound */}
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E5D9AD] dark:border-[#3A301A] pb-3">
              <div>
                <h4 className="font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  {activePreset.nameAr}
                </h4>
                <p className="text-xs font-semibold text-[#8A6212] dark:text-[#FBBF24]">
                  {activePreset.nameEn}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FCF8E8] dark:bg-[#161209] border border-[#E5D9AD] dark:border-[#4B3E22] px-2.5 py-1 text-xs font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                {activePreset.chestpiece === 'bell' ? 'استخدم الجرس (Bell) برفق' : 'استخدم الغشاء (Diaphragm) بضغط ثابت'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs sm:text-sm">
              <div className="rounded-lg bg-[#FCF8E8] dark:bg-[#161209] p-3 border border-[#E5D9AD]/70 dark:border-[#3A301A]">
                <div className="font-bold text-[#8A6212] dark:text-[#FBBF24] mb-1">
                  📍 موضع السماعة التشريحي (Landmark):
                </div>
                <div className="text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed">{activePreset.siteAr}</div>
                <div className="text-[11px] text-[#6B5A32] dark:text-[#C5B488] mt-1">{activePreset.siteEn}</div>
              </div>

              <div className="rounded-lg bg-[#FCF8E8] dark:bg-[#161209] p-3 border border-[#E5D9AD]/70 dark:border-[#3A301A]">
                <div className="font-bold text-[#8A6212] dark:text-[#FBBF24] mb-1">
                  🩺 وضعية المريض والمناورة (Positioning):
                </div>
                <div className="text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed">
                  {activePreset.patientPositionAr}
                </div>
              </div>

              <div className="rounded-lg bg-[#FCF8E8] dark:bg-[#161209] p-3 border border-[#E5D9AD]/70 dark:border-[#3A301A]">
                <div className="font-bold text-[#8A6212] dark:text-[#FBBF24] mb-1">
                  ⏱️ التوقيت والنغمة (Timing & Pitch):
                </div>
                <div className="text-[#241C0B] dark:text-[#FAF3DC]">{activePreset.timingAr}</div>
                <div className="text-[11px] text-[#5C4B24] dark:text-[#D4C59A] mt-1">{activePreset.pitchAr}</div>
              </div>

              <div className="rounded-lg bg-[#FCF8E8] dark:bg-[#161209] p-3 border border-[#E5D9AD]/70 dark:border-[#3A301A]">
                <div className="font-bold text-[#8A6212] dark:text-[#FBBF24] mb-1">
                  ↗️ الانتشار السريري (Radiation):
                </div>
                <div className="text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed">{activePreset.radiationAr}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-1">
              <div>
                <h5 className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] mb-2">
                  <Info className="h-3.5 w-3.5" />
                  <span>نقاط الامتحان السريري (OSCE Pearls):</span>
                </h5>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]">
                  {activePreset.keyFeaturesAr.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#9E7316]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h5 className="text-xs font-bold text-[#8A6212] dark:text-[#FBBF24] mb-2">
                  الأسباب الشائعة (Etiology / Differential):
                </h5>
                <ul className="space-y-1.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]">
                  {activePreset.causesAr.map((c, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
