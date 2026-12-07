export type JokerBranchMode = 'all' | 'medicine' | 'surgery' | 'obgyn' | 'pediatrics';

export interface PatientCaseFill {
  name: string;
  age: string;
  sex: string;
  occupation: string;
  residence: string;
  complaint: string;
  duration: string;
  pmh: string;
  psh: string;
  drugs: string;
  allergy: string;
  diagnosis: string;
}

export const EMPTY_PATIENT_FILL: PatientCaseFill = {
  name: '',
  age: '',
  sex: '',
  occupation: '',
  residence: '',
  complaint: '',
  duration: '',
  pmh: '',
  psh: '',
  drugs: '',
  allergy: '',
  diagnosis: '',
};

export interface JokerParagraphBlock {
  id: string;
  order: number;
  titleAr: string;
  titleEn: string;
  shortLabelAr: string;
  shortLabelEn: string;
  branchTagAr: string;
  branchTagEn: string;
  paragraphEn: string;
  paragraphAr: string;
  byBranch?: Partial<
    Record<
      Exclude<JokerBranchMode, 'all'>,
      {
        en: string;
        ar: string;
      }
    >
  >;
  tipAr: string;
  tipEn: string;
}

export const UNIVERSAL_4BRANCH_JOKER_PARAGRAPHS: JokerParagraphBlock[] = [
  {
    id: 'joker-p1-personal-data',
    order: 1,
    titleAr: '١. البيانات الشخصية (Personal Data / Biodata)',
    titleEn: '1. Personal Data (Biodata & Informant)',
    shortLabelAr: '١. البيانات',
    shortLabelEn: '1. Biodata',
    branchTagAr: 'الخطوة ١ · البداية',
    branchTagEn: 'Step 1 · Biodata',
    paragraphEn:
      'My patient is [Name], a [Age]-year-old [Sex], [Married / Single / Widowed], working as [Occupation], originally from and residing in [Residence] [Pediatrics: history obtained from the Mother/Father who is reliable]. Date of admission is [Date], and verbal informed consent was obtained after greeting and introducing myself.',
    paragraphAr:
      'المريض/ة [الاسم]، يبلغ من العمر [العمر] سنة، [ذكر/أنثى]، [متزوج/أعزب]، يعمل [المهنة]، ويسكن في [عنوان السكن] [وفي الأطفال: تم أخذ القصة من الأم/الأب وهو مخبر موثوق]. تاريخ المراجعة/الدخول هو [التاريخ]، وقد تم الترحيب وأخذ الموافقة الشفوية قبل البدء.',
    byBranch: {
      medicine: {
        en: 'My patient is [Name], a [Age]-year-old [Sex], [Married / Single / Widowed], working as [Occupation], residing in [Residence], admitted on [Date] via [ED / Medical Ward]. History was taken directly from the patient who is conscious, oriented, and reliable after obtaining verbal consent.',
        ar: 'المريض/ة [الاسم]، بعمر [العمر] سنة، [ذكر/أنثى]، [متزوج/أعزب]، يعمل [المهنة]، ويسكن في [عنوان السكن]، دخل الردهة الباطنية بتاريخ [التاريخ]. تم أخذ القصة مباشرة من المريض وهو واعٍ ومدرك وموثوق بعد التعريف بالنفس وأخذ الموافقة.',
      },
      surgery: {
        en: 'My patient is [Name], a [Age]-year-old [Sex], [Married / Single], working as [Occupation], residing in [Residence], admitted to the Surgical Ward/ED on [Date]. Verbal consent was obtained from the patient, and vital stability was confirmed prior to detailed surgical questioning.',
        ar: 'المريض/ة [الاسم]، بعمر [العمر] سنة، [ذكر/أنثى]، [متزوج/أعزب]، يعمل [المهنة]، ويسكن في [عنوان السكن]، راجع ردهة/طوارئ الجراحة بتاريخ [التاريخ]. تم أخذ الموافقة الشفوية والتأكد من استقرار حالته الحيوية قبل أخذ القصة الجراحية.',
      },
      obgyn: {
        en: 'My patient is Mrs. [Name], a [Age]-year-old married female, [Housewife / Occupation], residing in [Residence], currently Gravida [__] Para [__]+[__], at [__] weeks gestation (or non-pregnant gynecology), admitted on [Date]. Privacy and chaperone presence were ensured with full verbal consent.',
        ar: 'المريضة السيدة [الاسم]، بعمر [العمر] سنة، متزوجة، [ربة بيت / المهنة]، تسكن في [عنوان السكن]، حامل/غير حامل (G[__]P[__]+[__]) في الأسبوع [__]، دخلت بتاريخ [التاريخ]. تم تأمين الخصوصية التامة وأخذ الموافقة الشفوية قبل البدء.',
      },
      pediatrics: {
        en: 'My patient is [Name], a [Age: days/months/years]-old [Male/Female] child, residing in [Residence], admitted on [Date]. History was obtained from the [Mother / Father] who lives with the child, is reliable, and gave verbal informed consent.',
        ar: 'الطفل/ة [الاسم]، بعمر [العمر باليوم/الشهر/السنة]، [ذكر/أنثى]، يسكن مع عائلته في [عنوان السكن]، دخل ردهة الأطفال بتاريخ [التاريخ]. تم أخذ القصة من [الأم/الأب] المرافق/ة للطفل وهو مُخبر موثوق بعد أخذ الموافقة.',
      },
    },
    tipAr: 'ابدأ دائماً بالبيانات الشخصية كاملة بالترتيب: الاسم، العمر، الجنس، الحالة الاجتماعية، المهنة، السكن، المُخبِر وتاريخ الدخول.',
    tipEn: 'Always start strictly with Personal Data: Name, Age, Sex, Marital status, Occupation, Residence, Informant, and Admission date.',
  },
  {
    id: 'joker-p2-chief-complaint',
    order: 2,
    titleAr: '٢. الشكوى الرئيسية والمدة (Chief Complaint & Duration)',
    titleEn: '2. Chief Complaint (CC) & Exact Duration',
    shortLabelAr: '٢. الشكوى',
    shortLabelEn: '2. Chief Complaint',
    branchTagAr: 'الخطوة ٢ · الشكوى',
    branchTagEn: 'Step 2 · Chief Complaint',
    paragraphEn:
      'The patient presented to the [Emergency Department / Outpatient Clinic / Ward] complaining mainly of [Main Symptom in patient’s own words] of [Exact Duration: hours / days / weeks] prior to admission.',
    paragraphAr:
      'راجع المريض/ة [الطوارئ / العيادة الاستشارية / الردهة] بشكوى رئيسية هي [العرض الأساسي بكلمات المريض دون تسمية تشخيص] منذ [المدة الدقيقة: ساعات / أيام / أسابيع] قبل المراجعة.',
    byBranch: {
      medicine: {
        en: 'The patient presented complaining mainly of [Main Symptom — e.g., central chest pain / progressive shortness of breath / yellowish discoloration / hematemesis] of [Exact Duration] prior to admission.',
        ar: 'راجع المريض/ة بشكوى رئيسية هي [العرض الباطني الأساسي — مثل: ألم صدر / ضيق نفس / اصفرار / تقيؤ دموي] منذ [المدة الدقيقة] قبل الدخول.',
      },
      surgery: {
        en: 'The patient presented to surgery complaining mainly of [Main Symptom — e.g., right iliac fossa abdominal pain / groin swelling / trauma to right leg] of [Exact Duration] prior to presentation.',
        ar: 'راجع المريض/ة قسم الجراحة بشكوى رئيسية هي [العرض الجراحي — مثل: ألم أسفل يمين البطن / انتفاخ إربي / ضربة أو كسر] منذ [المدة الدقيقة] قبل المراجعة.',
      },
      obgyn: {
        en: 'The patient presented complaining mainly of [Main Symptom — e.g., painless vaginal bleeding / labor pains / severe headache & high BP / heavy menstrual bleeding] of [Exact Duration].',
        ar: 'راجعت المريضة بشكوى رئيسية هي [العرض النسائي أو التوليدي — مثل: نزف مهبلي / آلام مخاض / صداع وارتفاع ضغط / نزف دورة غزير] منذ [المدة الدقيقة].',
      },
      pediatrics: {
        en: 'The child was brought by the parents complaining mainly of [Main Symptom — e.g., high-grade fever / frequent watery diarrhea / noisy breathing / generalized convulsion] of [Exact Duration].',
        ar: 'أُحضر الطفل/ة من قبل الأهل بشكوى رئيسية هي [العرض الأساسي — مثل: ارتفاع حرارة / إسهال مائي / ضيق نفس وصفير / نوبة اختلاج] منذ [المدة الدقيقة].',
      },
    },
    tipAr: 'تُكتب الشكوى الرئيسية بجملة واحدة قصيرة تذكر العرض بكلمات المريض + المدة الدقيقة فقط (بدون تشخيص طبي).',
    tipEn: 'Keep Chief Complaint strictly to one concise sentence: the patient’s own symptom + exact duration (never state a diagnosis here).',
  },
  {
    id: 'joker-p3-present-history',
    order: 3,
    titleAr: '٣. تاريخ المرض الحالي (History of Present Illness / Present History)',
    titleEn: '3. History of Present Illness (Present History / SOCRATES)',
    shortLabelAr: '٣. الحاضر',
    shortLabelEn: '3. Present History',
    branchTagAr: 'الخطوة ٣ · الحاضر',
    branchTagEn: 'Step 3 · Present History',
    paragraphEn:
      'The patient was in their usual state of health until [Exact Time] when the condition began [suddenly / gradually] at [Site], described as [dull / colicky / sharp / tearing], radiating to [Radiation site / nowhere], severity [__/10], with a [progressive / constant / intermittent] course, aggravated by [Trigger] and partially relieved by [Reliever]. Associated branch symptoms: [Medicine: dyspnea/orthopnea/edema/palpitations]; [Surgery: pain migration/bilious vomiting/absolute constipation/irreducibility]; [OBGYN: vaginal bleed/PROM/PET headache & visual blur/fetal movement]; [Pediatrics: poor feeding/wet diapers/lethargy/rash/seizure]. No pre-hospital improvement occurred.',
    paragraphAr:
      'كان المريض بصحة جيدة معتادة حتى قبل [المدة] حيث بدأت الشكوى بشكل [مفاجئ/تدريجي] في [الموقع] وبوصف [ضاغط/مغصي/واخز/حارق] ينتشر إلى [مكان الانتشار/لا ينتشر]، بشدة [__/١٠] ومسار [متصاعد/ثابت/متقطع]، يزداد بـ [المهيّج] ويخف بـ [المخفّف]. الأعراض المرافقة حسب الفرع: (باطنية: [ضيق نفس/كتمة استلقائية/ورم ساقين])؛ (جراحة: [انتقال الألم/قيء صفراوي/انقطاع غازات])؛ (نسائية: [نزف/نزول ماء/صداع وزغللة/حركة جنين])؛ (أطفال: [ضعف رضاعة/قلة حفاضات/خمول/طفح/اختلاج]).',
    byBranch: {
      medicine: {
        en: 'The patient was in their usual state of health until [Duration] ago when [Main Symptom] started [suddenly / gradually] at [Site], [crushing / pleuritic / burning] in character, radiating to [left arm & jaw / back / nowhere], severity [__/10], [progressive / intermittent], aggravated by [exertion / lying flat] and relieved by [rest / GTN / leaning forward]. It was associated with [dyspnea, orthopnea, PND, cold sweating, palpitations, ankle edema, cough, fever, hematemesis, melena, or focal weakness — specify positives and key negatives], prompting hospital presentation.',
        ar: 'كان المريض بصحة جيدة معتادة حتى قبل [المدة] حين بدأ [العرض الأساسي] بشكل [مفاجئ/تدريجي] في [الموقع] وبوصف [ضاغط/مغصي/ناخز] ينتشر إلى [الذراع الأيسر والفك/الظهر/لا ينتشر]، بشدة [__/١٠] ومسار [متصاعد/ثابت/متقطع]، يزداد بـ [الجهد/الاستلقاء] ويخف بـ [الراحة/حبة تحت اللسان]. رافقته أعراض: [ضيق نفس، كتمة استلقائية، تعرق بارد، خفقان، تورم ساقين، سعال، حرارة، تقيؤ دموي أو تغير عصبي — مع نفي السلبيات المهمة]، مع ذكر العلاجات الأولية قبل المستشفى.',
      },
      surgery: {
        en: 'The patient was well until [Duration] ago when [Main Symptom] started [suddenly / gradually] at [Initial Site, e.g., periumbilical] and shifted to [Final Site, e.g., RIF / groin], [colicky / sharp / constant] in nature, severity [__/10], aggravated by [coughing / movement / food] and relieved by [lying still]. Associated surgical features: [anorexia, nausea/vomiting (food vs bilious vs feculent), abdominal distension, absolute constipation (no flatus/stool), swelling reducibility/cough impulse, PR bleeding, dysuria/hematuria, or in trauma: exact mechanism, open wound & neurovascular sensation]. Last oral intake was [__] hours ago.',
        ar: 'كان المريض سليماً حتى قبل [المدة] حين بدأ [العرض الأساسي] بشكل [مفاجئ/تدريجي] في [الموضع الأول مثل حول السرة] ثم انتقل إلى [الموضع النهائي مثل أسفل اليمين]، بشدة [__/١٠]، يزداد بـ [السعال/الحركة/الأكل] ويخف بـ [السكون]. الأعراض الجراحية المرافقة: [فقدان شهية، قيء وكميته ولونه (أكل أم صفراوي)، انتفاخ بطن، انقطاع الغازات والخروج، قابلية الكتلة للرد بالسعال والاستلقاء، دم بالخروج أو البول، أو آلية الحادث والخدر بالطرف]. آخر وجبة كانت قبل [__] ساعة.',
      },
      obgyn: {
        en: 'Her current pregnancy / gynecological complaint began [Duration] ago when she noticed [Main Symptom], [sudden / gradual] onset, [painless vs painful], amount/character [pads soaked / clots / gush of clear liquor / regular uterine contractions]. Key obstetric/gyn enquiry: fetal movements are [normal / reduced], and she denies [or reports] severe frontal headache, visual blurring, epigastric/RUQ pain (severe PET), fever/foul discharge, dysuria, postcoital or intermenstrual bleeding. Antenatal follow-up was [regular / irregular], Blood group [__ Rh +/-], and dating scan confirmed [__] weeks.',
        ar: 'بدأت الشكوى الحالية قبل [المدة] بظهور [العرض الأساسي] بشكل [مفاجئ/تدريجي] [مؤلم/غير مؤلم] وبشدة/كمية [عدد الفوط/خثر/اندفاع ماء/تقلصات منتظمة]. بالاستقصاء التوليدي والنسائي: حركة الجنين [طبيعية/ناقصة]، وتنفي [أو تذكر] الصداع الشديد، غشاوة النظر، الألم الشرسوفي (تسمم الحمل)، الحرارة والإفرازات ذات الرائحة، أو النزف بعد الجماع. متابعة الحمل [منتظمة/متقطعة] وفصيلة الدم [__ Rh].',
      },
      pediatrics: {
        en: 'The child was well until [Duration] ago when he/she developed [Main Symptom] of [sudden / gradual] onset and [progressive / fluctuating] course. Regarding hydration and systemic status: oral/breast feeding is [good / poor], wet diapers number [__ per day / normal vs reduced], activity level is [playful / lethargic / irritable], with [no / associated] high fever, repeated vomiting (clear vs bilious), watery/bloody diarrhea, cough/grunting, skin rash, or abnormal movements/convulsions. Home antipyretics/ORS were [given / not given] prior to arrival.',
        ar: 'كان الطفل بصحة جيدة حتى قبل [المدة] حين ظهر لديه [العرض الأساسي] بشكل [مفاجئ/تدريجي] ومسار [متصاعد/متذبذب]. بخصوص السوائل والحالة العامة: الرضاعة/الشرب [جيد/ضعيف]، عدد الحفاضات المبللة [__ باليوم / طبيعي أم قليل]، النشاط [طبيعي/خمول أو تهيج]، مع [عدم وجود / وجود] حرارة عالية، قيء متكرر أو صفراوي، إسهال مائي/مدمى، ضيق نفس، طفح جلدي أو نوبة اختلاج، وقد أُعطي بالمنزل [خافض حرارة/محلول إماهة/لا شيء].',
      },
    },
    tipAr: 'اتبع التسلسل الزمني المنضبط: الحالة الصحية المعتادة ← البداية ← تحليل SOCRATES ← الأعراض المرافقة الخاصة بالفرع ← ما أُخذ قبل المستشفى.',
    tipEn: 'Follow strict chronological narrative: well until → onset & SOCRATES → branch-specific positives/negatives → pre-hospital care.',
  },
  {
    id: 'joker-p4-past-history',
    order: 4,
    titleAr: '٤. السوابق المرضية والجراحية (Past History: Past Medical & Past Surgical)',
    titleEn: '4. Past History (Past Medical, Past Surgical & Branch Extensions)',
    shortLabelAr: '٤. السوابق',
    shortLabelEn: '4. Past History',
    branchTagAr: 'الخطوة ٤ · السوابق',
    branchTagEn: 'Step 4 · Past History',
    paragraphEn:
      '• Past Medical History (PMH): The patient is [known to have HTN / DM / IHD / Asthma / CKD / or free of chronic illnesses (MJTHREADS)], with [no / prior] similar attacks or hospitalizations.\n• Past Surgical History (PSH): The patient had [operation name & year / no prior surgeries], with [uneventful / complicated] anesthesia and [no / history of] blood transfusions.',
    paragraphAr:
      '• السوابق المرضية (Past Medical History): المريض [معروف بإصابته بـ الضغط / السكري / الربو / أمراض القلب / أو خالٍ من الأمراض المزمنة MJTHREADS]، مع [عدم وجود / وجود] نوبات مشابهة أو دخولات سابقة.\n• السوابق الجراحية (Past Surgical History): أجرى المريض [اسم العملية وسنتها / لم يجرِ أي عمليات جراحية]، دون [أو مع] مضاعفات بالتخدير أو نقل دم.',
    byBranch: {
      medicine: {
        en: '• Past Medical History (PMH): Known [or negative] for MI, Jaundice, TB, Hypertension, Rheumatic fever, Epilepsy, Asthma/COPD, Diabetes, and Stroke (MJTHREADS), with [no / previous] similar admissions.\n• Past Surgical History (PSH): Prior surgeries [specify operation & year / nil], with [uneventful] anesthesia and [no / yes] prior blood transfusions.',
        ar: '• السوابق المرضية (PMH): التحري عن (MJTHREADS): [يذكر / ينفي] الضغط، السكري، أمراض القلب، الربو، السل، اليرقان، الصرع، الحمى الرثوية أو الجلطات الدماغية، مع [عدم وجود / وجود] دخولات مشابهة.\n• السوابق الجراحية (PSH): [أجرى عملية ... سنة ... / لا توجد عمليات] دون مشاكل تخدير أو نقل دم.',
      },
      surgery: {
        en: '• Past Medical History (PMH): Fitness screening for [Diabetes, Hypertension, IHD, Asthma/COPD, Bleeding tendency, or Jaundice — specify status].\n• Past Surgical History (PSH): Previous abdominal/orthopedic operations [specify scar/year/adhesions or nil], anesthesia reactions [uneventful / complications], and [no / history of] blood transfusions.',
        ar: '• السوابق المرضية (PMH): تقييم لياقة المريض للجراحة: [سكري، ضغط، قلب، ربو، أو اضطراب تخثر].\n• السوابق الجراحية (PSH): عمليات سابقة في البطن أو العظام [تحديدها لاحتمال الالتصاقات / لا يوجد]، ومشاكل التخدير السابقة وسوابق نقل الدم.',
      },
      obgyn: {
        en: '• Past Obstetric & Menstrual History: Gravida [__] Para [__]+[__]; prior pregnancies listed chronologically [Year, Gestation, NVD vs CS & indication, Birth weight, Living, PPH/PET]. Menarche at [__] yrs, cycle [regular __/__ days], LMP [Date].\n• Past Medical & Surgical History: Chronic HTN/DM/Thyroid/VTE/Rubella immunity; prior gynecological surgeries [CS/D&C/myomectomy], Pap smear & contraception history.',
        ar: '• السوابق التوليدية والطمثية: G[__]P[__]+[__]، سرد الولادات السابقة زمنياً (السنة، طبيعية أم قيصرية وسببها، الوزن، المضاعفات)، البلوغ بعمر [__]، انتظام الدورة، وآخر دورة LMP [التاريخ].\n• السوابق المرضية والجراحية: ضغط/سكري/غدة/تخثرات، عمليات نسائية أو قيصريات سابقة، مسحة عنق الرحم ومنع الحمل.',
      },
      pediatrics: {
        en: '• Past Medical & Surgical History: Previous similar illnesses, NICU/hospital admissions, febrile seizures, surgeries, or blood transfusions [specify or nil].\n• Perinatal, Feeding, Immunization (EPI) & Development: Maternal pregnancy [uncomplicated / GDM / PET]; born at [Term / Preterm] via [NVD / CS], weight [__ kg], cried immediately [with/without NICU or jaundice]; fed [exclusive breast / formula / weaning]; EPI vaccines [up-to-date]; milestones [head/sit/walk/speech age-appropriate].',
        ar: '• السوابق المرضية والجراحية للطفل: دخولات مستشفى أو حاضنة أو عمليات أو نقل دم سابق.\n• الحمل والولادة، التغذية، اللقاحات والتطور: حمل الأم [سليم/مضاعفات]، الولادة [بالتمام/خداج] [طبيعية/قيصرية]، الوزن [__ كغم]، البكاء الفوري [مع/دون حاضنة أو بوصفار]، الرضاعة والأكل التكميلي، جدول لقاحات EPI [مكتمل]، ومعالم التطور الحركي والنطقي [طبيعية للعمر].',
      },
    },
    tipAr: 'اذكر السوابق المرضية (Past Medical) أولاً، ثم السوابق الجراحية والتخدير ونقل الدم (Past Surgical)، ثم محور النسائية أو الأطفال للفرع المختص.',
    tipEn: 'Always state Past Medical History first, then Past Surgical History (operations, anesthesia, blood transfusion), then OB/Peds history.',
  },
  {
    id: 'joker-p5-drug-allergy',
    order: 5,
    titleAr: '٥. الأدوية والحساسية الدوائية (Drug & Allergy History)',
    titleEn: '5. Drug History & Drug Allergies',
    shortLabelAr: '٥. الأدوية',
    shortLabelEn: '5. Drugs & Allergy',
    branchTagAr: 'الخطوة ٥ · الأدوية',
    branchTagEn: 'Step 5 · Drugs & Allergies',
    paragraphEn:
      'Regarding Drug History, the patient is currently taking [Medication name, Dose, Frequency, Duration] with [regular / poor] adherence, and denies [or reports] OTC NSAIDs, steroids, anticoagulants, or herbal remedies. The patient has [no known drug allergies (NKDA) / an allergy to __ manifesting as rash or anaphylaxis].',
    paragraphAr:
      'في تاريخ الأدوية (Drug History): يتناول المريض حالياً [اسم العلاج، الجرعة، التكرار، المدة] بالتزام [منتظم/متقطع]، وينفي [أو يذكر] تناول المسكنات العشوائية أو المميعات أو الكورتيزون أو الأعشاب. وبخصوص الحساسية: [لا توجد حساسية دوائية معروفة NKDA / لديه حساسية تجاه دواء ... تظهر كطفح أو ضيق نفس].',
    byBranch: {
      surgery: {
        en: 'Regarding Drug History, pre-operative screening confirms the patient takes [Medication/Anticoagulants/Aspirin/Clopidogrel/Insulin/Steroids — or none], with last dose taken at [Time]. Patient has [no known drug allergies (NKDA) / allergy to __ manifesting as __].',
        ar: 'في تاريخ الأدوية الجراحي: المريض [يتناول مميعات/أسبرين/وارفارين/أنسولين/كورتيزون أو لا يتناول أدوية]، وآخر جرعة كانت بتاريخ/ساعة [__]، مع [عدم وجود حساسية دوائية NKDA / حساسية من ...].',
      },
      obgyn: {
        en: 'Regarding Drug History, she takes [Folic acid, Iron, Calcium, Aspirin, Methyldopa/Labetalol, or Insulin], denies teratogenic drugs (ACEi/Warfarin/Valproate), received Anti-D if Rh-negative, and has [no known drug allergies (NKDA) / allergy to __].',
        ar: 'الأدوية: تتناول [الفوليك أسيد، الحديد، الأسبرين أو خافض ضغط آمن بالحمل مثل ميثيل دوبا/لابيتالول]، وتنفي أي أدوية ماسخة، مع سؤال إبرة Anti-D إن كان الـ Rh سالباً، والحساسية: [لا توجد NKDA / من ...].',
      },
      pediatrics: {
        en: 'Regarding Drug History, the child received [paracetamol / antibiotics / nebulizer — exact dose per kg/weight] prior to arrival, is on [Vitamin D / chronic meds or none], and has [no known drug or food allergies (NKDA) / allergy to __].',
        ar: 'الأدوية: أُعطي الطفل [خافض حرارة / مضاد حيوي / بخار — مع التحقق من الجرعة حسب الوزن] قبل الوصول، ويتناول [فيتامين D / علاج مزمن أو لا شيء]، ولا توجد [أو توجد] حساسية دوائية أو غذائية.',
      },
    },
    tipAr: 'اذكر الاسم مع الجرعة والالتزام (والمميعات قبل الجراحة، والأدوية الآمنة بالحمل، وجرعة الوزن بالأطفال) ثم الحساسية ورد فعلها.',
    tipEn: 'Document drug name, dose, adherence, anticoagulants/teratogens/weight-dosing, and exact allergy reaction type.',
  },
  {
    id: 'joker-p6-family-history',
    order: 6,
    titleAr: '٦. التاريخ العائلي (Family History)',
    titleEn: '6. Family History & Consanguinity',
    shortLabelAr: '٦. العائلة',
    shortLabelEn: '6. Family History',
    branchTagAr: 'الخطوة ٦ · العائلة',
    branchTagEn: 'Step 6 · Family History',
    paragraphEn:
      'Family history is negative [or positive] for similar presenting conditions, premature coronary artery disease, hypertension, diabetes mellitus, malignancy, or inherited blood disorders [Pediatrics: parents are non-consanguineous / first-degree cousins; siblings are alive and healthy].',
    paragraphAr:
      'التاريخ العائلي (Family History): [خالٍ من / يوجد] حالات مشابهة في العائلة أو المخالطين، ولا توجد سوابق عائلية [أو توجد] للضغط أو السكري أو أمراض القلب المبكرة أو الأورام أو أمراض الدم الوراثية [وفي الأطفال: لا توجد / توجد صلة قرابة بين الوالدين، والإخوة بصحة جيدة].',
    byBranch: {
      pediatrics: {
        en: 'Family history reveals the parents are [non-consanguineous / first-degree cousins]; siblings are [number, ages, alive and healthy / similar illness]. There is no [or positive] family history of thalassemia, G6PD deficiency, sickle cell disease, asthma, epilepsy, or sick contacts at home/nursery.',
        ar: 'التاريخ العائلي للأطفال: الوالدان [ليسا أقارب / أبناء عمومة من الدرجة الأولى]، والإخوة [عددهم وأعمارهم وبصحة جيدة]، مع نفي [أو إثبات] الثلاسيميا وG6PD والربو والصرع أو وجود مريض مخالط بالبيت/الروضة.',
      },
    },
    tipAr: 'اسأل دائماً عن حالات مشابهة بالبيت أو العائلة (معدية أو وراثية) وعن صلة القرابة في طب الأطفال.',
    tipEn: 'Always screen for similar household/genetic illnesses and parental consanguinity in Pediatrics.',
  },
  {
    id: 'joker-p7-social-ice',
    order: 7,
    titleAr: '٧. التاريخ الاجتماعي وتصور المريض (Social History & ICE)',
    titleEn: '7. Social History & Patient ICE (Ideas, Concerns, Expectations)',
    shortLabelAr: '٧. الاجتماعي',
    shortLabelEn: '7. Social & ICE',
    branchTagAr: 'الخطوة ٧ · الاجتماعي',
    branchTagEn: 'Step 7 · Social & ICE',
    paragraphEn:
      'Socially, the patient is a [non-smoker / smoker of __ pack-years], denies alcohol or substance use, lives in a [house/apartment] with [good family support & sanitation], and has [independent mobility / occupational exposure]. Exploring ICE showed the patient’s main concern is [Diagnosis reassurance / Pain relief / Child or fetal safety].',
    paragraphAr:
      'التاريخ الاجتماعي (Social History): المريض [غير مدخن / مدخن بمعدل __ باكيت-سنة]، ينفي الكحول، يسكن في بيت ملائم صحياً مع دعم عائلي جيد، ومستوى نشاطه اليومي [مستقل/محدود]. وبعد استيضاح تصور المريض (ICE)، فإن أكثر ما يقلقه هو [الاطمئنان على التشخيص / تخفيف الألم / سلامة الطفل أو الجنين].',
    byBranch: {
      pediatrics: {
        en: 'Socially, the child lives with both parents in a [house/apartment] with clean drinking water and good sanitation; there is [no / passive] household tobacco smoke exposure. Exploring parental ICE revealed their primary concern is [clearing fever/infection and ensuring normal recovery].',
        ar: 'التاريخ الاجتماعي للطفل: يعيش الطفل مع والديه في مسكن ملائم صحياً ومياه شرب نظيفة مع [عدم وجود / وجود] تدخين سلبي بالمنزل. ومخاوف الأهل الأساسية (ICE) هي [زوال الحرارة والاطمئنان على شفاء الطفل].',
      },
    },
    tipAr: 'احسب الـ Pack-Years بدقة (عدد الباكيتات باليوم × عدد السنوات)، واذكر وضع السكن والعمل وتوقعات المريض.',
    tipEn: 'Calculate smoking pack-years (packs/day × years), housing/support, and patient Ideas/Concerns/Expectations.',
  },
  {
    id: 'joker-p8-ros-summary',
    order: 8,
    titleAr: '٨. مراجعة الأجهزة والخلاصة الختامية (Systemic Review & Summary)',
    titleEn: '8. Systemic Review (ROS) & Final Examiner Summary',
    shortLabelAr: '٨. الأجهزة والخلاصة',
    shortLabelEn: '8. ROS & Summary',
    branchTagAr: 'الخطوة ٨ · الختام',
    branchTagEn: 'Step 8 · ROS & Summary',
    paragraphEn:
      '• Systemic Review (ROS): General review showed [no unexplained weight loss, night sweats, or persistent fever]. Cardiovascular/Respiratory review revealed [no palpitations, cough, or hemoptysis]; GI/GU review showed [no jaundice, dysphagia, hematuria, or dysuria]; Neurological review showed [no syncope, focal deficit, or visual loss].\n• Case Summary: In summary, [Name] is a [Age]-year-old [Sex] [with key background], presenting with [Duration] of [Chief Complaint] showing [2–3 defining features]. This is most consistent with [Most Likely Provisional Diagnosis], with differentials [DDx 1] and [DDx 2]. Next, I will perform a focused clinical examination and targeted investigations.',
    paragraphAr:
      '• مراجعة بقية الأجهزة (Systemic Review): لا توجد أعراض عامة [نقص وزن/تعرق ليلي]، وبمراجعة القلب والتنفس [لا خفقان/سعال مدمى]، والهضمية والبولية [لا يرقان/دم بالبول/حرقة]، والعصبية [لا إغماء/ضعف طرف].\n• الخلاصة النهائية للإلقاء (Summary): باختصار، المريض/ة [الاسم] بعمر [العمر] سنة [مع أبرز خلفية]، راجع بـ [الشكوى] منذ [المدة] متصفاً بـ [٢–٣ ميزات رئيسية]، مما يرجح [التشخيص المبدئي الأول]، مع التفريق مع [١] و[٢]، والخطوة التالية هي الفحص السريري والاستقصاءات التأكيدية.',
    tipAr: 'تأتي مراجعة الأجهزة (ROS) في ختام أخذ الهستري لعدم إغفال أي عرض خفي في جهاز آخر، تليها الخلاصة الحاسمة أمام الممتحن.',
    tipEn: 'Systemic Review closes the history to catch missed symptoms, followed immediately by your crisp examiner summary.',
  },
];

