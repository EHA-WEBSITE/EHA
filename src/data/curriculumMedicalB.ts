import {CurriculumDiscipline} from './curriculumTypes';

export const OBGYN_DISCIPLINE: CurriculumDiscipline = {
  id: 'obgyn',
  badgeLabel: 'المناهج الطبية · النسائية والتوليد',
  titleAr: 'النسائية والتوليد',
  titleEn: 'Obstetrics & Gynecology',
  subtitle:
    'مادة النسائية والتوليد الكاملة: الحمل والولادة، النزف، تسمم الحمل، الـ CTG، الطوارئ التوليدية، الأورام، والـ OSCE والحالات الطويلة.',
  curriculumSource:
    'المناهج الطبية — قسم النسائية والتوليد (Ten Teachers 21st Ed. & Williams Obstetrics 26th Ed.)',
  quickPrompts: [
    'اشرح مقاربة الحالة الطويلة (Long Case) في النسائية والتوليد بالتفصيل',
    'قارن بين Placenta Previa و Placenta Abruption والـ Vasa Previa بالتفصيل',
    'فصّل علاج تسمم الحمل الشديد (Severe Preeclampsia & Eclampsia) وبروتوكول MgSO4',
    'اشرح قراءة تخطيط نبض الجنين (CTG) والـ 4Ts لنزف ما بعد الولادة PPH',
  ],
  topics: [
    {
      id: 'ob-labor-partogram',
      titleAr: 'متابعة الحمل، الولادة الطبيعية، ومخطط الولادة (Partogram)',
      titleEn: 'Antenatal Care, Normal Labor & Partogram',
      category: 'التوليد الأساسي',
      summarySimple:
        'تمر الولادة بثلاث مراحل رئيسية (توسع عنق الرحم، خروج الجنين، خروج المشيمة) وتُراقب بالـ Partogram لكشف تعسر الولادة مبكراً.',
      keyPoints: [
        'مراحل الولادة: المرحلة 1 (كامنة <4-6 سم، نشطة ≥4-6 سم إلى 10 سم بمعدل ~1 سم/ساعة)؛ المرحلة 2 (التوسع التام لولادة الطفل، بالبكرية حتى ساعتين بدون إحصار فوق الجافية)؛ المرحلة 3 (خروج المشيمة خلال 30 دقيقة بالإدارة الفعالة Oxytocin 10 IU IM).',
        'حركات الرأس الأساسية (7 Cardinal Movements): Engagement, Descent, Flexion, Internal Rotation, Extension, External Rotation (Restitution), Expulsion.',
        'البارتوغرام (WHO Modified Partogram): خط التنبيه Alert Line وخط الفعل Action Line (بعد 4 ساعات) مع مراقبة نبض الجنين كل 15–30 دقيقة والتقلصات وتوسع عنق الرحم.',
        'عوامل الحمل عالي الخطورة وفق العيادات التعليمية: تعدد الولادات، السكري، ارتفاع الضغط، القيصرية السابقة، فقر الدم، وتحديد عمر الحمل بأدق سونار بالثلث الأول (CRL).',
      ],
      managementOrRules: [
        'الخطوة الأولى عند عبور خط التنبيه بالبارتوغرام: فحص الـ 3Ps (Power التقلصات، Passenger حجم ومجيء الجنين، Passage الحوض) ← تصحيح التقلصات بالـ Oxytocin بعد نفي عدم التناسب الحوضي CPD.',
        'الإدارة الفعالة للمرحلة الثالثة (AMTSL) تمنع 60٪ من نزف ما بعد الولادة: Oxytocin 10 IU IM عند خروج الكتف الأمامي + شد لطيف للحبل السري مع دعم الرحم.',
      ],
      examPearls: [
        'تقييم Bishop Score قبل تحريض الولادة (≥8 ملائم للولادة الطبيعية، <6 يحتاج إنضاج عنق الرحم بـ Prostaglandin E2 أو Misoprostol إذا لم توجد قيصرية سابقة).',
      ],
      diagramId: 'ob_partogram_labor',
      diagramTitle: 'مخطط البارتوغرام (Alert vs Action Line) ومستويات نزول رأس الجنين (Station)',
      diagramExplain:
        'رسم توضيحي للبارتوغرام ومستوى الشوكة الوركية (Station 0) ومراحل الولادة الثلاث.',
      keywords: ['partogram', 'normal labor', 'bishop score', 'amtsl', 'الولادة', 'النسائية'],
    },
    {
      id: 'ob-aph-pph',
      titleAr: 'النزف قبل الولادة (APH) وبعدها (PPH — قاعدة 4Ts)',
      titleEn: 'Antepartum & Postpartum Hemorrhage',
      category: 'طوارئ النزف التوليدي',
      summarySimple:
        'أي نزف مهبلي بعد الأسبوع ٢٤ (APH) ممنوع فيه الفحص المهبلي (PV) منعاً باتاً قبل عمل سونار لنفي المشيمة المتقدمة! أما نزف ما بعد الولادة (PPH ≥ 500ml طبيعي أو ≥ 1000ml قيصري) فأسبابه الأربعة تختصر بـ 4Ts.',
      keyPoints: [
        'Placenta Previa (المشيمة المتقدمة): نزف أحمر قانٍ غير مؤلم، رحم لين ومرتخٍ، الجنين حي وحالته مستقرة غالباً، يرتبط بقيصريات سابقة وتعدد الولادات.',
        'Placental Abruption (انفصال المشيمة الباكر): ألم بطني شديد ومستمر + رحم قاسٍ متخشب (Woody/Hard uterus) + نزف داكن (أو مخفي بدون نزف مهبلي) + ضائقة جنينية واضحة + خطر DIC! يرتبط بالضغط والرضوض والتدخين.',
        'Vasa Previa: تمزق أوعية جنينية مكشوفة لحظة انفجار جيب المياه ← تدهور سريع بنبض الجنين (Sinusoidal / Bradycardia) مع نزف دم جنيني، يحتاج قيصرية طارئة فوراً.',
        'نزف ما بعد الولادة PPH (الأربعة Ts): 1. Tone ارتخاء الرحم (الأشيع 70٪!) 2. Tissue بقاء مشيمة 3. Trauma تمزقات عنق/مهبل أو تمزق رحم 4. Thrombin اضطراب تخثر.',
      ],
      managementOrRules: [
        'في APH: خطان وريديان عريضان + تطابق دم + NO PV Exam حتى يثبت السونار موقع المشيمة!',
        'علاج ارتخاء الرحم (Uterine Atony — حزمة E-MOTIVE): تدليك الرحم باليدين + Oxytocin IV (أو Carbetocin) ← Ergometrine (ممنوع بالضغط!) ← Carboprost (ممنوع بالربو!) ← Misoprostol ← Tranexamic Acid 1g IV خلال 3 ساعات (تجربة WOMAN) ← بالون Bakri ثم جراحة (B-Lynch / ربط الشرايين / استئصال رحم).',
      ],
      examPearls: [
        'الاختبار السريري الذهبي بالسادسة: أي مريضة نزف مع ضغط مرتفع وبطن متخشب = Abruption حتى يثبت العكس (الضغط قد يبدو طبيعياً مخادعاً بسبب النزف!).',
      ],
      comparison: {
        title: 'مقارنة Placenta Previa مقابل Placental Abruption',
        headers: ['المعيار', 'Placenta Previa', 'Placental Abruption'],
        rows: [
          ['الألم', 'غير مؤلم (Painless)', 'ألم شديد مستمر ومفاجئ'],
          ['قوام الرحم', 'لين ومرتخٍ غير مؤلم', 'متخشب قاسٍ ومؤلم جداً (Woody)'],
          ['لون الدم', 'أحمر قانٍ (Bright red)', 'داكن (أو نزف مخفي Concealed)'],
          ['نبض الجنين وDIC', 'طبيعي غالباً', 'ضائقة جنينية شائعة وخطر DIC عالٍ'],
        ],
      },
      diagramId: 'ob_hemorrhage_placenta',
      diagramTitle: 'مقارنة Placenta Previa vs Abruption vs Vasa Previa وخطوات 4Ts لـ PPH',
      diagramExplain:
        'رسم تشريحي للرحم والمشيمة يبين اختلاف مواقع المشيمة والانفصال وخوارزمية السيطرة على نزف ما بعد الولادة.',
      keywords: ['aph', 'pph', 'placenta previa', 'abruption', '4ts', 'bakri', 'النزف'],
    },
    {
      id: 'ob-hypertension',
      titleAr: 'ارتفاع ضغط الدم بالحمل وتسمم الحمل (Preeclampsia & Eclampsia)',
      titleEn: 'Hypertensive Disorders of Pregnancy',
      category: 'الحمل عالي الخطورة',
      summarySimple:
        'يُشخص Preeclampsia بضغط ≥ 140/90 بعد الأسبوع ٢٠ مع زلال بول (Proteinuria) أو علامات تأذي أعضاء (صفيحات < 100 ألف، ارتفاع إنزيمات الكبد، كرياتينين > 1.1، صداع/غشاوة نظر، وذمة رئة). العلاج الشافي الوحيد هو الولادة!',
      keyPoints: [
        'أنواع ارتفاع الضغط بالحمل: مزمن (قبل 20 أسبوعاً)، حملي (بعد 20 بدون زلال أو تأذي أعضاء)، ما قبل الارتعاج Preeclampsia، والارتعاج Eclampsia (حدوث نوبة صرع).',
        'متلازمة HELLP الخطيرة: انحلال دم (Hemolysis) + ارتفاع إنزيمات الكبد (EL) + نقص صفيحات (LP).',
        'أدوية الضغط الآمنة بالحمل: Labetalol (خط أول)، Nifedipine، Methyldopa؛ وللطوارئ IV Labetalol أو Hydralazine أو Nifedipine فموي.',
        'سلفات المغنيسيوم (MgSO4): الدواء الوحيد لمنع وإيقاف تشنجات الإرتعاج! جرعة التحميل 4g IV ببطء ثم 1g/hr، مع مراقبة: منعكس الركبة (Patellar reflex)، التنفس (> 12–16)، والإدرار البولي (> 30ml/hr).',
      ],
      managementOrRules: [
        'عند التسمم بـ MgSO4 (غياب المنعكس أو هبوط التنفس): أوقف التسريب فوراً وأعطِ الترياق Calcium Gluconate 10% 10ml IV خلال 3 دقائق!',
        'الأسبيرين الوقائي بجرعة منخفضة (75–150mg يومياً) من الأسبوع 12 حتى الولادة يقي عاليات الخطورة من Preeclampsia.',
      ],
      examPearls: [
        'الديزيبام لا يفضل على MgSO4؛ وارتفاع الضغط الحاد ≥ 160/110 يحتاج تنزيلاً لطيفاً تدريجياً حتى لا يقل إرواء المشيمة.',
      ],
      diagramId: 'ob_preeclampsia_mgmt',
      diagramTitle: 'بروتوكول تسمم الحمل: معايير الشدة + جرعة وسمّية MgSO4',
      diagramExplain:
        'مخطط سريري عملي لإدارة مريضة Severe Preeclampsia & Eclampsia من الاستقرار إلى قرار الولادة.',
      keywords: ['preeclampsia', 'eclampsia', 'hellp', 'mgso4', 'labetalol', 'تسمم الحمل'],
    },
    {
      id: 'ob-emergencies-ctg',
      titleAr: 'الأسبوع الباكر (خارج الرحم والعنقودي)، الـ CTG، والطوارئ التوليدية',
      titleEn: 'Early Pregnancy Bleeding, CTG & Obstetric Emergencies',
      category: 'الطوارئ والمراقبة',
      summarySimple:
        'نزف الثلث الأول يشمل الإجهاض بأنواعه، الحمل خارج الرحم (Ectopic — أخطر سبب وفاة أمهات مبكراً)، والحمل العنقودي (Molar). كما نغطي قراءة CTG (DR C BRAVADO) وعسر ولادة الكتف وتدلي الحبل السري.',
      keyPoints: [
        'الحمل خارج الرحم (Ectopic): انقطاع دورة + ألم حاد أسفل البطن + نزف خفيف + إغماء أو ألم كتف. Beta-hCG موجب مع رحم فارغ بالسونار المهبلي (Discriminatory zone > 1500–2000). يُعالج بـ Methotrexate للمستقرة أو منظار Laparoscopy (Salpingectomy) لغير المستقرة.',
        'الحمل العنقودي (Molar): رحم أكبر من عمر الحمل، تقيؤ شديد (Hyperemesis)، ارتفاع hCG خيالي (>100,000)، شكل عاصفة الثلج بالسونار (Snowstorm). يعالج بتفريغ رحمي Suction evacuation ومتابعة hCG ومنع الحمل سنة.',
        'قراءة CTG (DR C BRAVADO): تقييم الخطورة، التقلصات، نبض الأساس Baseline (110–160)، التباين Variability (5–25 bpm الأهم لنفي نقص الأكسجة)، التسارعات Accelerations (مطمئنة)، والتباطؤات Decelerations (Early=ضغط الرأس طبيعي؛ Variable=ضغط الحبل؛ Late=قصور مشيمة خطير!).',
        'الطوارئ: عسر ولادة الكتف (Shoulder Dystocia ← مناورة McRoberts + ضغط فوق العانة ← لا تسحب الرأس!) وتدلي الحبل السري (Cord Prolapse ← دفع رأس الجنين باليد لأعلى + وضعية الركبة-الصدر + قيصرية فورية).',
      ],
      managementOrRules: [
        'عند أي إجهاض أو حمل خارج الرحم أو ولادة لأم فصيلتها Rh-Negative: تُعطى حقنة Anti-D (300 mcg / 1500 IU) خلال 72 ساعة لمنع تحسس الأم في الأحمال القادمة.',
        'السكري الحملي GDM: فحص OGTT بالأسابيع 24–28؛ الحمية أولاً ثم Insulin أو Metformin والهدف: صائم < 95، بعد ساعة < 140، بعد ساعتين < 120 mg/dL.',
      ],
      examPearls: [
        'تذكر قاعدة عسر ولادة الكتف "HELPERR": ولا تضغط أبداً على قاع الرحم (No Fundal Pressure) ولا تستخدم الشفط.',
      ],
      diagramId: 'ob_ctg_fetal',
      diagramTitle: 'أنماط تخطيط نبض الجنين (CTG: Early vs Variable vs Late Decelerations)',
      diagramExplain:
        'مقارنة موجة التقلص الرحمي مع التباطؤات الثلاثة وعلاقتها بحالة الجنين والتدخل المناسب.',
      keywords: ['ectopic', 'molar', 'ctg', 'shoulder dystocia', 'cord prolapse', 'anti-d', 'gdm'],
    },
    {
      id: 'gyn-aub-pcos-onc',
      titleAr: 'النسائية: النزف غير الطبيعي PALM-COEIN، الـ PCOS، الأورام، ومنع الحمل',
      titleEn: 'Gynecology: AUB, PCOS, Oncology, PID & Contraception',
      category: 'النسائية السريرية',
      summarySimple:
        'النزف الرحمي غير الطبيعي (AUB) يُصنف بـ PALM (أسباب عضوية ترى بالسونار كاللحميات والألياف) و COEIN (أسباب وظيفية وتخثرية). كما يشمل متلازمة تكيس المبايض وسرطانات عنق وبطانة الرحم والمبيض.',
      keyPoints: [
        'تصنيف PALM-COEIN: Polyp, Adenomyosis, Leiomyoma (Fibroid), Malignancy/Hyperplasia | Coagulopathy, Ovulatory, Endometrial, Iatrogenic, Not classified.',
        'الألياف الرحمية (Fibroids): أشيع ورم حميد؛ تحت المخاطية تسبب نزفاً وعقماً. تعالج بالأدوية (TXA, GnRH analogues, IUS) أو استئصال العضلوم أو الرحم.',
        'متلازمة PCOS (معايير Rotterdam 2 من 3): اضطراب إباضة (ندرة طمث) + زيادة أندروجين (شعرانية وحب شباب) + تكيسات بالسونار (≥12 أو ≥20 جريباً محيطياً). خطر ارتفاع السكري وسرطان بطانة الرحم.',
        'أورام النسائية (الأهم سريرياً): سرطان بطانة الرحم (أشيع سبب لنزف ما بعد سن اليأس ← يحتاج خزعة بطانة!)؛ سرطان عنق الرحم (HPV 16/18 ← كشف مبكر بـ Pap Smear)؛ سرطان المبيض (القاتل الصامت + CA-125 + RMI score).',
        'التهاب الحوض PID: Chlamydia & Gonorrhea ← ألم حوض + حرارة + ألم تحريك عنق الرحم (Cervical motion tenderness) ← يعالج بـ Ceftriaxone IM + Doxycycline + Metronidazole.',
      ],
      managementOrRules: [
        'نزف ما بعد سن اليأس (Postmenopausal Bleeding): يعتبر سرطان بطانة رحم حتى يثبت العكس! الخطوة الأولى سونار مهبلي لقياس سماكة البطانة (الحد < 4 ملم) + Pipelle biopsy.',
        'موانع حبوب منع الحمل المركبة COCP (UKMEC 4): صداع نصفي مع هالة (Migraine with aura)، تاريخ DVT/PE، تدخين ≥ 15 سيجارة وعمر ≥ 35، سرطان ثدي، ضغط ≥ 160/100.',
      ],
      examPearls: [
        'مضاد التخمّر الأولي للعقم مع PCOS: Letrozole (أفضل من Clomiphene)، مع إنقاص الوزن 5–10٪ و Metformin.',
      ],
      diagramId: 'gyn_palm_coein',
      diagramTitle: 'تصنيف النزف الرحمي PALM-COEIN ومواقع الألياف والسرطانات النسائية',
      diagramExplain:
        'مخطط تشريحي للرحم والمبايض يقسم أسباب AUB الهيكلية والوظيفية وخطة الفحص حسب العمر.',
      keywords: ['palm coein', 'aub', 'pcos', 'fibroid', 'cervical cancer', 'endometrial cancer', 'pid', 'contraception'],
    },
  ],
};