export const FOCUSED_HISTORY_JOKER_PARAGRAPHS: JokerParagraphBlock[] = [
  {
    id: 'focused-p1',
    order: 1,
    titleAr: 'فوكس هستري (١): البيانات الشخصية + الشكوى الرئيسية + تفاصيل الحاضر السريعة',
    titleEn: 'Focused History (1): Biodata, Chief Complaint & Targeted HPI + Red Flags',
    shortLabelAr: 'فوكس ١',
    shortLabelEn: 'Focus 1',
    branchTagAr: 'فوكس هستري — ١',
    branchTagEn: 'Focused Step 1',
    paragraphEn:
      '[Name], a [Age]-year-old [Sex] [Occupation], presented with [Chief Complaint] of [Duration]. Focused Present History confirmed [onset, site, severity, progression] and [2–3 key discriminating positives], while specifically ruling out life-threatening red flags: [Medicine: tearing pain/syncope/neuro deficit; Surgery: peritonitis rigidity/strangulation/closed-loop obstruction; OB/GYN: severe APH/PET headache & visual blur/absent fetal movement; Pediatrics: lethargy/cold limbs/bilious vomiting/meningeal signs].',
    paragraphAr:
      '[الاسم] بعمر [العمر] سنة، راجع بشكوى رئيسية هي [الشكوى المركزة] منذ [المدة]. التاريخ الحاضر المركّز أثبت [البداية والمكان والشدة وأهم ٢-٣ ميزات مميزة] مع نفي علامات الخطر العاجلة حسب الفرع: (الباطنية: ألم تسلخي/إغماء/عجز عصبي؛ الجراحة: تخشب بطن/اختناق فتق/انسداد مغلق؛ النسائية: نزف حاد/صداع تسمم حمل/توقف حركة الجنين؛ الأطفال: خمول/تقيؤ صفراوي/علامات سحائية).',
    byBranch: {
      medicine: {
        en: '[Name], a [Age]-year-old [Sex], presented with [Chief Complaint] of [Duration]. Targeted HPI confirmed [onset, site, radiation, severity, progression] and ruled out acute medical red flags (tearing aortic pain, syncope, focal neuro deficit, massive hemoptysis/GI bleed).',
        ar: '[الاسم] بعمر [العمر] سنة، راجع بشكوى [الشكوى] منذ [المدة]. الحاضر المركّز أثبت [البداية والمكان والانتشار والشدة] ونفى علامات الخطر الباطنية (ألم تسلخي، إغماء، عجز عصبي حاد أو نزف شديد).',
      },
      surgery: {
        en: '[Name], a [Age]-year-old [Sex], presented with [Chief Complaint] of [Duration]. Targeted HPI verified [pain migration / lump reducibility / trauma mechanism] and ruled out surgical emergencies (board-like rigidity/peritonitis, strangulation, compartment syndrome, shock).',
        ar: '[الاسم] بعمر [العمر] سنة، راجع بشكوى [الشكوى] منذ [المدة]. الحاضر المركّز حدد [انتقال الألم / رد الكتلة / آلية الحادث] ونفى الطوارئ الجراحية الحادة (تخشب البطن، الاختناق، متلازمة المقصورة، أو الصدمة).',
      },
      obgyn: {
        en: 'Mrs. [Name], [Age] yrs, G[__]P[__]+[__] at [__] wks, presented with [Chief Complaint] of [Duration]. Targeted HPI defined [pain vs painless bleeding / contractions / liquor gush] and checked fetal movements plus PET red flags (headache, visual aura, epigastric pain).',
        ar: 'السيدة [الاسم] بعمر [العمر] سنة، G[__]P[__]+[__] بالأسبوع [__]، راجعت بـ [الشكوى] منذ [المدة]. الحاضر المركّز فصّل [النزف المؤلم أو غير المؤلم / التقلصات / الماء] وتحقق من حركة الجنين وعلامات شدة تسمم الحمل.',
      },
      pediatrics: {
        en: '[Name], a [Age]-old child (history from mother), presented with [Chief Complaint] of [Duration]. Targeted HPI evaluated hydration (feeding & wet diapers/day), activity level (playful vs lethargic), and ruled out bilious vomiting, respiratory grunting, or meningeal signs.',
        ar: 'الطفل/ة [الاسم] بعمر [العمر] (المخبر الأم)، راجع بـ [الشكوى] منذ [المدة]. الحاضر المركّز قيّم الإماهة (الرضاعة والحفاضات)، النشاط/الخمول، ونفى القيء الصفراوي والأنين التنفسي والعلامات السحائية.',
      },
    },
    tipAr: 'في الفوكس هستري ابدأ بالاسم والعمر والشكوى والمدة ثم انتقل فوراً لتحليل العرض ونفي الطوارئ.',
    tipEn: 'Open immediately with Age/Sex, Chief Complaint + Duration, then targeted HPI and red-flag exclusions.',
  },
  {
    id: 'focused-p2',
    order: 2,
    titleAr: 'فوكس هستري (٢): السوابق المرضية والجراحية + الأدوية والحساسية والسؤال الحاسم',
    titleEn: 'Focused History (2): Essential Past Medical/Surgical, Drugs/Allergies & Branch Pivot',
    shortLabelAr: 'فوكس ٢',
    shortLabelEn: 'Focus 2',
    branchTagAr: 'فوكس هستري — ٢',
    branchTagEn: 'Focused Step 2',
    paragraphEn:
      'Past Medical History is notable for [PMH or nil], Past Surgical History for [PSH or nil], regular Drugs include [Drugs or none], with [Allergies or NKDA]. Critical branch pivot: [Medicine: cardiac/VTE risk & smoking; Surgery: NPO last-meal time; OB/GYN: LMP, pregnancy test & Rh status; Pediatrics: weight, perinatal NICU & EPI vaccines].',
    paragraphAr:
      'السوابق المرضية: [أبرز مرض مزمن/لا يوجد]، السوابق الجراحية: [العمليات السابقة/لا يوجد]، الأدوية المؤثرة: [العلاجات/لا يوجد]، والحساسية: [لا توجد NKDA / من ...]. السؤال الحاسم للفرع: (الباطنية: عوامل الخطر والتدخين؛ الجراحة: ساعة آخر طعام للصيام NPO؛ النسائية: آخر دورة وفحص الحمل والـ Rh؛ الأطفال: الوزن، الخدج، واللقاحات).',
    byBranch: {
      medicine: {
        en: 'Past Medical History is notable for [PMH or nil], Past Surgical History for [PSH or nil], Drugs [anticoagulants/insulin/none], Allergies [Allergies or NKDA], plus key CV/VTE risk & smoking pack-years.',
        ar: 'السوابق المرضية: [أبرز مرض مزمن/لا يوجد]، الجراحية: [عمليات/لا يوجد]، الأدوية: [المميعات/الأنسولين]، الحساسية: [لا توجد NKDA]، مع تقييم عوامل الخطورة القلبية والتدخين.',
      },
      surgery: {
        en: 'Past Medical History [fitness/DM/HTN], Past Surgical History [prior abdominal scars/anesthesia issues or nil], Drugs [anticoagulants/steroids], Allergies [Allergies or NKDA], and strict NPO last-meal/drink time: [__ hours ago].',
        ar: 'السوابق المرضية والجراحية: [الأمراض المؤثرة للعملية والعمليات البطنية السابقة]، الأدوية: [المسيلات والكورتيزون]، الحساسية: [لا توجد NKDA]، وزمن آخر طعام وشراب للصيام NPO: [قبل __ ساعة].',
      },
      obgyn: {
        en: 'Past Obstetric/Surgical History [prior CS/PPH/PET or nil], Past Medical History [PMH], Drugs [folate/iron/antihypertensives], Allergies [Allergies or NKDA], plus LMP, early dating scan, urine pregnancy test & Blood group/Rh.',
        ar: 'السوابق التوليدية والجراحية: [القيصريات أو النزف السابق]، المرضية: [PMH]، الأدوية: [العلاجات]، الحساسية: [لا توجد NKDA]، مع تأكيد آخر دورة وفحص الحمل وفصيلة Rh.',
      },
      pediatrics: {
        en: 'Past Medical/Surgical History [prior NICU/admissions or nil], Drugs [weight-dosed meds or none], Allergies [Allergies or NKDA], Perinatal birth weight, EPI vaccination status, and parental consanguinity.',
        ar: 'السوابق المرضية والجراحية والحاضنة: [أبرز سوابق]، الأدوية بجرعة الوزن: [العلاج]، الحساسية: [لا توجد]، الوزن بالولادة، اكتمال لقاحات EPI، وصلة قرابة الوالدين.',
      },
    },
    tipAr: 'التزم بنفس الترتيب (السوابق المرضية والجراحية ثم الأدوية والحساسية ثم محور الفرع) باختصار شديد.',
    tipEn: 'Keep the exact sequence (PMH/PSH -> Drugs/Allergy -> branch-critical check) without unnecessary detail.',
  },
  {
    id: 'focused-p3',
    order: 3,
    titleAr: 'فوكس هستري (٣): نفي الأجهزة الموّجه والقرار التشخيصي (Summary & Plan)',
    titleEn: 'Focused History (3): Brief ROS Negative Check & Immediate Verdict',
    shortLabelAr: 'فوكس ٣',
    shortLabelEn: 'Focus 3',
    branchTagAr: 'فوكس هستري — ٣',
    branchTagEn: 'Focused Step 3',
    paragraphEn:
      'Focused systemic check confirms [negative constitutional/fever/other-system red flags]. Thus, the leading working diagnosis is [Diagnosis] with urgent differentials [DDx 1] and [DDx 2]; immediate plan is focused [vitals & system exam] plus stat [ECG / Erect CXR / Beta-hCG & CTG / glucose & electrolytes] and stabilization.',
    paragraphAr:
      'النفي السريع للأجهزة أثبت [عدم وجود حرارة/نزف/أعراض جهازية خطرة]. عليه فإن التشخيص الأرجح هو [التشخيص المرجح] مع نفي [١] و[٢]، والخطة الفورية هي العلامات الحيوية والفحص المركّز مع [تخطيط قلب / أشعة / فحص حمل وCTG / سكر وإماهة] وتثبيت المريض.',
    tipAr: 'اختم في ١٥ ثانية: نفي مختصر + التشخيص المرجح + أهم فحص عاجل.',
    tipEn: 'Finish in 15 seconds: quick ROS negative + leading diagnosis + most urgent investigation.',
  },
];

export function renderBranchJokerParagraph(
  block: JokerParagraphBlock,
  branch: JokerBranchMode,
  lang: 'ar' | 'en',
  fill?: PatientCaseFill
): string {
  const baseText =
    branch !== 'all' && block.byBranch?.[branch]
      ? lang === 'en'
        ? block.byBranch[branch]!.en
        : block.byBranch[branch]!.ar
      : lang === 'en'
      ? block.paragraphEn
      : block.paragraphAr;

  if (!fill) return baseText;

  let out = baseText;
  const replaceBrackets = (patterns: string[], value: string) => {
    const clean = value.trim();
    if (!clean) return;
    for (const pat of patterns) {
      out = out.split(pat).join(clean);
    }
  };

  replaceBrackets(['[Name]', '[الاسم]'], fill.name);
  replaceBrackets(['[Age]', '[Age: days/months/years]', '[العمر]', '[العمر باليوم/الشهر/السنة]'], fill.age);
  replaceBrackets(['[Sex]', '[Male/Female]', '[ذكر/أنثى]'], fill.sex);
  replaceBrackets(['[Occupation]', '[Housewife / Occupation]', '[المهنة]', '[ربة بيت / المهنة]'], fill.occupation);
  replaceBrackets(['[Residence]', '[عنوان السكن]'], fill.residence);
  replaceBrackets(
    [
      '[Main Symptom]',
      '[Main Symptom in patient’s own words]',
      '[Chief Complaint]',
      '[Main Symptom — e.g., central chest pain / progressive shortness of breath / yellowish discoloration / hematemesis]',
      '[Main Symptom — e.g., right iliac fossa abdominal pain / groin swelling / trauma to right leg]',
      '[Main Symptom — e.g., painless vaginal bleeding / labor pains / severe headache & high BP / heavy menstrual bleeding]',
      '[Main Symptom — e.g., high-grade fever / frequent watery diarrhea / noisy breathing / generalized convulsion]',
      '[العرض الأساسي]',
      '[العرض الأساسي بكلمات المريض دون تسمية تشخيص]',
      '[العرض الباطني الأساسي — مثل: ألم صدر / ضيق نفس / اصفرار / تقيؤ دموي]',
      '[العرض الجراحي — مثل: ألم أسفل يمين البطن / انتفاخ إربي / ضربة أو كسر]',
      '[العرض النسائي أو التوليدي — مثل: نزف مهبلي / آلام مخاض / صداع وارتفاع ضغط / نزف دورة غزير]',
      '[العرض الأساسي — مثل: ارتفاع حرارة / إسهال مائي / ضيق نفس وصفير / نوبة اختلاج]',
      '[الشكوى]',
      '[الشكوى المركزة]',
    ],
    fill.complaint
  );
  replaceBrackets(
    ['[Exact Duration]', '[Exact Duration: hours / days / weeks]', '[Duration]', '[المدة]', '[المدة الدقيقة]', '[المدة الدقيقة: ساعات / أيام / أسابيع]'],
    fill.duration
  );
  replaceBrackets(
    [
      '[known to have HTN / DM / IHD / Asthma / CKD / or free of chronic illnesses (MJTHREADS)]',
      '[PMH or nil]',
      '[PMH]',
      '[معروف بإصابته بـ الضغط / السكري / الربو / أمراض القلب / أو خالٍ من الأمراض المزمنة MJTHREADS]',
      '[أبرز مرض مزمن/لا يوجد]',
    ],
    fill.pmh
  );
  replaceBrackets(
    [
      '[operation name & year / no prior surgeries]',
      '[PSH or nil]',
      '[اسم العملية وسنتها / لم يجرِ أي عمليات جراحية]',
      '[العمليات السابقة/لا يوجد]',
    ],
    fill.psh
  );
  replaceBrackets(
    [
      '[Medication name, Dose, Frequency, Duration]',
      '[Drugs or none]',
      '[اسم العلاج، الجرعة، التكرار، المدة]',
      '[العلاجات/لا يوجد]',
      '[العلاجات]',
      '[العلاج]',
    ],
    fill.drugs
  );
  replaceBrackets(
    [
      '[no known drug allergies (NKDA) / an allergy to __ manifesting as rash or anaphylaxis]',
      '[no known drug allergies (NKDA) / allergy to __ manifesting as __]',
      '[no known drug allergies (NKDA) / allergy to __]',
      '[no known drug or food allergies (NKDA) / allergy to __]',
      '[Allergies or NKDA]',
      '[لا توجد حساسية دوائية معروفة NKDA / لديه حساسية تجاه دواء ... تظهر كطفح أو ضيق نفس]',
      '[لا توجد حساسية دوائية NKDA / حساسية من ...]',
      '[لا توجد NKDA / من ...]',
      '[لا توجد NKDA]',
      '[لا توجد]',
    ],
    fill.allergy
  );
  replaceBrackets(
    ['[Most Likely Provisional Diagnosis]', '[Diagnosis]', '[التشخيص المبدئي الأول]', '[التشخيص المرجح]'],
    fill.diagnosis
  );

  return out;
}