export const MEDICINE_DISCIPLINE: CurriculumDiscipline = {
  id: 'medicine',
  badgeLabel: 'المناهج الطبية · الباطنية',
  titleAr: 'الباطنية',
  titleEn: 'Internal Medicine',
  subtitle:
    'كل مواضيع الباطنية السريرية: القلب، الصدرية، الهضمية والكبد، الكلى والشوارد، الغدد الصماء، الأعصاب، الدم، والمفاصل مع الحالات الطويلة والـ OSCE.',
  curriculumSource:
    'المناهج الطبية — قسم الطب الباطني (Davidson 24th Ed. & Macleod’s Clinical Examination 15th Ed.)',
  quickPrompts: [
    'اشرح مقاربة مريض الاستسقاء (Ascites) و SAAG و SBP في الامتحان السريري',
    'فصّل علاج الـ DKA والـ HHS خطوة بخطوة مع أرقام البوتاسيوم والأنسولين',
    'قارن بين Nephritic و Nephrotic Syndrome ومقاربة القصور الكلوي الحاد AKI',
    'اشرح مقاربة الجلطة الدماغية (Ischemic vs Hemorrhagic Stroke) ومتى نعطي tPA',
  ],
  topics: [
    {
      id: 'med-cardio',
      titleAr: 'أمراض القلب: المتلازمة التاجية الحادة ACS، عجز القلب، والتهاب الشغاف',
      titleEn: 'Cardiology: ACS, Heart Failure & Infective Endocarditis',
      category: 'القلبية',
      summarySimple:
        'ألم الصدر الحاد يفرق بسرعة عبر الـ ECG والتروبونين إلى STEMI (قسطرة أولية خلال 90-120 د أو مذيب خثرة) و NSTEMI/UA. وعجز القلب يفرق لـ HFrEF (<40%) و HFpEF (≥50%).',
      keyPoints: [
        'ACS: تقييم فوري + القسطرة الأولية (PCI) لـ STEMI خلال 90–120 دقيقة؛ في NSTEMI يقيّم الخطورة بـ GRACE Score ويعطى Aspirin + P2Y12 (Ticagrelor/Prasugrel/Clopidogrel) + Fondaparinux/Enoxaparin.',
        'عجز القلب (HFrEF <40% — الأعمدة الأربعة 4 Pillars الحديثة ESC/AHA): ARNI (Sacubitril/Valsartan) أو ACEi + Beta-blocker (Bisoprolol/Carvedilol/Metoprolol) + MRA (Spironolactone) + مثبطات SGLT2 (Empagliflozin/Dapagliflozin لجميع درجات الكسر القذفي!).',
        'التهاب الشغاف العدوائي (IE - معايير Duke-ISCVID 2023): حمى + نفخة جديدة. S. aureus في المدمنين (الصمام ثلاثي الشرف)، S. viridans بعد قلع الأسنان، S. bovis مع سرطان القولون! يحتاج 3 مزارع دم قبل المضادات + Echo.',
        'الرجفان الأذيني والتحكم بالتخثر: نقاط CHA2DS2-VA / CHA2DS2-VASc (≥2 للرجال أو ≥3 للنساء ← يفضّل DOAC مثل Apixaban/Rivaroxaban على Warfarin بالرجفان غير الصمامي).',
        'الصمامات: تضيق الأبهري AS (ثلثية: إغماء، ذبحة، ضيق نفس مع نفخة انقباضية تشع للرقبة)؛ تضيق التاجي MS (تضخم أذين أيسر، نفخة انبساطية مع صوت فتح Opening snap).',
      ],
      managementOrRules: [
        'أدوية وذمة الرئة الحادة (Acute Pulmonary Edema - LMNOP): جلوس المريض، O2، Furosemide IV، Nitrates (إذا الضغط مناسب)، Morphine بحذر أو NIV (CPAP).',
        'ثلاثي Beck لتندب التامور (Cardiac Tamponade): هبوط ضغط + احتقان أوردة الرقبة (JVP) + خفوت أصوات القلب ← بزل التامور فوراً.',
      ],
      examPearls: [
        'التفريق بين التهاب الشغاف وتضيق الأبهر وأسبابه في الـ Long Case يعتمد على علامات Osler nodes, Janeway lesions, Splinter hemorrhages.',
      ],
      diagramId: 'med_acs_pathway',
      diagramTitle: 'مسار الطوارئ لألم الصدر الحاد (STEMI vs NSTEMI vs Aortic Dissection)',
      diagramExplain:
        'خوارزمية اتخاذ القرار خلال أول ١٠ دقائق في الطوارئ مع مقارنة النبض والضغط والـ ECG والتروبونين.',
      keywords: ['acs', 'heart failure', 'endocarditis', 'duke criteria', 'tamponade', 'الباطنية', 'القلبية'],
    },
    {
      id: 'med-resp',
      titleAr: 'الصدرية: الربو، COPD، ذات الرئة، الانصباب الجنبي، والصمة الرئوية',
      titleEn: 'Pulmonology: Asthma, COPD, Pneumonia, Effusion & PE',
      category: 'الصدرية',
      summarySimple:
        'في الصدرية نميز الانسداد العكوس (Asthma) عن غير العكوس (COPD)، ونستخدم معايير CURB-65 لذات الرئة، ومعايير Light للانصباب الجنبي، ومعايير Wells للصمة الرئوية.',
      keyPoints: [
        'نوبة الربو الحادة المهددة للحياة (GINA المحدثة): PEFR < 33%، صمت الصدر، زرقة، ارتفاع PaCO2 ← O2 + بخاخ Salbutamol + Ipratropium + Hydrocortisone IV + MgSO4 IV؛ وللوقاية يُفضل ICS-Formoterol (MART).',
        'COPD (تصنيف GOLD ABE المحدث): نسبة FEV1/FVC < 0.70 بعد الموسع؛ العلاج الموسع المزدوج LABA+LAMA (ومع الإيزينوفيل ≥300 نضيف ICS). بالتفاقم الحاد يحافظ على SpO2 بين 88–92% فقط.',
        'ذات الرئة (CURB-65): Confusion, Urea >7, RR ≥30, BP <90/60, Age ≥65. S. pneumoniae الأشيع؛ Mycoplasma للأعمار الشابة؛ Legionella مع نقص الصوديوم وإسهال.',
        'الانصباب الجنبي (Pleural Effusion): نقص أصوات + أصمّية حجرية بالقرع (Stony dullness). معايير Light للتفريق بين Exudate و Transudate.',
        'السل الرئوي (TB): سعال مزمن >3 أسابيع مع تعرق ليلي ونفث دم، قمة الرئة بالـ CXR؛ العلاج 2RIPE / 4RI (مع Pyridoxine B6 لمنع التهاب الأعصاب من Isoniazid).',
      ],
      managementOrRules: [
        'تفسير معايير Light للـ Exudate (يكفي تحقق شرط واحد): بروتين السائل/المصل > 0.5، أو LDH السائل/المصل > 0.6، أو LDH السائل > ثلثي الحد الأعلى الطبيعي للمصل.',
        'الصمة الرئوية (PE): درجة Wells منخفضة ← D-dimer؛ مرتفعة ← CTPA فوراً.',
      ],
      examPearls: [
        'لا تنسَ الأعراض الجانبية لأدوية السل: Rifampin (بول برتقالي + CYP inducer)، Isoniazid (أعصاب + كبد)، Pyrazinamide (يوريك/نقرص + كبد)، Ethambutol (التهاب العصب البصري — عمى الألوان).',
      ],
      diagramId: 'med_lights_effusion',
      diagramTitle: 'معايير لايت للانصباب الجنبي (Transudate vs Exudate) ومقارنة Asthma و COPD',
      diagramExplain:
        'مخطط يوضح أسباب الـ Transudate (عجز قلب/كبد/كلية) مقابل Exudate (عدوى/أورام/TB/PE) ومنحنى FEV1/FVC.',
      keywords: ['asthma', 'copd', 'pneumonia', 'curb65', 'light criteria', 'tb', 'pe', 'الصدرية'],
    },
    {
      id: 'med-gi-hepatology',
      titleAr: 'الهضمية والكبد: النزف الهضمي، التهاب الأمعاء، التشمع، والـ SAAG',
      titleEn: 'Gastroenterology & Hepatology',
      category: 'الهضمية والكبد',
      summarySimple:
        'من أهم محطات الـ Long Case السريرية مريض تشمع الكبد والاستسقاء (Ascites)! حساب SAAG (≥ 1.1 g/dL يعني ارتفاع ضغط الباب) وبزل السائل لنفي الـ SBP أساسيان في كل امتحان.',
      keyPoints: [
        'النزف الهضمي العلوي UGIB (أعلى رباط Treitz): تثبيت الدورة الدموية بسوائل ودم ← PPI وريدي (+ Terlipressin/Octreotide و Ceftriaxone إن اشتبه بدوالي المريء) ← ناظور معدة OGD خلال 12–24 ساعة.',
        'مرض الأمعاء الالتهابي: Crohn\'s (من الفم للشرج، يصيب كامل جدار الأمعاء Transmural، Skip lesions، نواسير، حبيبات غير متجبنة) vs Ulcerative Colitis (المستقيم والقولون فقط، مخاطي مستمر، إسهال دموي، خطر Toxic Megacolon و PSC).',
        'الاستسقاء و SAAG: إذا كان (Albumin المصل − Albumin السائل ≥ 1.1) فهو Portal Hypertension (تشمع، عجز قلب، Budd-Chiari)؛ وإذا < 1.1 فهو التهاب أو ورم أو سل بريتوني أو التهاب بنكرياس.',
        'التهاب البريتون العفوي (SBP): PMN في سائل الاستسقاء ≥ 250 خلية/ملم³ ← يعالج فوراً بـ Cefotaxime/Ceftriaxone IV + Albumin.',
        'اعتلال الدماغ الكبدي (Hepatic Encephalopathy): يعالج بـ Lactulose (لعمل 2–3 تبرّزات لينة) + Rifaximin.',
      ],
      managementOrRules: [
        'علاج جرثومة المعدة H. pylori: ثلاثي أو رباعي (PPI + Clarithromycin + Amoxicillin/Metronidazole) أو رباعي مع Bismuth 14 يوماً.',
        'Child-Pugh Score لتقييم تشمع الكبد (ABCDE: Albumin, Bilirubin, Coagulation INR, Distension Ascites, Encephalopathy).',
      ],
      examPearls: [
        'عدم وجود ارتفاع الحرارة لا ينفي SBP أبداً؛ أي مريض تشمع يتدهور فجأة يحتاج Diagnostic paracentesis!',
      ],
      comparison: {
        title: 'Crohn Disease مقابل Ulcerative Colitis',
        headers: ['الميزة', 'Crohn Disease', 'Ulcerative Colitis'],
        rows: [
          ['المكان والتوزيع', 'أي مكان بالفم للشرج (Skip lesions)', 'المستقيم ويمتد متصلاً للقولون'],
          ['العمق والنزف', 'كامل الجدار (Transmural) ونواسير', 'الغشاء المخاطي فقط وإسهال دموي غالب'],
          ['الأشعة والناظور', 'Cobblestone و String sign', 'Lead-pipe colon و Pseudopolyps'],
        ],
      },
      diagramId: 'med_abg_acidbase',
      diagramTitle: 'خوارزمية تحليل غازات الدم الشرياني (ABG) وحساب Anion Gap (MUDPILES)',
      diagramExplain:
        'مخطط عملي من ٤ خطوات لتحليل pH و PaCO2 و HCO3 والتعويض المتوقع لتمييز الاضطرابات التنفسية والاستقلابية.',
      keywords: ['ugib', 'crohn', 'uc', 'cirrhosis', 'ascites', 'saag', 'sbp', 'abg', 'الهضمية'],
    },
    {
      id: 'med-nephro-endo',
      titleAr: 'الكلى، الشوارد، السكري (DKA/HHS)، والغدد الصماء',
      titleEn: 'Nephrology & Endocrinology',
      category: 'الكلى والغدد',
      summarySimple:
        'تقسم الكلية الإصابة الحادة (AKI) إلى ما قبل كلوي (جفاف)، كلوي، وما بعد كلوي (انسداد)، مع التركيز على التفريق بين المتلازمة الكلوية (Nephrotic) والالتهابية (Nephritic) وعلاج DKA.',
      keyPoints: [
        'Nephrotic Syndrome: زلال بول > 3.5g/24h + نقص ألبومين <3 + وذمة شاملة + فرط دهون الدم (Minimal change, FSGS, Membranous).',
        'Nephritic Syndrome: دم بالبول (Dysmorphic RBC / RBC casts) + ضغط مرتفع + قلة إدرار + زلال متوسط (PSGN, IgA nephropathy, RPGN).',
        'دواعي الغسل الكلوي الطارئ (AEIOU): Acidosis شديد مقاوم، Electrolytes (بوتاسيوم >6.5 مقاوم)، Intoxication (ميثانول، ليثيوم، ساليسيلات)، Overload وذمة رئة، Uremia (التهاب تامور أو اعتلال دماغ).',
        'DKA vs HHS: الـ DKA في النوع الأول غالباً (سكر >250، pH <7.3، بيكربونات <18، كيتونات موجبة)؛ HHS في النوع الثاني كبار السن (سكر >600، أسمولية >320 بدون حماض شديد).',
        'الغدة الكظرية: متلازمة Cushing (فحص تحري Dexamethasone 1mg أو كورتيزول لعابي/بولي 24س)؛ قصور الكظر Addison (نقص صوديوم، فرط بوتاسيوم، تصبغ، هبوط ضغط ← Hydrocortisone IV طارئ!).',
      ],
      managementOrRules: [
        'بروتوكول DKA الذهبي: 1. سوائل Normal Saline أولاً (1L/hr) 2. فحص البوتاسيوم قبل الأنسولين! (إن كان K < 3.3 أوقف الأنسولين وعوّض K أولاً؛ إن 3.3–5.3 أعطِ K مع الأنسولين؛ إن > 5.3 ابدأ الأنسولين بدون K) 3. Regular Insulin 0.1 U/kg/hr، وعند هبوط السكر < 250 أضف Dextrose 5%.',
      ],
      examPearls: [
        'لا تصحح نقص الصوديوم المزمن بسرعة (> 8–10 mEq/L باليوم) لتجنب Central Pontine Myelinolysis (ODS)!',
      ],
      diagramId: 'med_dka_hhs',
      diagramTitle: 'بروتوكول علاج DKA ومقارنة المتلازمة الكلوية (Nephrotic vs Nephritic)',
      diagramExplain:
        'مخطط السوائل والبوتاسيوم والأنسولين في الـ DKA بالإضافة إلى جدول بصري للفروقات في الكبيبات الكلوية.',
      keywords: ['aki', 'ckd', 'nephrotic', 'nephritic', 'dka', 'hhs', 'cushing', 'addison', 'الكلى'],
    },
    {
      id: 'med-neuro-heme-rheum',
      titleAr: 'الأعصاب، أمراض الدم، والروماتيزم (Stroke, SLE, Anemias)',
      titleEn: 'Neurology, Hematology & Rheumatology',
      category: 'الأعصاب والدم والمفاصل',
      summarySimple:
        'عند الاشتباه بجلطة دماغية: Non-contrast CT فوراً لنفي النزيف قبل أي مميع! وفي الدم والروماتيزم نفرق فقر الدم حسب MCV، ونعرف الأجسام المضادة المفتاحية لكل مرض.',
      keyPoints: [
        'السكتة الدماغية (Stroke): Non-contrast CT brain أول خطوة. إذا استبعد النزيف وكان المريض ضمن 4.5 ساعات بدون موانع ← Alteplase أو Tenecteplase بضغط < 185/110، مع تقييم استئصال الخثرة بالقسطرة (Mechanical Thrombectomy) حتى 24 ساعة في انسداد الشرايين الكبيرة!',
        'التهاب السحايا الحاد: حمى + تيبس عنق + صداع/اضطراب وعي ← مزرعة دم + ديكساميثازون + Ceftriaxone + Vancomycin فوراً (بذل قطني LP بعد نفي ارتفاع الضغط القحفي بالـ CT إن وجدت علامات خطر).',
        'Guillain-Barré Syndrome: شلل صاعد متناظر بعد عدوى هضمية (Campylobacter) مع غياب المنعكسات وارتفاع بروتين CSF بخلايا طبيعية ← راقب السعة الحيوية FVC وعالج بـ IVIG أو Plasmapheresis.',
        'فقر الدم حسب MCV: صغير الكريات (<80: نقص حديد، ثلاسيميا، أمراض مزمنة، Sideroblastic)؛ كبير الكريات (>100: نقص B12 يسبب أعراضاً عصبية، ونقص الفوليك لا يسببها!).',
        'الروماتيزم: SLE (ANA حساس، Anti-dsDNA و Anti-Sm نوعيان، تصيب الكلى والجلد والمفاصل)؛ RA (التهاب مفاصل متناظر مع تيبس صباحي > ساعة، Anti-CCP نوعي ← يعالج بـ Methotrexate).',
      ],
      managementOrRules: [
        'حالة Status Epilepticus (تشنج >5 دقائق): تأمين مجرى الهواء + Lorazepam/Diazepam IV ← Levetiracetam / Phenytoin / Valproate IV ← تخدير Propofol/Midazolam.',
        'داء المفاصل الإنتاني (Septic Arthritis): مفصل واحد حار متورم مؤلم ← بزل المفصل Synovial fluid + مضادات وريدية + غسل المفصل فوراً.',
      ],
      examPearls: [
        'في متلازمة Myasthenia Gravis (تعب يزداد بنهاية اليوم مع تدلي الجفن): الأجسام المضادة لـ AChR و Thymoma بالصدر، العلاجات Pyridostigmine و Steroids/IVIG.',
      ],
      diagramId: 'med_stroke_ct',
      diagramTitle: 'تصنيف فقر الدم حسب MCV + خوارزمية الطوارئ للسكتة الدماغية والتهاب السحايا',
      diagramExplain:
        'خريطة سريعة لتشخيص الجلطة الدماغية خلال ٤.٥ ساعات مع مقارنة نتائج CSF بين السحايا البكتيرية والفيروسية والسل.',
      keywords: ['stroke', 'meningitis', 'gbs', 'anemia', 'sle', 'rheumatoid', 'الأعصاب', 'الدم', 'المفاصل'],
    },
  ],
};

export const SURGERY_DISCIPLINE: CurriculumDiscipline = {
  id: 'surgery',
  badgeLabel: 'المناهج الطبية · الجراحة',
  titleAr: 'الجراحة العامة والتخصصية',
  titleEn: 'General & Specialty Surgery',
  subtitle:
    'كل منهج الجراحة العامة وجراحة العظام والكسور (Bailey & Love 28th Ed.): البطن الحادة، الانسداد المعوي، الفتوق، القنوات الصفراوية والبنكرياس، الثدي والدرقية، القولون، البولية، الرضوض ATLS والعظام والحروق، والأوعية.',
  curriculumSource:
    'المناهج الطبية — قسم الجراحة العامة وجراحة العظام (Bailey & Love’s 28th Edition)',
  quickPrompts: [
    'اشرح مقاربة الفتق الإربي المباشر وغير المباشر والفخذي في امتحان الـ OSCE',
    'قارن بين انسداد الأمعاء الدقيقة والغليظة سريرياً وبالأشعة (X-ray) والعلاج',
    'فصّل التقييم الثلاثي لكتلة الثدي (Triple Assessment) وسرطان الثدي',
    'اشرح حساب نسبة الحروق (Rule of 9s) ومعادلة باركلاند وبروتوكول ATLS ABCDE',
  ],
  topics: [
    {
      id: 'surg-acute-abdomen-obstruction',
      titleAr: 'البطن الحادة، التهاب الزائدة الدودية، والانسداد المعوي',
      titleEn: 'Acute Abdomen, Appendicitis & Intestinal Obstruction',
      category: 'جراحة البطن والطوارئ',
      summarySimple:
        'مفتاح تشخيص البطن الحادة هو التفريق بين الحالة التي تحتاج فتح بطن فوري (مثل انثقاب القرحة بوجود هواء تحت الحجاب الحاجز) والحالة التي تستقر أولاً بالسوائل و NG tube (مثل الانسداد المعوي البسيط).',
      keyPoints: [
        'التهاب الزائدة الدودية الحاد: ألم يبدأ حول السرة ثم ينتقل لـ RIF (نقطة McBurney) + فقدان شهية وغثيان + حرارة خفيفة (معيار Alvarado). علامات: Rovsing, Psoas, Obturator. يعالج بـ Appendectomy مع تغطية مضادات.',
        'انثقاب قرحة الاثني عشر/المعدة: ألم مفاجئ كطعنة سكين + بطن متخشب (Board-like rigidity) + هواء حر تحت الحجاب الحاجز بأشعة الصدر واقفاً (Erect CXR) ← إنعاش ومضادات وعملية Graham Patch.',
        'انسداد الأمعاء الدقيقة (SBO): السبب الأشيع الالتصاقات بعد العمليات (Adhesions) ثم الفتوق. قيء مبكر ومستمر، ألم مغصي مركزي، مستويات سوائل وهواء متعددة مركزيّة مع طيات كاملة Valvulae conniventes بالـ X-ray.',
        'انسداد الأمعاء الغليظة (LBO): السبب الأشيع سرطان القولون الأيسر ثم Volvulus ثم الرتوج. إمساك مطلق مبكر وانتفاخ شديد، قيء متأخر، أطراف القولون بالـ X-ray مع علامة حبة القهوة (Coffee bean) في Sigmoid volvulus.',
      ],
      managementOrRules: [
        'قاعدة الانسداد المعوي ("Drip and Suck"): لا تعطي مسهلات! صيام NPO + سوائل وريدية + قسطرة أنفية معدية NG tube + قسطرة بولية + مراقبة علامات الاختناق (Strangulation: ألم مستمر، حرارة، تسرع قلب، ارتفاع WBC ← جراحة عاجلة!).',
        'Sigmoid Volvulus بدون نخر: تفريغ بمنظار مستقيم مرن (Flatus tube/Sigmoidoscopy)؛ أما Cecal volvulus فجراحة فورية غالباً.',
      ],
      examPearls: [
        'أعور (Cecum) بقطر > 10–12 سم في انسداد القولون مع صمام لفائفي مغلق (Closed-loop) على وشك الانفجار — طوارئ جراحية قصوى!',
      ],
      diagramId: 'surg_obstruction_radiology',
      diagramTitle: 'الفرق الشعاعي بين انسداد الأمعاء الدقيقة SBO والغليظة LBO و Volvulus + هواء تحت الحجاب',
      diagramExplain:
        'رسم مقارن لأشعة البطن يميز Valvulae conniventes المركزية عن Haustra المحيطية وشكل Coffee bean والـ Pneumoperitoneum.',
      keywords: ['appendicitis', 'sbo', 'lbo', 'volvulus', 'perforation', 'acute abdomen', 'الانسداد المعوي', 'الجراحة'],
    },
    {
      id: 'surg-hernias',
      titleAr: 'فتوق جدار البطن (الإربي المباشر وغير المباشر والفخذي)',
      titleEn: 'Abdominal Wall Hernias (Inguinal, Femoral, Incisional)',
      category: 'الفتوق والجدار البطني',
      summarySimple:
        'أهم فحص سريري كلاسيكي في امتحان الجراحة هو فحص الفتق الإربي! التمييز الأساسي يعتمد على موقع الفتق من الدرنة العانية (Pubic tubercle) واختبار الحلقة العميقة.',
      keyPoints: [
        'Indirect Inguinal Hernia (الأشيع): يخرج من الحلقة الأربية العميقة (Deep ring — منتصف المسافة بين ASIS والارتفاق العاني) وحشياً للـ Inferior Epigastric Vessels، وقد ينزل لكيس الصفن.',
        'Direct Inguinal Hernia: يخرج مباشرة عبر ضعف جدار مثلث Hesselbach (أنسي للأوعية الشرسوفية السفلية)، نادر الاختناق، شائع بكبار السن.',
        'Femoral Hernia: يخرج أسفل وحشي الدرنة العانية (Below & lateral to pubic tubercle) عبر القناة الفخذية — شائع أكثر في النساء وله أعلى نسبة اختناق وانسداد (خطير جداً!).',
        'عناصر مثلث Hesselbach: حافته الجانبية Inferior epigastric vessels، السفلية الرباط الإربي، والأنسي الحافة الجانبية للعضلة المستقيمة.',
      ],
      managementOrRules: [
        'التفريق بين الإربي والفخذي بالفحص: الفتق الإربي يخرج فوق وأنسي الـ Pubic tubercle، والفخذي تحت ووحشي الـ Pubic tubercle.',
        'الفتق القابل للرد: عملية اختيارية (Lichtenstein tension-free mesh repair أو منظار)؛ الفتق المختنق (Strangulated — مؤلم محمر قاسٍ لا يرجع): جراحة طارئة فورية بدون محاولة رد عنيفة!',
      ],
      examPearls: [
        'اختبار الحلقة العميقة (Deep Ring Occlusion Test): بعد رد الفتق اضغط فوق نقطة منتصف الرباط الإربي واطلب السعال؛ إذا لم يظهر الفتق فهو Indirect، وإذا خرج فهو Direct.',
      ],
      diagramId: 'surg_hernia_canal',
      diagramTitle: 'تشريح القناة الإربية ومثلث Hesselbach والفتق الفخذي وعلاقتهم بالدرنة العانية',
      diagramExplain:
        'خريطة تشريحية دقيقة توضح ASIS والارتفاق العاني والأوعية الشرسوفية السفلية ومخرج كل فتق.',
      keywords: ['hernia', 'inguinal', 'femoral', 'hesselbach', 'lichtenstein', 'الفتق'],
    },
    {
      id: 'surg-hepatobiliary-pancreas',
      titleAr: 'جراحة الكبد والمرارة واليرقان الانسدادي والبنكرياس',
      titleEn: 'Hepatobiliary, Obstructive Jaundice & Pancreatitis',
      category: 'الكبد والمرارة والبنكرياس',
      summarySimple:
        'التمييز بين مغص المرارة والتهاب المرارة وحصاة القناة الجامعة (Charcot triad) وسرطان رأس البنكرياس (يرقان غير مؤلم + علامة Courvoisier) يشكل جوهر أسئلة هذا الباب.',
      keyPoints: [
        'التهاب المرارة الحاد (Acute Cholecystitis): ألم RUQ > 6 ساعات ينتقل للكتف الأيمن + حرارة + علامة Murphy موجبة + سونار يظهر حصاة وسماكة جدار > 4 مم ← سوائل ومضادات ثم استئصال منظاري (Lap Chole).',
        'التهاب القناة الصفراوية الصاعد (Ascending Cholangitis): ثلاثي شاركو (حرارة بقشعريرة + يرقان + ألم RUQ) وخماسي رينولد (يضاف هبوط ضغط وتخليط ذهني) ← طارئ يحتاج سوائل ومضادات وتصريف صفراوي عاجل بالـ ERCP!',
        'قانون Courvoisier: يرقان انسدادي غير مؤلم مع مرارة محسوسة غير مؤلمة يعني غالباً ورماً خبيثاً برأس البنكرياس أو الأمبولة، وليس حصاة (لأن المرارة المحصاة تكون متليفة صغيرة!).',
        'التهاب البنكرياس الحاد (GET SMASHED: الحصوات والكحول 80٪): ألم شرسوفي ينفذ للظهر، يخف بالانحناء للأمام، أميلاز/ليبيز ≥ 3 أضعاف الطبيعي ← سوائل قوية (Ringer\'s lactate) + مسكنات + تغذية باكرة، وتجنب المضادات الوقائية إلا عند تأكيد نخر مصاب.',
      ],
      managementOrRules: [
        'استقصاء اليرقان الانسدادي: LFT (ارتفاع البيليروبين المباشر و ALP) ← سونار أولاً (هل القنوات متوسعة؟) ← MRCP للتشخيص ثم ERCP للعلاج أو CT للسرطان.',
      ],
      examPearls: [
        'علامات النزف الخلف بريتوني في التهاب البنكرياس النخري الشديد: علامة Cullen (حول السرة) وعلامة Grey Turner (بالخاصرتين).',
      ],
      diagramId: 'surg_biliary_tree',
      diagramTitle: 'تشريح الشجرة الصفراوية ومقارنة حصاة المرارة و CBD والـ ERCP وسرطان رأس البنكرياس',
      diagramExplain:
        'رسم توضيحي للمرارة والقناة المرارية والجامعة والبنكرياس وتطبيق قانون Courvoisier وثلاثي شاركو.',
      keywords: ['cholecystitis', 'cholangitis', 'charcot', 'courvoisier', 'pancreatitis', 'ercp', 'المرارة'],
    },
    {
      id: 'surg-breast-thyroid-colorectal-uro',
      titleAr: 'الثدي والدرقية وسرطان القولون والمسالك البولية',
      titleEn: 'Breast, Thyroid, Colorectal Cancer & Urology',
      category: 'التخصصات الجراحية',
      summarySimple:
        'لكل كتلة في الثدي قاعدة ذهبية ثابتة لا تتغير بالامتحان: التقييم الثلاثي (Triple Assessment). ولكل ألم خصية مفاجئ في شاب: التواء خصية حتى يثبت العكس بالفتح الجراحي أو الدوبلر العاجل!',
      keyPoints: [
        'كتلة الثدي (Triple Assessment): 1. الفحص السريري 2. التصوير (سونار تحت 35–40 سنة، ماموغرام فوق 35–40 سنة) 3. الخزعة النسيجية (Core Needle Biopsy). علامات الخباثة: كتلة قاسية غير متحركة، تغير جلد قشر البرتقال Peau d\'orange، انقلاب الحلمة.',
        'جراحة الغدة الدرقية: الفحص الأول TSH + سونار الرقبة + FNA للعقيدات المشبوهة. مضاعفات العملية: النزف الخانق (فك الخيوط بالسرير فوراً!)، إصابة العصب الحنجري الراجع RLN، ونقص الكالسيوم (نقص الجارات الدرقية).',
        'سرطان القولون: الجانب الأيمن يعطي فقر دم بنقص الحديد غير مفسر وكتلة بـ RIF؛ الجانب الأيسر يعطي تغير عادات التغوط وانسداداً ودم مع البراز (علامة Apple core بالصبغة، التشخيص بـ Colonoscopy + خزعة).',
        'المسالك البولية: التواء الخصية (Testicular Torsion: ألم حاد مفاجئ، خصية مرتفعة أفقية، غياب منعكس المشمرة Cremasteric، علامة Prehn سلبية ← جراحة استكشافية خلال 6 ساعات!)؛ الحصوات (Non-contrast CT KUB)، و BPH (Tamsulosin + Finasteride أو TURP).',
      ],
      managementOrRules: [
        'نزيف بعد عملية الدرقية مع صعوبة تنفس وتورم رقبة بالردهة: لا تنتظر غرفة العمليات! افتح الغرز السطحية والعميقة بجانب السرير فوراً لتفريغ الورم الدموي ثم انقل المريض للعمليات.',
        'أي مريض >50 سنة لديه فقر دم نقص حديد جديد غير مفسر: تنظير قولون ومعدة لنفي سرطان القولون الأيمن.',
      ],
      examPearls: [
        'Bile blood painless gross hematuria (دم بالبول غير مؤلم) = ورم مثانة أو كلية حتى يثبت العكس (Cystoscopy + CT Urogram).',
      ],
      diagramId: 'surg_atls_trauma',
      diagramTitle: 'بروتوكول الرضوض ATLS ABCDE وفحص الصدمات (Hypovolemic vs Neurogenic)',
      diagramExplain:
        'مخطط الرضوض الأولي والإنعاش واستجابة الجسم للصدمة النزفية بمراحلها الأربع.',
      keywords: ['breast', 'triple assessment', 'thyroid', 'colorectal', 'testicular torsion', 'urology', 'الثدي', 'الدرقية'],
    },
    {
      id: 'surg-trauma-burns-vascular',
      titleAr: 'الرضوض (ATLS)، الحروق (قاعدة الـ 9 ومعادلة باركلاند)، وجراحة الأوعية',
      titleEn: 'Trauma (ATLS), Burns & Vascular Surgery',
      category: 'الرضوض والأوعية',
      summarySimple:
        'في الرضوض ننقذ ما يقتل أولاً: A-B-C-D-E. في الحروق نحسب المساحة بقاعدة التسعات (للأطفال نستخدم جدول Lund-Browder) ونعوض السوائل بباركلاند، وفي الأوعية نفرق الإقفار الحاد (6 Ps) عن المزمن وعن الوريدي.',
      keyPoints: [
        'ATLS Primary Survey (أحدث بروتوكول): A (Airway + حماية الرقبة C-spine)، B (Breathing: تفريغ الاسترواح الموتر بالإبرة/الأصبع بالمسافة 4-5 ثم أنبوب صدر)، C (Circulation: إيقاف النزف + نقل دم متوازن 1:1:1 RBC:FFP:Platelets + Tranexamic Acid 1g IV خلال 3 ساعات في النزف الرضي + FAST)، D (GCS + حدقتين)، E (تعرية مع تجنب انخفاض الحرارة).',
        'حروق (Rule of 9s): الرأس والرقبة 9%، كل ذراع 9%، الصدر والبطن الأمامي 18%، الظهر 18%، كل رجل 18%، العجان 1%.',
        'معادلة باركلاند للحروق (>15-20% مساحة): السوائل بأول ٢٤ ساعة = 4 ml × الوزن(kg) × % الحرق (Ringer\'s lactate): نصفها بأول 8 ساعات من لحظة الحرق (وليس من وصول الطوارئ!) والنصف الآخر خلال 16 ساعة، بمراقبة الإدرار 0.5–1 ml/kg/hr.',
        'إقفار الطرف الحاد (Acute Limb Ischemia - 6 Ps): Pain, Pallor, Pulselessness, Paresthesia, Paralysis, Perishingly cold ← هيبارين وريدي فوراً + استشارة أوعية عاجلة (Embolectomy خلال 6 ساعات).',
      ],
      managementOrRules: [
        'استرواح الصدر الموتر (Tension Pneumothorax): هبوط ضغط + انحراف الرغامي للجهة المقابلة + اختفاء أصوات التنفس + فرط طبلة بالقرع ← تشخيص سريري بدون أشعة! تفريغ فوراً قبل X-ray.',
        'الغرغرينا السكرية والقدم السكرية: فحص النبض (ABPI) والحساسية والعدوى وتنظيف جراحي Debridement مع مضادات واسعة الطيف.',
      ],
      examPearls: [
        'حرق استنشاق الدخان (شعر أنف محترق، سناج بالفم، بحة صوت) يحتاج تنبيب رغامى مبكر (Early Intubation) قبل حدوث وذمة الحنجرة القاتلة!',
      ],
      diagramId: 'surg_burns_rule9',
      diagramTitle: 'مخطط قاعدة التسعات للحروق (Rule of 9s) وحساب سوائل باركلاند + حرق البالغ والطفل',
      diagramExplain:
        'رسم تشريحي للجسم الأمامي والخلفي بالنسب المئوية للحروق مع خطوة بحساب أول ٨ ساعات و١٦ ساعة.',
      keywords: ['atls', 'burns', 'rule of 9s', 'parkland', 'pneumothorax', 'limb ischemia', 'الحروق', 'الرضوض'],
    },
  ],
};