export type CorrectionCategory = 'word' | 'disease' | 'drug' | 'symptom';

export interface AutoCorrectionChange {
  original: string;
  corrected: string;
  category: CorrectionCategory;
}

export interface OfflineLexiconEntry {
  canonical: string;
  category: CorrectionCategory;
  typos: string[];
}

export const OFFLINE_MEDICAL_LEXICON: OfflineLexiconEntry[] = [
  // ================= DISEASES (أسماء الأمراض) =================
  {canonical: 'Appendicitis', category: 'disease', typos: ['apendicitis', 'appendecitis', 'apendecitis', 'appendictis']},
  {canonical: 'الزائدة الدودية', category: 'disease', typos: ['الزايدة الدودية', 'الزايده الدوديه', 'الزايدة', 'الزايده']},
  {canonical: 'Cholecystitis', category: 'disease', typos: ['cholecystits', 'cholecistitis', 'cholesystitis', 'cholecystis']},
  {canonical: 'التهاب المرارة', category: 'disease', typos: ['التهاب المراره', 'المراره', 'التهاب مرارة']},
  {canonical: 'Hypertension', category: 'disease', typos: ['hypertention', 'hipertension', 'hypertenson', 'hypertensoin']},
  {canonical: 'ارتفاع ضغط الدم', category: 'disease', typos: ['ارتفاع ظغط الدم', 'ظغط الدم', 'ضغظ الدم']},
  {canonical: 'Diabetes Mellitus', category: 'disease', typos: ['diabetis', 'diabtes', 'diabetus', 'diabities', 'diabetes melitus']},
  {canonical: 'السكري', category: 'disease', typos: ['السكؤي', 'السكزي', 'مرض السكرى']},
  {canonical: 'Pneumonia', category: 'disease', typos: ['pneumona', 'pnumonia', 'pnemonia', 'pneumonnia', 'newmonia']},
  {canonical: 'ذات الرئة', category: 'disease', typos: ['ذات الرئه', 'ذات ألرئة']},
  {canonical: 'Bronchial Asthma', category: 'disease', typos: ['asthama', 'astma', 'azthma', 'broncheal asthma']},
  {canonical: 'Preeclampsia', category: 'disease', typos: ['preeclamsia', 'preclampsia', 'preeclempsia', 'pre-eclamsia']},
  {canonical: 'تسمم الحمل', category: 'disease', typos: ['تسمم ألجمل', 'تسمم حمل']},
  {canonical: 'Eclampsia', category: 'disease', typos: ['eclamsia', 'eclempsia']},
  {canonical: 'Placenta Previa', category: 'disease', typos: ['placenta praevia', 'placentaprevia', 'placenta priva']},
  {canonical: 'Placental Abruption', category: 'disease', typos: ['placental abrubtion', 'abruption placentae', 'abrupto']},
  {canonical: 'Meningitis', category: 'disease', typos: ['meningits', 'menengitis', 'meningetis', 'meninjitis']},
  {canonical: 'التهاب السحايا', category: 'disease', typos: ['التهاب السحايه', 'السحايه']},
  {canonical: 'Myocardial Infarction', category: 'disease', typos: ['myocardial infraction', 'myocadial infarction', 'infarction']},
  {canonical: 'Heart Failure', category: 'disease', typos: ['heart faliure', 'heart failuer', 'hart failure']},
  {canonical: 'Atrial Fibrillation', category: 'disease', typos: ['atrial fibrilation', 'arterial fibrillation', 'atrial fibralation']},
  {canonical: 'Pulmonary Embolism', category: 'disease', typos: ['pulmonary embolsim', 'pulmonery embolism', 'embolizm']},
  {canonical: 'Tuberculosis', category: 'disease', typos: ['tuberclosis', 'tubercullosis', 'teberculosis']},
  {canonical: 'Thalassemia', category: 'disease', typos: ['thalasemia', 'thalessemia', 'thalassimia']},
  {canonical: 'Intussusception', category: 'disease', typos: ['intususeption', 'intussuseption', 'intususception']},
  {canonical: 'Pyloric Stenosis', category: 'disease', typos: ['pyloric stenosiss', 'piloric stenosis']},
  {canonical: 'Gastroenteritis', category: 'disease', typos: ['gastroentritis', 'gastroentiritis', 'gastroenterits']},
  {canonical: 'Pyelonephritis', category: 'disease', typos: ['pylonephritis', 'pyelonefritis', 'pielonephritis']},
  {canonical: 'Nephrotic Syndrome', category: 'disease', typos: ['nephrotc syndrome', 'nefrotic syndrome']},
  {canonical: 'Nephritic Syndrome', category: 'disease', typos: ['nephritc syndrome', 'nefritic syndrome']},
  {canonical: 'Endocarditis', category: 'disease', typos: ['endocardits', 'indocarditis']},
  {canonical: 'Pancreatitis', category: 'disease', typos: ['pancreatits', 'pancriatitis', 'pankreatitis']},
  {canonical: 'Cirrhosis', category: 'disease', typos: ['cirosis', 'cirrosis', 'cirhosis', 'chirrhosis']},
  {canonical: 'Ectopic Pregnancy', category: 'disease', typos: ['ectopik pregnancy', 'ectopic pregnency', 'ectopic pregancy']},
  {canonical: 'Bronchiolitis', category: 'disease', typos: ['bronchiolits', 'broncheolitis', 'broncholitis']},
  {canonical: 'Rheumatoid Arthritis', category: 'disease', typos: ['rhematoid arthritis', 'rheumatoid arthiritis', 'rhumatoid']},
  {canonical: 'Osteomyelitis', category: 'disease', typos: ['osteomyelits', 'osteomielitis']},
  {canonical: 'Ischemic Stroke', category: 'disease', typos: ['ischemic strok', 'ischaemic strok', 'ischemic stork']},
  {canonical: 'Kawasaki Disease', category: 'disease', typos: ['kawazaky disease', 'kawasaky', 'kawasakki']},

  // ================= DRUGS / TREATMENTS (أسماء العلاج) =================
  {canonical: 'Paracetamol', category: 'drug', typos: ['paracetmol', 'paracetamole', 'peracetamol', 'paracetemol', 'paracitamol']},
  {canonical: 'باراسيتامول', category: 'drug', typos: ['برستول', 'براستول', 'برستامول', 'باراستامول']},
  {canonical: 'Ceftriaxone', category: 'drug', typos: ['ceftriaxon', 'ceftrixone', 'ceftriaxonne', 'ceftraixone']},
  {canonical: 'سفترياكسون', category: 'drug', typos: ['سفتريكسون', 'سيفتراكسون']},
  {canonical: 'Metformin', category: 'drug', typos: ['metformine', 'metfromin', 'mitformin']},
  {canonical: 'Amoxicillin', category: 'drug', typos: ['amoxicilin', 'amoxycillin', 'amoxicilln']},
  {canonical: 'Omeprazole', category: 'drug', typos: ['omeprazol', 'omeprazloe', 'omiprazole']},
  {canonical: 'Furosemide', category: 'drug', typos: ['furosemid', 'frusemide', 'furosimide']},
  {canonical: 'Salbutamol', category: 'drug', typos: ['salbutamole', 'salbutmol', 'salbutmal']},
  {canonical: 'Magnesium Sulfate', category: 'drug', typos: ['magnesium sulphate', 'magnesum sulfate', 'mgso4']},
  {canonical: 'Oxytocin', category: 'drug', typos: ['oxytocine', 'oxitocin', 'oxytosin']},
  {canonical: 'Hydrocortisone', category: 'drug', typos: ['hydrocortison', 'hydrocortizone', 'hidrocortisone']},
  {canonical: 'Dexamethasone', category: 'drug', typos: ['dexamethason', 'dexamethazone', 'dexmethasone']},
  {canonical: 'Insulin', category: 'drug', typos: ['insuline', 'insullin', 'insolin']},
  {canonical: 'أنسولين', category: 'drug', typos: ['انسولين', 'انسلين']},
  {canonical: 'Atorvastatin', category: 'drug', typos: ['atorvastatine', 'atorvastin', 'atorvastaten']},
  {canonical: 'Amlodipine', category: 'drug', typos: ['amlodipin', 'amlodepine', 'amlodopine']},
  {canonical: 'Vancomycin', category: 'drug', typos: ['vancomycine', 'vancomicin', 'vancomysin']},
  {canonical: 'Metronidazole', category: 'drug', typos: ['metronidazol', 'metronidazloe', 'metronidazolle']},
  {canonical: 'Azithromycin', category: 'drug', typos: ['azithromycine', 'azithromicin', 'azytromycin']},
  {canonical: 'Enoxaparin', category: 'drug', typos: ['enoxaparine', 'enoxaprin', 'inaxaparin']},
  {canonical: 'Labetalol', category: 'drug', typos: ['labitalol', 'labetolol', 'labetaolol']},
  {canonical: 'Nifedipine', category: 'drug', typos: ['nifedipin', 'nefedipine', 'nifidipine']},
  {canonical: 'Tranexamic Acid', category: 'drug', typos: ['tranexamic acd', 'tranexemic acid', 'tranxamic']},
  {canonical: 'Alteplase', category: 'drug', typos: ['alteplaze', 'altplase']},
  {canonical: 'Empagliflozin', category: 'drug', typos: ['empagliflozine', 'empagliflosin']},
  {canonical: 'Rifampicin', category: 'drug', typos: ['rifampicine', 'rifampin', 'rifampisin']},
  {canonical: 'Isoniazid', category: 'drug', typos: ['isoniazide', 'isonazid']},
  {canonical: 'Prednisolone', category: 'drug', typos: ['prednisolon', 'prednisone', 'prednizolone']},
  {canonical: 'Morphine', category: 'drug', typos: ['morphin', 'morfine', 'morphene']},

  // ================= SYMPTOMS (أسماء الأعراض) =================
  {canonical: 'Dyspnea', category: 'symptom', typos: ['dyspnia', 'dyspnoea', 'dispnea', 'dyspna', 'dypsnea']},
  {canonical: 'ضيق التنفس', category: 'symptom', typos: ['ضيق نفس', 'ضيق ألنفص', 'ضيق تنفص']},
  {canonical: 'Orthopnea', category: 'symptom', typos: ['orthopnia', 'orthopnoea', 'ortopnea']},
  {canonical: 'Palpitations', category: 'symptom', typos: ['palpitasion', 'palpitaions', 'palpatations', 'palpitationz']},
  {canonical: 'Hematemesis', category: 'symptom', typos: ['hematemisis', 'haematemesis', 'hematemsis', 'hematmesis']},
  {canonical: 'Melena', category: 'symptom', typos: ['melina', 'melaena', 'melana']},
  {canonical: 'Hemoptysis', category: 'symptom', typos: ['hemoptisis', 'haemoptysis', 'hemoptesis']},
  {canonical: 'Dysuria', category: 'symptom', typos: ['dysurea', 'disuria', 'dysuryia']},
  {canonical: 'Diarrhea', category: 'symptom', typos: ['diarhea', 'diarrhia', 'diarrhoea', 'diarea']},
  {canonical: 'إسهال', category: 'symptom', typos: ['اسهال', 'إسهأل']},
  {canonical: 'Vomiting', category: 'symptom', typos: ['vomitting', 'vommiting', 'vomting', 'vometing']},
  {canonical: 'تقيؤ', category: 'symptom', typos: ['تقئ', 'تقيوء', 'تقيء']},
  {canonical: 'Jaundice', category: 'symptom', typos: ['jaundis', 'jaundise', 'joundice', 'jawndice']},
  {canonical: 'يرقان', category: 'symptom', typos: ['يرقأن', 'برقان']},
  {canonical: 'Convulsion', category: 'symptom', typos: ['convultion', 'convulson', 'convulshion']},
  {canonical: 'Cyanosis', category: 'symptom', typos: ['cyanoss', 'cyanosys', 'syanosis']},
  {canonical: 'Photophobia', category: 'symptom', typos: ['photophobya', 'fotophobia', 'photofobia']},
  {canonical: 'Pruritus', category: 'symptom', typos: ['pruritis', 'pruritis', 'prurutus']},
  {canonical: 'Syncope', category: 'symptom', typos: ['syncopy', 'sincope', 'syncopi']},
  {canonical: 'Edema', category: 'symptom', typos: ['oedema', 'edima', 'edemma']},
  {canonical: 'Lethargy', category: 'symptom', typos: ['lethergy', 'lethargic', 'lithargy']},
  {canonical: 'Anorexia', category: 'symptom', typos: ['anorexa', 'anorexea', 'anorxia']},
  {canonical: 'Hematuria', category: 'symptom', typos: ['haematuria', 'hematurea', 'himaturia']},
  {canonical: 'Paresthesia', category: 'symptom', typos: ['paraesthesia', 'parestisia', 'paresthesa']},
  {canonical: 'ألم شرسوفي', category: 'symptom', typos: ['الم شرسوفي', 'الم راس المعده']},

  // ================= GENERAL & CLINICAL WORDS (تصحيح الكلمات) =================
  {canonical: 'Patient', category: 'word', typos: ['patinet', 'pateint', 'patiant', 'patnt']},
  {canonical: 'History', category: 'word', typos: ['histroy', 'histry', 'hisotry', 'historry']},
  {canonical: 'Complaining', category: 'word', typos: ['complainning', 'compalining', 'complinig']},
  {canonical: 'Allergic', category: 'word', typos: ['allregic', 'alergic', 'allregy']},
  {canonical: 'Surgery', category: 'word', typos: ['surgry', 'sergery', 'surjery']},
  {canonical: 'Pregnant', category: 'word', typos: ['pregnent', 'pregnat', 'pragnant']},
  {canonical: 'Pediatric', category: 'word', typos: ['pediatrc', 'paediatric', 'pediatrik']},
  {canonical: 'Symptoms', category: 'word', typos: ['symtoms', 'symptons', 'simptoms']},
  {canonical: 'Diagnosis', category: 'word', typos: ['diagnossis', 'diagnoisis', 'diagnosys']},
  {canonical: 'Treatment', category: 'word', typos: ['treatmnt', 'tretment', 'treatement']},
  {canonical: 'Medicine', category: 'word', typos: ['medecine', 'medicin', 'medicne']},
  {canonical: 'Hospital', category: 'word', typos: ['hospitl', 'hosptial', 'hospetal']},
  {canonical: 'Examination', category: 'word', typos: ['examinaton', 'examinasion', 'examanation']},
  {canonical: 'المريضة', category: 'word', typos: ['المريضه']},
  {canonical: 'العملية', category: 'word', typos: ['العمليه']},
  {canonical: 'المستشفى', category: 'word', typos: ['المستشفي']},
  {canonical: 'الشكوى', category: 'word', typos: ['الشكوي', 'شكون']},
  {canonical: 'أعراض', category: 'word', typos: ['اعراض']},
  {canonical: 'ألم', category: 'word', typos: ['الم']},
  {canonical: 'فحص', category: 'word', typos: ['فخص', 'فحس']},
  {canonical: 'التاريخ المرضي', category: 'word', typos: ['تاريخ المرضي', 'التاريخ ألمرضي']},
  {canonical: 'العلاج', category: 'word', typos: ['ألعلاج', 'العلأج']},
];

const EXACT_TYPO_MAP = new Map<string, {canonical: string; category: CorrectionCategory}>();
const SINGLE_WORD_CANONICALS: Array<{lower: string; canonical: string; category: CorrectionCategory}> = [];

for (const entry of OFFLINE_MEDICAL_LEXICON) {
  for (const typo of entry.typos) {
    EXACT_TYPO_MAP.set(typo.toLowerCase(), {
      canonical: entry.canonical,
      category: entry.category,
    });
  }
  if (!entry.canonical.includes(' ')) {
    SINGLE_WORD_CANONICALS.push({
      lower: entry.canonical.toLowerCase(),
      canonical: entry.canonical,
      category: entry.category,
    });
  }
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp: number[] = Array.from({length: n + 1}, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function matchCase(source: string, target: string): string {
  if (!source) return target;
  if (/[ء-ي]/.test(target)) return target;
  if (source === source.toUpperCase() && source.length > 2) {
    return target.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase()) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return target.toLowerCase();
}

export function autoCorrectClinicalText(
  input: string,
  options?: {liveMode?: boolean}
): {text: string; changes: AutoCorrectionChange[]} {
  if (!input) return {text: input, changes: []};
  const changes: AutoCorrectionChange[] = [];
  let working = input;

  // Phrase-level exact typo pass first (multi-word terms)
  for (const entry of OFFLINE_MEDICAL_LEXICON) {
    for (const typo of entry.typos) {
      if (!typo.includes(' ')) continue;
      const escaped = typo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(escaped, 'gi');
      working = working.replace(re, (matched) => {
        if (matched !== entry.canonical) {
          changes.push({
            original: matched,
            corrected: entry.canonical,
            category: entry.category,
          });
        }
        return entry.canonical;
      });
    }
  }

  // Word-by-word pass (skip trailing word still actively typed if liveMode is true)
  const endsWithSeparator = /[\s.,;:!?()[\]/،؛؟\n]$/.test(working);
  const tokens = working.split(/(\s+|[.,;:!?()[\]/،؛؟]+)/);
  const lastNonEmptyIdx = tokens.length - 1;

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token || /^(\s+|[.,;:!?()[\]/،؛؟]+)$/.test(token)) continue;
    if (options?.liveMode && !endsWithSeparator && i === lastNonEmptyIdx) continue;
    if (token.length < 3) continue;

    const lower = token.toLowerCase();
    const exact = EXACT_TYPO_MAP.get(lower);
    if (exact) {
      const replacement = matchCase(token, exact.canonical);
      if (replacement !== token) {
        changes.push({
          original: token,
          corrected: replacement,
          category: exact.category,
        });
        tokens[i] = replacement;
      }
      continue;
    }

    // Fuzzy offline edit-distance check for Latin medical terms (>= 6 chars)
    if (/^[a-zA-Z-]{6,}$/.test(token)) {
      const alreadyCanonical = SINGLE_WORD_CANONICALS.some((c) => c.lower === lower);
      if (!alreadyCanonical) {
        let best: {canonical: string; category: CorrectionCategory; dist: number} | null = null;
        for (const cand of SINGLE_WORD_CANONICALS) {
          if (cand.lower.length < 5) continue;
          const dist = levenshtein(lower, cand.lower);
          const maxAllowed = cand.lower.length >= 9 ? 2 : 1;
          if (dist > 0 && dist <= maxAllowed && (!best || dist < best.dist)) {
            best = {canonical: cand.canonical, category: cand.category, dist};
          }
        }
        if (best) {
          const replacement = matchCase(token, best.canonical);
          changes.push({
            original: token,
            corrected: replacement,
            category: best.category,
          });
          tokens[i] = replacement;
        }
      }
    }
  }

  return {
    text: tokens.join('').replace(/ {2,}/g, ' '),
    changes,
  };
}