export const PEDIATRICS_DISCIPLINE: CurriculumDiscipline = {
  id: 'pediatrics',
  badgeLabel: 'المناهج الطبية · طب الأطفال',
  titleAr: 'طب الأطفال',
  titleEn: 'Pediatrics',
  subtitle:
    'كل مواضيع الأطفال السريرية: الخدج واليرقان الولادي، النمو والتغذية، جدول اللقاحات العراقي EPI، قلبية الأطفال CHD، التنفسية، الجفاف والإسهال، الكلى، أمراض الدم، والتشنجات.',
  curriculumSource: 'المناهج الطبية — قسم طب الأطفال (Nelson 22nd Ed. & الجدول التلقيحي)',
  quickPrompts: [
    'اشرح جدول اللقاحات العراقي المعتمد (EPI Schedule) كاملاً من الولادة حتى دخول المدرسة',
    'فصّل تقييم الجفاف عند الأطفال وخطط العلاج A و B و C حسب منظمة الصحة العالمية WHO',
    'قارن بين اليرقان الولادي الفسيولوجي والمرضي ومتى نبدأ العلاج الضوئي أو تبديل الدم',
    'اشرح رباعي فالو (TOF) ونوبات الزرقة (Tet spells) وبقية أمراض القلب الخلقية',
  ],
  topics: [
    {
      id: 'peds-neonatology',
      titleAr: 'حديثو الولادة: الإنعاش الولادي، أبغار، اليرقان، والـ RDS',
      titleEn: 'Neonatology: NRP, Apgar, Jaundice & RDS',
      category: 'حديثو الولادة',
      summarySimple:
        'تقويم أبغار يُقاس بالدقيقة 1 و 5 (وليس لبدء الإنعاش!). واليرقان الولادي إن ظهر بأول ٢٤ ساعة فهو مرضي دائماً ويستوجب البحث عن عدم توافق الدم أو نقص G6PD.',
      keyPoints: [
        'حرز أبغار (APGAR): Appearance, Pulse, Grimace, Activity, Respiration (كل بند 0-2).',
        'اليرقان الولادي: الفسيولوجي يظهر باليوم 2–3 وينتهي خلال 1–2 أسبوع وهو غير مباشر (Unconjugated)؛ المرضي يظهر خلال <24 ساعة (ABO, Rh incompatibility, G6PD deficiency - شائع جداً بالعراق!) أو يستمر >14 يوم بالتمام (تحقق من Direct bilirubin لنفي Biliary Atresia!).',
        'عسر التنفس الولادي (RDS / Hyaline Membrane Disease): بالخدج (<34 أسبوعاً) لنقص الـ Surfactant ← Ground-glass + Air bronchogram بالأشعة. الوقاية بـ Betamethasone للأم قبل الولادة؛ العلاج CPAP + Surfactant.',
        'الإنتان الولادي (Neonatal Sepsis): باكر (<72س: GBS, E. coli) أو متأخر (>72س) ← Ampicillin + Gentamicin (أو Cefotaxime).',
      ],
      managementOrRules: [
        'يرقان غير مباشر مرتفع يتجاوز عتبات AAP المحدّثة حسب العمر بالساعات والحمل: العلاج الضوئي المكثف (Phototherapy 460–490nm)، وعند الفشل أو علامات الاعتلال العصبي الحاد ← تبديل الدم (Exchange Transfusion)!',
        'البيليروبين المباشر > 20٪ من الكلي أو > 1–2 mg/dL دائماً مرضي ويتطلب نفي انسداد القنوات الصفراوية (Kasai operation قبل 45–60 يوماً!).',
      ],
      examPearls: [
        'تنفس أزرق يتحسن بالبكاء ويسوء بالرضاعة مع عدم القدرة على إدخال قسطرة بالأنف = رتق قمع الأنف (Choanal Atresia) المرتبط بـ CHARGE.',
      ],
      diagramId: 'peds_jaundice_bili',
      diagramTitle: 'تصنيف اليرقان الولادي (أول ٢٤ ساعة vs ٢-٧ أيام vs مطوّل) + علاج RDS',
      diagramExplain:
        'مخطط تفريقي عملي يميز الأسباب الانحلالية والفسيولوجية والانسدادية مع عتبات التداخل العلاجي.',
      keywords: ['apgar', 'neonatal jaundice', 'g6pd', 'rds', 'kernicterus', 'biliary atresia', 'حديثو الولادة'],
    },
    {
      id: 'peds-epi-growth-nutrition',
      titleAr: 'جدول اللقاحات العراقي، معالم النمو، وسوء التغذية (Marasmus vs Kwashiorkor)',
      titleEn: 'Iraqi EPI Vaccines, Milestones & Malnutrition',
      category: 'النمو واللقاحات والتغذية',
      summarySimple:
        'جدول التلقيح (EPI) سؤال أساسي في كل امتحان سريري للأطفال! كما نفرق الهزال (Marasmus: نقص سعرات عام) عن الكواشيوركور (Kwashiorkor: نقص بروتين مع وذمة).',
      keyPoints: [
        'جدول اللقاحات العراقي: عند الولادة (BCG + OPV0 + HepB0) | بعمر شهرين (السداسي Pentavalent + HepB/Hib + IPV + OPV + Rotavirus + PCV) | ٤ أشهر (السداسي/خماسي + OPV + Rota + PCV) | ٦ أشهر (السداسي + OPV + PCV) | ٩ أشهر (الحصبة المنفردة + فيتامين A) | ١٢ شهراً (MMR1) | ١٨ شهراً (MMR2 + منشط رباعي/خماسي + OPV).',
        'معالم النمو المهمة: تثبيت الرأس 3–4 أشهر، الجلوس بدون دعم 6–8 أشهر، المشي 12–15 شهراً، نطق ماما/بابا مع فهم 12 شهراً، جمل من كلمتين بعمر سنتين.',
        'تضاعف وزن الولادة بعمر 4–5 أشهر، وثلاثة أضعاف بعمر سنة، وطول الولادة يزداد 50٪ بعمر سنة.',
        'سوء التغذية الحاد SAM: Marasmus (نقص طاقة وبروتين، وجه كبار السن، ضمور عضلات ودهون، بدون وذمة) مقابل Kwashiorkor (وذمة بالقدمين والوجه، كبد متضخم دهني، شعر باهت متقصف Flag sign، تقرحات جلدية).',
      ],
      managementOrRules: [
        'الرضاعة الطبيعية الخالصة (Exclusive Breastfeeding) لأول 6 أشهر ثم إضافة الأغذية التكميلية مع الاستمرار للسنتين.',
        'فيتامين D الوقائي للرضع 400 IU يومياً، والـ Rickets (الكساح) يعالج بفيتامين D مع الكالسيوم.',
      ],
      examPearls: [
        'الموانع الحقيقية للتلقيح محدودة جداً: حساسية شديدة مفرطة (Anaphylaxis) لجرعة سابقة، أو اللقاحات الحية (BCG, OPV, MMR) لدى مضعفي المناعة الشديدة؛ أما الزكام الخفيف أو الإسهال البسيط فلا يمنع التلقيح!',
      ],
      diagramId: 'peds_iraqi_epi',
      diagramTitle: 'مخطط جدول اللقاحات العراقي (EPI) ومعالم التطور الحركي والعقلي للسنة الأولى',
      diagramExplain:
        'جدول مرئي مرتب بالأعمار من الولادة إلى دخول المدرسة مع أهم محطات الفحص التطوري.',
      keywords: ['iraqi epi', 'vaccines', 'milestones', 'marasmus', 'kwashiorkor', 'rickets', 'اللقاحات', 'الأطفال'],
    },
    {
      id: 'peds-cardio-resp',
      titleAr: 'قلبية الأطفال (CHD, TOF, Rheumatic Fever) وتنفسية الأطفال',
      titleEn: 'Pediatric Cardiology & Respiratory Emergencies',
      category: 'القلبية والتنفسية',
      summarySimple:
        'أمراض القلب الخلقية تنقسم لغير مزرقة (L→R shunt: VSD, ASD, PDA) ومزرقة (R→L shunt: رباعي فالو TOF و TGA). وفي التنفسية التفريق الحاسم هو بين الخناق الفيروسي (Croup) والتهاب لسان المزمار القاتل (Epiglottitis).',
      keyPoints: [
        'أمراض القلب الخلقية غير المزرقة: VSD الأشيع (نفخة انقباضية شاملة على الحافة اليسرى السفلى)، ASD (انشطار S2 ثابت Wide fixed split S2)، PDA (نفخة مستمرة كصوت الماكينة وتغلق بالـ Indomethacin).',
        'رباعي فالو (TOF - PROVe): تضيق رئوي PS + ضخامة بطين أيمن RVH + أبهر راكب Overriding aorta + VSD. نوبات الزرقة (Tet spells) تتحسن بوضعية القرفصاء (Squatting / Knee-chest position)!',
        'الحمى الرثوية الحادة (Revised Jones Criteria): التهاب مفاصل مهاجر، التهاب قلب، حركات لا إرادية Chorea، حمامى هامشية، عقيدات تحت الجلد + إثبات Streptococcal infection (ASO titer) ← Penicillin + Aspirin/Steroids.',
        'تنفسية الأطفال: Croup (فيروس Parainfluenza: سعال نباحي Barking cough و Steeple sign بالأشعة ← Dexamethasone + Epinephrine بخار) مقابل Epiglottitis (H. influenzae B: طفل جالس منحنٍ للأمام مع لعاب سائل وحرارة عالية بدون سعال ← لا تفحص الحلق بخافض لسان! أَمّن المجرى بغرفة العمليات + Ceftriaxone).',
        'Bronchiolitis (RSV < سنتين): صفير وخراخر بعد زكام ← دعم تنفسي وأوكسجين وسوائل (لا تنصح الروتينات بالموسعات أو الكورتيزون).',
      ],
      managementOrRules: [
        'إسعاف نوبة الزرقة Tet Spell فوراً: وضع الطفل بوضعية الركبة للصدر (Knee-chest) + أكسجين + Morphine + سوائل وريدية + Propranolol (أو Phenylephrine لرفع المقاومة الجهازية).',
      ],
      examPearls: [
        'PDA المعتمد عليها للبقاء حياً في الـ TGA أو تضيق الأبهر الحرج تبقى مفتوحة بإعطاء Prostaglandin E1!',
      ],
      diagramId: 'peds_chd_tof',
      diagramTitle: 'مقارنة تحويلة VSD/PDA مقابل رباعي فالو TOF + مقارنة Croup vs Epiglottitis',
      diagramExplain:
        'رسم يوضح مسار الدم في القلب الطبيعي مقابل TOF وسبب نفع وضعية القرفصاء، مع رسم لمجرى الهواء العلوي في Croup (Steeple) مقابل Epiglottitis (Thumbprint).',
      keywords: ['tof', 'vsd', 'pda', 'jones criteria', 'croup', 'epiglottitis', 'bronchiolitis', 'قلبية الأطفال'],
    },
    {
      id: 'peds-gi-nephro-heme-neuro',
      titleAr: 'الإسهال والجفاف (WHO)، الكلى، أمراض الدم (Thalassemia)، والتشنجات',
      titleEn: 'Dehydration, Pediatric GI, Nephrology, Hematology & Neurology',
      category: 'الهضمية والدم والكلى والأعصاب',
      summarySimple:
        'أهم موضوع يومي في ردهة الأطفال هو تقييم درجة الجفاف (بلا جفاف ← Plan A؛ جفاف متوسط ← Plan B بـ ORS؛ جفاف شديد ← Plan C بسوائل IV)، بالإضافة إلى تضيق البواب والانغلاف المعوي والثلاسيميا والتشنجات الحرارية.',
      keyPoints: [
        'تضيق البواب الضخامي (Pyloric Stenosis): رضيع عمره 3–6 أسابيع (ذكر بكر غالباً)، قيء غير صفراوي قذفي بعد الرضاعة (Projectile non-bilious)، زيتونة محسوسة بالبطن + قلاء استقلابي ناقص البوتاسيوم والكلور (Hypochloremic hypokalemic metabolic alkalosis).',
        'الانغلاف المعوي (Intussusception): 6–18 شهراً، ألم مغصي متقطع حاد مع ثني الرجلين + براز جيلي الكشمش (Red currant jelly) + شكل الهدف Target sign بالسونار ← رد هوائي/سائل Enema إذا استقر.',
        'داء البطن الحساس للغلوتين (Celiac Disease): إسهال دهني مزمن وفشل نمو بعد إدخال الحنطة (Anti-tTG IgA + خزعة اثني عشر).',
        'كلية الأطفال: الأشيع Minimal Change Nephrotic Syndrome (طفل 2–6 سنوات منتفخ العينين، يستجيب للبريدنيزولون!). مقابل PSGN بعد التهاب حلق/جلد مع دم بالبول وتدني C3.',
        'أمراض الدم العراقية المهمة: بيتا ثلاسيميا الكبرى (فقر دم شديد بعمر 4–6 أشهر، سحنة ثلاسيمية، تضخم طحال وكبد، شكل Crew-cut بجمجمة الأشعة ← نقل دم متكرر + Deferasirox لطرد الحديد)، وفقر الدم المنجلي (أزمات ألم و Acute Chest Syndrome)، و ITP.',
        'التشنجات الحرارية (Febrile Seizures): 6 أشهر – 5 سنوات؛ البسيطة (<15 د، معممة، مرة واحدة خلال 24س) حميدة ولا تحتاج علاجاً مستمراً؛ المعقدة تتطلب استبعاد التهاب السحايا.',
      ],
      managementOrRules: [
        'خطة B للجفاف المتوسط: محلول الإماهة الفموي ORS بجرعة 75 ml/kg خلال 4 ساعات + حبوب الزنك 10–20mg لمدة 10–14 يوماً.',
        'خطة C للجفاف الشديد (عينيان غائرتان، غياب الوعي/خمول، جلد يعود ببطء شديد >2 ثانية): Ringer\'s Lactate 100 ml/kg مقسمة حسب العمر (<12 شهر: 30ml/kg في ساعة ثم 70ml/kg في 5 ساعات؛ ≥12 شهر: 30 في 30 د ثم 70 في 2.5 ساعة).',
      ],
      examPearls: [
        'المولود الذي يتقيأ مادة خضراء صفراوية (Bilious vomiting) طارئ جراحي لاستبعاد Malrotation with Midgut Volvulus!',
      ],
      diagramId: 'peds_dehydration_who',
      diagramTitle: 'تقييم الجفاف عند الأطفال (WHO Plans A / B / C) وعلامات Pyloric Stenosis و Intussusception',
      diagramExplain:
        'مخطط علاجي سريع لحساب كمية الـ ORS والسوائل الوريدية بـ ml/kg حسب وزن الطفل وعمره.',
      keywords: ['dehydration', 'ors', 'plan c', 'pyloric stenosis', 'intussusception', 'thalassemia', 'nephrotic', 'febrile seizure', 'الأطفال'],
    },
  ],
};