export function findOfflineMedicalSuggestions(fragment: string, limit = 6): OfflineLexiconEntry[] {
  const q = fragment.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits: OfflineLexiconEntry[] = [];
  for (const entry of OFFLINE_MEDICAL_LEXICON) {
    if (
      entry.canonical.toLowerCase().includes(q) ||
      entry.typos.some((t) => t.toLowerCase().includes(q))
    ) {
      hits.push(entry);
      if (hits.length >= limit) break;
    }
  }
  return hits;
}

export interface OfflineDynamicHistoryGuide {
  diseaseTitleEn: string;
  diseaseTitleAr: string;
  disciplineLabelEn: string;
  disciplineLabelAr: string;
  textbookSourceEn: string;
  textbookSourceAr: string;
  overviewEn: string;
  overviewAr: string;
  sections: Array<{
    headingEn: string;
    headingAr: string;
    rows: Array<{
      whatEn: string;
      whatAr: string;
      whyEn: string;
      whyAr: string;
      howEn: string;
      howAr: string;
    }>;
  }>;
  checklistEn: string[];
  checklistAr: string[];
  redFlagsEn: string[];
  redFlagsAr: string[];
  examFocusEn: string[];
  examFocusAr: string[];
}

export const OFFLINE_CASE_GUIDES: Record<string, OfflineDynamicHistoryGuide> = {
  'chest pain / acs': {
    diseaseTitleEn: 'Chest Pain & Acute Coronary Syndrome (ACS)',
    diseaseTitleAr: 'ألم الصدر والمتلازمة التاجية الحادة (ACS)',
    disciplineLabelEn: 'Internal Medicine (Offline Guide)',
    disciplineLabelAr: 'الطب الباطني (نسخة بدون نت)',
    textbookSourceEn: 'Davidson’s 24th Ed. & Macleod’s 15th Ed.',
    textbookSourceAr: 'ديفيدسون الطبعة ٢٤ ومكلاود الطبعة ١٥',
    overviewEn:
      'Life-threatening chest pain requires immediate SOCRATES evaluation plus screening for ACS, Aortic Dissection, Pulmonary Embolism, Tension Pneumothorax, and Esophageal Rupture.',
    overviewAr:
      'ألم الصدر الحاد يتطلب تقييم SOCRATES الفوري لاستبعاد القاتلات الخمس: الجلطة القلبية، تسلخ الأبهر، الصمة الرئوية، الاسترواح الموتر، وتمزق المريء.',
    sections: [
      {
        headingEn: '1. Focused Chest Pain SOCRATES',
        headingAr: '١. تحليل ألم الصدر (SOCRATES)',
        rows: [
          {
            whatEn: 'Site, sudden onset, heavy/crushing character, jaw/left arm or back radiation',
            whatAr: 'المكان المركزي، البداية المفاجئة، الوصف الضاغط، والانتشار للفك/الذراع أو الظهر',
            whyEn: 'Crushing retrosternal to jaw/arm = ACS; sudden tearing to interscapular back = Aortic Dissection.',
            whyAr: 'الألم الضاغط للفك/الذراع يرجح الجلطة؛ التمزقي المفاجئ للظهر يرجح تسلخ الأبهر.',
            howEn: '"Where exactly is the pain, how did it start, and does it travel to your arm, neck, or back?"',
            howAr: '«وين الألم بالضبط، بدأ فجأة لو تدريجي، ويضرب لكتفك أو فكك أو ظهرك؟»',
          },
          {
            whatEn: 'Associated dyspnea, diaphoresis, nausea, hemoptysis, or leg swelling',
            whatAr: 'ضيق النفس، التعرق البارد، الغثيان، نفث الدم، أو تورم الساق',
            whyEn: 'Diaphoresis + vomiting strongly predicts MI; pleuritic pain + hemoptysis + unilateral calf swelling predicts PE.',
            whyAr: 'التعرق البارد والغثيان يؤكدان الجلطة؛ وألم الجنبة مع ورم الساق يرجح الصمة الرئوية.',
            howEn: '"Did you sweat coldly, feel breathless, vomit, or notice swelling in one leg?"',
            howAr: '«صار وياك تعرق بارد أو كتمة أو تقيؤ أو تورم بأحد الرجلين؟»',
          },
        ],
      },
      {
        headingEn: '2. Cardiovascular Risk & Drug Safety',
        headingAr: '٢. عوامل الخطورة القلبية وسلامة الأدوية',
        rows: [
          {
            whatEn: 'HTN, DM, hyperlipidemia, smoking pack-years, premature CAD, Sildenafil/nitrates use',
            whatAr: 'الضغط، السكري، الدهون، التدخين، قصة عائلية مبكرة، استخدام السيلدينافيل أو النترات',
            whyEn: 'Determines pretest probability; PDE5 inhibitors contraindicating GTN due to severe hypotension.',
            whyAr: 'يحدد درجة الخطورة، وأدوية الانتصاب تمنع إعطاء حبة تحت اللسان GTN لتفادي هبوط الضغط القاتل.',
            howEn: '"Do you have high blood pressure, diabetes, or smoke? Have you taken any chest or blood pressure pills today?"',
            howAr: '«عندك ضغط أو سكري أو تدخن؟ أخذت أي حبوب للقلب أو توسيع الشرايين اليوم؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Confirm identity, consent, and immediate pain severity (1–10)',
      'Complete SOCRATES + exclude Aortic Dissection, PE & Pneumothorax',
      'Screen autonomic symptoms (diaphoresis, nausea, syncope)',
      'Assess CV risk factors (DM, HTN, Lipids, Smoking, Family CAD)',
      'Check Anticoagulants/Aspirin & Allergies + summarize next step (Stat 12-lead ECG + Troponin)',
    ],
    checklistAr: [
      'الموافقة والتحقق السريع من شدة الألم والحالة الحيوية',
      'تغطية SOCRATES واستبعاد تسلخ الأبهر والصمة الرئوية',
      'السؤال عن التعرق البارد والغثيان والإغماء',
      'تقييم عوامل الخطورة القلبية (ضغط، سكري، دهون، تدخين، عائلة)',
      'فحص المميعات والحساسية وطلب تخطيط القلب الفوري والتروبونين',
    ],
    redFlagsEn: [
      'Tearing pain to the back with asymmetric arm BP (Aortic Dissection)',
      'Hypotension, tachycardia, raised JVP or pulmonary edema',
      'Ongoing crushing pain >20 min unresponsive to GTN',
    ],
    redFlagsAr: [
      'ألم تمزقي للظهر مع فرق ضغط بين الذراعين (تسلخ الأبهر)',
      'هبوط الضغط أو احتقان أوردة الرقبة أو وذمة الرئة الحادة',
      'ألم ضاغط مستمر > ٢٠ دقيقة لا يستجيب لـ GTN',
    ],
    examFocusEn: [
      'Vitals in both arms, JVP, precordial S3/S4/murmur, lung bases for crackles, unilateral calf tenderness',
    ],
    examFocusAr: [
      'العلامات الحيوية بالذراعين، الجي في بي، أصوات القلب والنفخات، خراخر قاعدة الرئة، وورم الساق',
    ],
  },
  'acute appendicitis': {
    diseaseTitleEn: 'Acute Appendicitis & Right Iliac Fossa Pain',
    diseaseTitleAr: 'التهاب الزائدة الدودية الحاد وألم الحفرة الحرقفية اليمنى',
    disciplineLabelEn: 'General Surgery (Offline Guide)',
    disciplineLabelAr: 'الجراحة العامة (نسخة بدون نت)',
    textbookSourceEn: 'Bailey & Love’s 28th Ed.',
    textbookSourceAr: 'بيلي آند لوف الطبعة ٢٨',
    overviewEn:
      'Classic visceral-to-somatic pain migration from periumbilical to RIF accompanied by anorexia, low-grade fever, and localized guarding.',
    overviewAr:
      'انتقال الألم الكلاسيكي من حول السرة إلى الربع السفلي الأيمن مع فقدان الشهية وحرارة خفيفة.',
    sections: [
      {
        headingEn: '1. Pain Migration & GI Cues',
        headingAr: '١. انتقال الألم وأعراض الهضمية',
        rows: [
          {
            whatEn: 'Periumbilical start shifting to RIF, anorexia, nausea/1–2 vomits after pain, bowel habit',
            whatAr: 'بداية حول السرة ثم انتقال لـ RIF، فقدان شهية، غثيان/تقيؤ بعد الألم',
            whyEn: 'Pain precedes vomiting in Appendicitis (unlike gastroenteritis); anorexia is the most consistent symptom.',
            whyAr: 'في الزائدة يسبق الألم التقيؤ، وفقدان الشهية علامة شبه ثابتة؛ عكس التهاب المعدة والأمعاء.',
            howEn: '"Where did the pain start first, and did it move later? Have you felt hungry since it began?"',
            howAr: '«أول ما بدأ الألم وين جان، وهل انتقل لليمين جوه؟ تشتهي تاكل لو نفسك مسدودة؟»',
          },
        ],
      },
      {
        headingEn: '2. Surgical & Gynecologic Differentials',
        headingAr: '٢. نفي التفريقيات الجراحية والنسائية',
        rows: [
          {
            whatEn: 'Dysuria/hematuria (ureteric stone), LMP/vaginal discharge/missed period (Ectopic/PID/Ovarian cyst)',
            whatAr: 'حرقة أو دم بول (حصاة)، آخر دورة وانقطاعها أو إفرازات (حمل خارج الرحم/التهاب حوض)',
            whyEn: 'Every reproductive-age female with RIF pain MUST have pregnancy/ectopic pregnancy ruled out.',
            whyAr: 'أي مريضة بسن الإنجاب بألم أسفل البطن يجب نفي الحمل خارج الرحم لديها أولاً.',
            howEn: '"Do you have burning urine? And for women: when was your last period and could you be pregnant?"',
            howAr: '«عندك حرقة أو دم بالبول؟ (للنساء): شوكت آخر دورة وهل ممكن اكو حمل؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Confirm pain migration (umbilicus -> RIF) & worsening on cough/movement',
      'Ask anorexia, nausea/vomiting timing relative to pain, and fever',
      'Exclude UTI/renal colic & Ectopic Pregnancy/Ovarian torsion (LMP!)',
      'Verify NPO timing, surgical history, and consent readiness',
    ],
    checklistAr: [
      'إثبات انتقال الألم من السرة إلى أسفل اليمين وزيادته بالسعال والحركة',
      'السؤال عن فقدان الشهية وترتيب التقيؤ بعد الألم والحرارة',
      'نفي التهاب البول/الحصاة والحمل خارج الرحم (تاريخ آخر دورة)',
      'التحقق من الصيام NPO والسوابق الجراحية والاستعداد للتخدير',
    ],
    redFlagsEn: [
      'Generalized board-like rigidity & guarding (Perforated appendicitis / peritonitis)',
      'Missed period + syncope/shoulder pain (Ruptured ectopic pregnancy)',
    ],
    redFlagsAr: [
      'تخشب البطن المعمم (انثقاب الزائدة والتهاب البريتون)',
      'تأخر دورة مع إغماء أو ألم كتف (تمزق حمل خارج الرحم)',
    ],
    examFocusEn: [
      'Vitals, McBurney point tenderness, rebound/percussion tenderness, Rovsing/Psoas/Obturator signs + beta-hCG',
    ],
    examFocusAr: [
      'العلامات الحيوية، مضض ماكبيرني، الارتداد، علامات روفسنغ وبسواس، وفحص الحمل للنساء',
    ],
  },
  preeclampsia: {
    diseaseTitleEn: 'Preeclampsia & Hypertensive Disorders in Pregnancy',
    diseaseTitleAr: 'تسمم الحمل وارتفاع الضغط الحملي',
    disciplineLabelEn: 'Obstetrics & Gynecology (Offline Guide)',
    disciplineLabelAr: 'النسائية والتوليد (نسخة بدون نت)',
    textbookSourceEn: 'Ten Teachers 21st Ed. & Williams Obstetrics 26th Ed.',
    textbookSourceAr: 'تن تيتشرز ٢١ وويليامز للتوليد ٢٦',
    overviewEn:
      'New-onset BP >= 140/90 after 20 weeks gestation with proteinuria or maternal/uteroplacental organ dysfunction; requires urgent screening for severe features & HELLP.',
    overviewAr:
      'ضغط >= ١٤٠/٩٠ بعد الأسبوع ٢٠ مع زلال أو تأذي أعضاء، ويستوجب تحري علامات الشدة ومتلازمة HELLP فوراً.',
    sections: [
      {
        headingEn: '1. Severe Features & Imminent Eclampsia Screen',
        headingAr: '١. تحري علامات الشدة والارتعاج الوشيك',
        rows: [
          {
            whatEn: 'Severe frontal headache, visual blurring/scotomata, epigastric or RUQ pain, sudden edema, fetal kicks',
            whatAr: 'صداع جبهي شديد، غشاوة/نقط ضوئية بالنظر، ألم شرسوفي أو RUQ، وذمة مفاجئة، حركة الجنين',
            whyEn: 'Headache/vision precede eclamptic seizures; epigastric/RUQ pain signals hepatic capsular distension / HELLP.',
            whyAr: 'الصداع واضطراب النظر يسبقان نوبة الارتعاج؛ والألم الشرسوفي ينذر بمتلازمة HELLP الخطرة.',
            howEn: '"Do you have a severe headache, flashing lights, pain under your right ribs, and is the baby moving well?"',
            howAr: '«عندج صداع قوي أو غشاوة بعيونج أو ألم برأس المعدة والأضلاع اليمنى؟ وحركة الطفل طبيعية اليوم؟»',
          },
        ],
      },
      {
        headingEn: '2. Obstetric Dates & Baseline Risk',
        headingAr: '٢. الحساب التوليدي وعوامل الخطورة',
        rows: [
          {
            whatEn: 'Exact gestational age (LMP/early CRL US), Gravidity/Parity, aspirin prophylaxis, prior PET/chronic HTN',
            whatAr: 'العمر الحملي الدقيق، الولادات السابقة، تناول الأسبرين الوقائي، تسمم حمل أو ضغط سابق',
            whyEn: 'Gestational age guides steroid timing (<34w) and delivery decisions (definitive cure >=37w or severe features).',
            whyAr: 'العمر الحملي يحدد حقن إنضاج رئة الجنين وقرار الولادة (العلاج الشافي الوحيد).',
            howEn: '"How many weeks pregnant are you, is this your first baby, and did you have high pressure in previous pregnancies?"',
            howAr: '«بياش أسبوع حمل إنتِ، هذا أول حمل إلج، وصار عندج ضغط بالحمل السابق؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Confirm gestational age >20 weeks & GTPAL',
      'Ask all 4 severe-feature red flags (Headache, Vision, Epigastric pain, Shortness of breath)',
      'Check fetal movement count, bleeding, or leaking liquor',
      'Confirm medications (Methyldopa/Labetalol/Nifedipine/Aspirin) & urine protein history',
    ],
    checklistAr: [
      'التأكد من العمر الحملي بعد الأسبوع ٢٠ والمعادلة التوليدية',
      'السؤال عن أعراض الشدة الأربعة (صداع، نظر، ألم شرسوفي، ضيق نفس)',
      'التحقق من حركة الجنين أو أي نزف أو نزول ماء',
      'مراجعة أدوية الضغط والأسبرين وزلال البول',
    ],
    redFlagsEn: [
      'BP >= 160/110 with headache/visual aura or RUQ pain (Immediate MgSO4 4g IV + Labetalol/Nifedipine)',
      'Reduced fetal movements or abdominal rigidity (Placental abruption)',
    ],
    redFlagsAr: [
      'ضغط >= ١٦٠/١١٠ مع صداع أو ألم شرسوفي (MgSO4 ٤ غم وريدي + خافض ضغط فوري)',
      'نقص حركة الجنين أو بطن متخشب (انفصال مشيمة باكر)',
    ],
    examFocusEn: [
      'Left-lateral BP recheck, patellar reflexes & ankle clonus, RUQ palpation, fundal height & CTG',
    ],
    examFocusAr: [
      'قياس الضغط بالوضعية المائلة، فحص منعكس الركبة والرمع، جس الربع العلوي الأيمن، وCTG الجنين',
    ],
  },
};

export function findOfflineCaseGuide(query: string): OfflineDynamicHistoryGuide | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;
  if (q.includes('chest') || q.includes('acs') || q.includes('mi') || q.includes('صدر') || q.includes('جلطة')) {
    return OFFLINE_CASE_GUIDES['chest pain / acs'];
  }
  if (q.includes('append') || q.includes('rif') || q.includes('زائدة') || q.includes('زايدة')) {
    return OFFLINE_CASE_GUIDES['acute appendicitis'];
  }
  if (q.includes('preeclamp') || q.includes('eclamp') || q.includes('تسمم') || q.includes('ضغط حمل')) {
    return OFFLINE_CASE_GUIDES.preeclampsia;
  }
  return OFFLINE_CASE_GUIDES[q] || null;
}
