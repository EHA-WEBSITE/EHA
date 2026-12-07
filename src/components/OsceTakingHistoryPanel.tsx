import {FormEvent, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  MessageSquareQuote,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Stethoscope,
  Wand2,
  WifiOff,
  X,
} from 'lucide-react';
import {apiFetch, safeReadJson} from '../utils/apiClient';
import {
  autoCorrectClinicalText,
  AutoCorrectionChange,
  CorrectionCategory,
  EMPTY_PATIENT_FILL,
  findOfflineCaseGuide,
  findOfflineMedicalSuggestions,
  FOCUSED_HISTORY_JOKER_PARAGRAPHS,
  JokerBranchMode,
  PatientCaseFill,
  renderBranchJokerParagraph,
  UNIVERSAL_4BRANCH_JOKER_PARAGRAPHS,
} from '../data/offlineTakingHistory';

export type HistoryDisciplineId = 'medicine' | 'surgery' | 'obgyn' | 'pediatrics';

interface HistoryQuestionRow {
  whatEn: string;
  whatAr: string;
  whyEn: string;
  whyAr: string;
  howEn: string;
  howAr: string;
}

interface HistoryTemplateSection {
  id: string;
  headingEn: string;
  headingAr: string;
  rows: HistoryQuestionRow[];
}

interface DisciplineHistoryTemplate {
  id: HistoryDisciplineId;
  nameEn: string;
  nameAr: string;
  sourceEn: string;
  sourceAr: string;
  overviewEn: string;
  overviewAr: string;
  sections: HistoryTemplateSection[];
  checklistEn: string[];
  checklistAr: string[];
}

const HISTORY_TEMPLATES: DisciplineHistoryTemplate[] = [
  {
    id: 'medicine',
    nameEn: 'Internal Medicine (incl. Macleod’s Clinical Exam)',
    nameAr: 'الطب الباطني (حسب Macleod 15th & Davidson 24th)',
    sourceEn: 'Macleod’s Clinical Examination (15th ed) & Davidson (24th ed)',
    sourceAr: 'مرجع Macleod’s Clinical Examination (الطبعة ١٥) و Davidson (الطبعة ٢٤)',
    overviewEn:
      'Systematic Calgary-Cambridge medical history structure: Biodata, Chief Complaint & Duration, SOCRATES History of Presenting Complaint, Systems Review (cardinal red flags), Past Medical History (MJTHREADS), Drug & Allergy History, Family History, and Social/ICE.',
    overviewAr:
      'النموذج القياسي لأخذ القصة السريرية في الباطنية: التعريف والموافقة، البيانات الشخصية، الشكوى الرئيسية والمدة، تحليل الشكوى (SOCRATES)، مراجعة الأجهزة، السوابق المرضية (MJTHREADS)، الأدوية والحساسية، القصة العائلية والاجتماعية وأفكار المريض (ICE).',
    sections: [
      {
        id: 'med-intro',
        headingEn: '1. Greeting, Biodata & Chief Complaint (CC)',
        headingAr: '١. الترحيب والبيانات الشخصية والشكوى الرئيسية',
        rows: [
          {
            whatEn: 'Name, Age, Occupation, Marital Status, Residence + Main symptom & exact duration',
            whatAr: 'الاسم، العمر، المهنة، الحالة الاجتماعية، السكن + العرض الرئيسي ومدته بدقة',
            whyEn:
              'Age & job frame differential likelihood (e.g., dust exposure, ischemic risk), while duration separates acute from chronic.',
            whyAr:
              'العمر والمهنة يوجّهان التشخيص التفريقي (كالتعرض المهني والخطر القلبي)، والمدة تفرّق الحاد عن المزمن.',
            howEn:
              '"Assalamu Alaikum, I am a medical student/doctor. May I take a few minutes to ask about what brought you to hospital today?"',
            howAr:
              '«السلام عليكم، أنا الطبيب/الطالب المسؤول، تسمح لي آخذ من وقتك دقايق أسألك بيها عن وضعك الصحي؟ شنو أكثر شي تعبان منّه حالياً ومن شوكت بدأ؟»',
          },
        ],
      },
      {
        id: 'med-socrates',
        headingEn: '2. History of Presenting Complaint (HPC — SOCRATES)',
        headingAr: '٢. تفاصيل الشكوى الحالية (نموذج SOCRATES)',
        rows: [
          {
            whatEn: 'Site, Onset (sudden vs gradual), Character, Radiation (e.g., jaw/arm/back)',
            whatAr: 'الموقع، البداية (مفاجئة أم تدريجية)، الوصف/الطبيعة، والانتشار (للفك/الكتف/الظهر)',
            whyEn:
              'Tearing pain radiating to back = Aortic Dissection; sudden crushing central chest pain to left arm = ACS/MI; pleuritic localized pain = PE/Pneumonia.',
            whyAr:
              'ألم ممزق ينتشر للظهر يوجّه لتسلخ الأبهر؛ ألم ضاغط للفك/الذراع يوجّه للجلطة؛ ألم يزداد بالشهيق يوجّه للصمة أو ذات الرئة.',
            howEn:
              '"Can you point with one finger where it hurts most? Did it start suddenly like a lightning bolt or build up gradually? Does it travel anywhere else?"',
            howAr:
              '«تگدر تأشّر بإصبعك وين الألم بالضبط؟ بدأ فجأة بلحظة لو شوية شوية؟ يضرب لغير مكان مثل الكتف أو الفك أو الظهر؟»',
          },
          {
            whatEn: 'Associated symptoms, Timing/Progression, Exacerbating/Relieving factors, Severity (1–10)',
            whatAr: 'الأعراض المرافقة، التطور الزمني، العوامل المهيّجة والمخفّفة، والشدة من ١٠',
            whyEn:
              'Exertional pain relieved by rest/GTN = Angina; orthopnea/PND = LVF; sweating/vomiting increases ACS probability.',
            whyAr:
              'تخفيف الألم بالراحة أو النيتروغليسرين يثبت الذبحة؛ ضيق النفس الاستلقائي يثبت عجز القلب الأيسر؛ التعرق والغثيان يرجحان الجلطة.',
            howEn:
              '"Does walking or climbing stairs make it worse, and does resting or taking sublingual pills help? Have you noticed sweating, shortness of breath, or leg swelling?"',
            howAr:
              '«هل يزيد مع المشي أو الدرج ويخف بالراحة أو الحبة تحت اللسان؟ صارت وياك خفقة، تعرق بارد، كتمة بالنوم، لو تورم بالرجلين؟»',
          },
        ],
      },
      {
        id: 'med-pmh-psh',
        headingEn: '3. Past History (Past Medical History MJTHREADS + Past Surgical History)',
        headingAr: '٣. السوابق المرضية والجراحية (Past Medical & Past Surgical History)',
        rows: [
          {
            whatEn:
              'PMH: MI, Jaundice, TB, Hypertension, Rheumatic fever, Epilepsy, Asthma/COPD, Diabetes, Stroke; PSH: prior surgeries, anesthesia complications, blood transfusions',
            whatAr:
              'السوابق المرضية (MJTHREADS): جلطة، يرقان، سل، ضغط، حمى رثوية، صرع، ربو، سكري، سكتة؛ والسوابق الجراحية: العمليات السابقة، التخدير، ونقل الدم',
            whyEn:
              'Establishes baseline comorbidities (DM + HTN = vascular risk), prior surgical scars/adhesions, and transfusion/anesthesia safety.',
            whyAr:
              'تحديد الأمراض المزمنة المهيئة (ضغط وسكري = خطورة قلبية وعائية) والعمليات السابقة أو تحسس التخدير ونقل الدم.',
            howEn:
              '"Do you have any chronic medical conditions like high blood pressure, diabetes, asthma, or prior hospitalizations? Have you ever had any surgeries or blood transfusions?"',
            howAr:
              '«عندك أمراض مزمنة مثل الضغط أو السكري أو الربو أو دخولية مستشفى قبل؟ وهل أجريت أي عملية جراحية أو استلمت دم سابقاً؟»',
          },
        ],
      },
      {
        id: 'med-dh-fh-sh',
        headingEn: '4. Drug & Allergy History, Family History & Social History + ICE',
        headingAr: '٤. الأدوية والحساسية، التاريخ العائلي والاجتماعي، وتصوّر المريض (ICE)',
        rows: [
          {
            whatEn: 'Regular meds, OTC/herbal drugs, exact allergy reaction; Family premature CAD/DM; Smoking (pack-years), alcohol, home/job, ICE',
            whatAr: 'الأدوية المنتظمة والمشترى بدون وصفة، نوع رد الفعل التحسسي، أمراض العائلة الوراثية، التدخين (pack-years)، المهنة وتوقعات المريض',
            whyEn:
              'ACEi causes dry cough; NSAIDs trigger GI bleed/AKI; family premature CAD flags genetic risk; smoking pack-years (packs/day × years) quantifies COPD/CA risk.',
            whyAr:
              'مثبطات ACE تسبب سعالاً جافاً؛ المسكنات تسبب قرحة وفشل كلوي؛ أمراض القلب المبكرة بالعائلة وحساب التدخين تحدد الخطورة؛ ومعرفة ICE تكسب ثقة المريض.',
            howEn:
              '"What tablets or injections do you take every day, and are you allergic to any medicine? Does anyone in your family have similar conditions, and do you smoke?"',
            howAr:
              '«شنو الأدوية الي تاخذها يومياً حتى لو مسكنات أو أعشاب؟ عندك حساسية من أي علاج؟ أكو أحد بالعائلة عنده نفس الحالة أو ضغط وسكري؟ وهل تدخن؟ وشنو أكثر شي مقلقك اليوم؟»',
          },
        ],
      },
      {
        id: 'med-ros',
        headingEn: '5. Systemic Review (ROS — General, CVS, Resp, GI, GU, Neuro)',
        headingAr: '٥. مراجعة بقية الأجهزة (Systemic Review)',
        rows: [
          {
            whatEn: 'Constitutional (fever, weight loss, night sweats) + CVS, Respiratory, GI, Urinary, Neurological screening negatives',
            whatAr: 'الأعراض العامة (حرارة، نقص وزن، تعرق ليلي) + نفي أعراض القلب والتنفس والهضمية والبولية والعصبية',
            whyEn:
              'Systemic Review at the close ensures no B-symptoms (TB/lymphoma/malignancy) or silent multi-system complications are overlooked.',
            whyAr:
              'مراجعة الأجهزة في نهاية القصة تضمن عدم إغفال أي أعراض جهازية (كأعراض B للسل والأورام) أو إصابة في جهاز آخر.',
            howEn:
              '"To make sure we haven’t missed anything else: have you had any fever, unexpected weight loss, cough, urinary burning, bowel change, or dizziness?"',
            howAr:
              '«حتى ما يفوتنا شي: هل لاحظت حرارة، نقص وزن غير مبرر، سعال، حرقة بالبول، تغير بالإخراج، أو دوخة وخدر؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Wash hands, greet warmly, introduce role, confirm patient identity & obtain consent',
      'Establish Chief Complaint and exact onset/duration in patient’s own words',
      'Complete full SOCRATES breakdown of primary symptom + associated red-flag symptoms',
      'Ask targeted Systemic Review across relevant systems (CVS, Resp, GI, Renal, Neuro)',
      'Screen Past Medical & Surgical History (MJTHREADS) + previous hospital admissions',
      'Document complete Drug History (dose, adherence, OTC/herbs) & Allergies (reaction type)',
      'Ask Family History (premature CAD, DM, autoimmune/genetic) & Social History (smoking pack-years, job, home support)',
      'Explore ICE (Ideas, Concerns, Expectations) and thank the patient before summarizing',
    ],
    checklistAr: [
      'تعقيم اليدين، التحية، التعريف بالنفس، تأكيد هوية المريض وأخذ الموافقة',
      'تحديد الشكوى الرئيسية والمدة الزمنية بدقة بكلمات المريض',
      'استكمال تحليل الأعراض بنموذج SOCRATES كاملاً مع نفي أعراض الخطر (Red flags)',
      'مراجعة سريعة لبقية الأجهزة (القلب، الصدر، الهضمية، البولية، الأعصاب)',
      'السؤال عن السوابق المرضية والجراحية والأدوية اليومية والجرعات والحساسية الدوائية',
      'أخذ القصة العائلية (أمراض القلب المبكرة، السكري، الضغط) والاجتماعية (التدخين pack-years، المهنة)',
      'سؤال المريض عن مخاوفه وتوقعاته (ICE) ثم تلخيص القصة له وشكره',
    ],
  },
  {
    id: 'surgery',
    nameEn: 'General Surgery & Orthopedics (Bailey & Love 28th Ed.)',
    nameAr: 'الجراحة العامة وجراحة العظام (Bailey & Love 28th Ed.)',
    sourceEn: 'Bailey & Love’s Short Practice of Surgery (28th ed — General Surgery & Orthopedics)',
    sourceAr: 'مرجع Bailey & Love’s Short Practice of Surgery (الطبعة ٢٨ — الجراحة العامة والعظام)',
    overviewEn:
      'Surgical & Orthopedic history prioritizes ruling out surgical emergencies (strangulation, perforation, ischemia, compartment syndrome), defining swellings (when noticed, growth, pain, reducibility), trauma mechanism (velocity, time of last meal for anesthesia), and functional orthopedic disability.',
    overviewAr:
      'تركّز قصة الجراحة والعظام على كشف الطوارئ الحرجة فوراً (الاختناق، الانثقاب، نقص التروية، متلازمة المقصورة Compartment)، وصف الكتل، آلية الرض والحادث، وزمن آخر وجبة للتخدير، والأمراض المانعة للجراحة.',
    sections: [
      {
        id: 'surg-biodata-cc',
        headingEn: '1. Personal Data (Biodata) & Chief Complaint (CC)',
        headingAr: '١. البيانات الشخصية والشكوى الرئيسية (Personal Data & CC)',
        rows: [
          {
            whatEn: 'Name, Age, Sex, Occupation, Marital Status, Residence, Admission Date + Main surgical symptom & exact duration',
            whatAr: 'الاسم، العمر، الجنس، المهنة، السكن، تاريخ الدخول + الشكوى الجراحية الأساسية والمدة بدقة',
            whyEn:
              'Age & occupation shape surgical risk (e.g., hernia in heavy lifters, malignancy in elderly), and exact duration separates acute surgical abdomen from elective lesions.',
            whyAr:
              'العمر والمهنة يوجّهان التشخيص (الفتق مع العمل الثقيل، الأورام عند الكبار) والمدة تفصل البطن الجراحية الحادة عن الحالات المزمنة.',
            howEn:
              '"Assalamu Alaikum, may I confirm your name, age, job, and where you live? What exact problem brought you to surgery today and for how long?"',
            howAr:
              '«السلام عليكم، تسمح لي آخذ اسمك وعمرك وعملك وعنوانك؟ شنو الشكوى الي جابتك للطوارئ/الجراحة اليوم ومن شوكت بدأت؟»',
          },
        ],
      },
      {
        id: 'surg-lump-pain',
        headingEn: '2. History of Present Illness (Surgical Lump / Acute Abdomen / Obstruction)',
        headingAr: '٢. تاريخ المرض الحالي: تحليل الكتل الجراحية أو البطن الحادة والانسداد المعوي',
        rows: [
          {
            whatEn: 'For Lumps: When/how noticed, progression, pain, reducibility on lying down, cough impulse, multiplicity',
            whatAr: 'للكتلة: متى وكيف لوحظت، تغير الحجم، الألم، هل تختفي بالاستلقاء، هل تزيد بالسعال، وجود كتل أخرى',
            whyEn:
              'Reducible groin swelling disappearing on lying down = uncomplicated hernia; sudden painful irreducible lump + bilious vomiting = strangulation.',
            whyAr:
              'تراجع الانتفاخ بالاستلقاء يؤكد الفتق غير المختنق؛ أما تصلّبه وألمه مع قيء وعدم إمكانية ردّه فيعني اختناقاً يستدعي جراحة عاجلة.',
            howEn:
              '"When did you first notice this swelling, and did anything like heavy lifting trigger it? Does it go back inside when you lie down, or has it become stuck and painful?"',
            howAr:
              '«من شوكت لاحظت هذا الانتفاخ وهل ظهر بعد شيل ثقل أو قحة؟ يرجع لداخل البطن من تتمدد لو بقى طالع وصار يوجعك؟»',
          },
          {
            whatEn: 'Obstruction Cardinal 4: Colicky pain, Vomiting (content/color), Distension, Absolute constipation (flatus & feces)',
            whatAr: 'رباعي الانسداد: مغص متقطع، قيء (لونه ومحتواه)، انتفاخ البطن، وإمساك مطلق (انقطاع الغازات والخروج)',
            whyEn:
              'Early bilious vomiting = high/small bowel obstruction; early absolute constipation + huge distension = large bowel obstruction; feculent = late.',
            whyAr:
              'القيء المبكر الأصفر يرجح انسداد الأمعاء الدقيقة؛ بينما انقطاع الغازات والانتفاخ الكبير باكراً يرجح انسداد القولون.',
            howEn:
              '"Have you passed any wind (gas) or stool recently? What does the vomit look like—clear, greenish-yellow, or dark foul-smelling?"',
            howAr:
              '«تكرم هل تطلع غازات أو خروج باليومين الأخيرة؟ والقيء شنو لونه—أكل، صفراوي أخضر/أصفر، لو داكن؟»',
          },
        ],
      },
      {
        id: 'surg-ortho',
        headingEn: '3. Orthopedics & Trauma HPI (Mechanism + Neurovascular + Compartment)',
        headingAr: '٣. تفاصيل جراحة العظام والكسور (آلية الرض، الأعصاب والأوعية، والمقصورة)',
        rows: [
          {
            whatEn: 'Exact mechanism of injury (high vs low energy, fall onto outstretched hand FOOSH, twisting), open wound, numbness/weakness, severe crescendo pain',
            whatAr: 'آلية الإصابة بالضبط (قوة عالية أم سقوط بسيط FOOSH، التواء)، جرح مفتوح، خدر أو ضعف بالطرف، ألم متصاعد شديد',
            whyEn:
              'Mechanism predicts fracture pattern (e.g., FOOSH → Colles/Scaphoid/Supracondylar); pain out of proportion to stretch = Compartment Syndrome emergency!',
            whyAr:
              'آلية السقوط تتنبأ بنوع الكسر؛ والألم الشديد غير المتناسب الذي لا يستجيب للمسكنات مع شد العضلة يعني متلازمة المقصورة (طارئ!).',
            howEn:
              '"Exactly how did the injury happen—did you fall onto your outstretched hand or twist the leg? Can you feel your toes/fingers normally, and is the pain getting unbearably tight?"',
            howAr:
              '«شلون صارت الضربة بالضبط—وكعت على إيدك ممدودة لو التوت رجلك؟ تحس بأصابعك طبيعي وتحركها؟ والألم يزيد بشكل مو طبيعي لو يهدأ؟»',
          },
          {
            whatEn: 'Bony vs Inflammatory joint symptoms: Morning stiffness (>30–60 min), night pain, locking/giving way, functional limitation (walking distance)',
            whatAr: 'المفاصل المزمنة: تيبس صباحي (>٣٠–٦٠ دقيقة)، ألم ليلي، انغلاق أو إفلات الركبة، مسافة المشي المتاحة',
            whyEn:
              'Pain worse at end of day + brief stiffness (<30m) = OA; mechanical locking = meniscal tear/loose body; night pain + weight loss = bone tumor/infection.',
            whyAr:
              'تيبس صباحي قصير وألم بنهاية اليوم = سوفان (OA)؛ انقفال الركبة = تمزق غضروف؛ ألم ليلي موقظ = ورم أو إنتان عظمي.',
            howEn:
              '"Does your knee ever lock or suddenly give way? How long do your joints feel stiff in the morning, and does pain wake you from sleep?"',
            howAr:
              '«المفصل يقفّل فجأة أو تحسه يخونك بالمشي؟ شكد يبقى متيبس الصبح؟ وهل الألم يكعدك من النوم بالليل؟»',
          },
        ],
      },
      {
        id: 'surg-preop',
        headingEn: '4. Past History (Past Medical + Past Surgical History)',
        headingAr: '٤. السوابق المرضية والجراحية (Past Medical & Past Surgical History)',
        rows: [
          {
            whatEn: 'PMH (DM, HTN, IHD, Asthma/COPD, Jaundice, bleeding disorders) + PSH (prior abdominal scars/adhesions, anesthesia complications, blood transfusions)',
            whatAr: 'السوابق المرضية (سكري، ضغط، قلب، ربو، يرقان، نزف) + السوابق الجراحية (العمليات والالتصاقات، مشاكل التخدير، ونقل الدم)',
            whyEn:
              'Prior laparotomy scars indicate adhesive bowel obstruction risk; anesthesia issues & comorbidities determine ASA surgical risk.',
            whyAr:
              'ندبات عمليات البطن السابقة تفسّر انسداد الأمعاء بالالتصاقات، ومشاكل التخدير والأمراض المزمنة تحدد خطورة العملية.',
            howEn:
              '"Do you have any chronic medical illnesses like diabetes or high pressure? Have you had any previous operations, anesthesia problems, or blood transfusions?"',
            howAr:
              '«عندك أمراض مزمنة مثل الضغط أو السكري أو القلب؟ مسوي عمليات جراحية قبل أو صارت مشكلة بالتخدير أو نقل دم؟»',
          },
        ],
      },
      {
        id: 'surg-drugs-social',
        headingEn: '5. Drug/Allergy (NPO & Anticoagulants), Family, Social History & ICE',
        headingAr: '٥. الأدوية والحساسية (الصيام والمميعات)، العائلية والاجتماعية و ICE',
        rows: [
          {
            whatEn: 'Last meal/drink (NPO hours), Anticoagulants/Aspirin/Steroids/Insulin, Allergies; Family malignancy/anesthesia issues; Smoking & ICE',
            whatAr: 'ساعة آخر طعام وشراب (NPO)، المميعات والأسبرين والكورتيزون والأنسولين، الحساسية، القصة العائلية، التدخين وتصور المريض ICE',
            whyEn:
              'Mandatory for safe anesthesia induction (aspiration risk), stopping antiplatelets/anticoagulants pre-op, and checking malignant hyperthermia family history.',
            whyAr:
              'ضروري لمنع الاستنشاق أثناء التخدير، وضبط إيقاف مسيلات الدم قبل العملية، وتحري حساسية التخدير العائلية.',
            howEn:
              '"When was the last time you ate or drank anything? Do you take blood thinners or steroids, and are you allergic to any medicine?"',
            howAr:
              '«شوكت آخر مرة أكلت أو شربت مي؟ تاخذ مسيلات دم مثل أسبرين أو وارفارين أو كورتيزون؟ وعندك حساسية من أي علاج؟»',
          },
        ],
      },
      {
        id: 'surg-ros',
        headingEn: '6. Systemic Review (ROS) & Pre-Op Summary',
        headingAr: '٦. مراجعة الأجهزة والخلاصة الجراحية (Systemic Review & Summary)',
        rows: [
          {
            whatEn: 'Cardiorespiratory effort tolerance (stairs), urinary/GI negatives, fever/weight loss + crisp surgical summary & NPO readiness',
            whatAr: 'فحص تحمل الجهد القلبي التنفسي (الدرج)، نفي الأعراض البولية والهضمية والحرارة ونقص الوزن + الخلاصة الجراحية وحالة الصيام',
            whyEn:
              'Effort tolerance guides anesthesia clearance; ROS prevents missing hidden malignancy (weight loss) or urological mimic.',
            whyAr:
              'تقييم تحمل الجهد يحدد الجاهزية للتخدير، ونفي الأجهزة يكشف أي ورم خفي أو سبب بولي مشابه.',
            howEn:
              '"Can you walk up a flight of stairs without chest pain or breathlessness? Have you noticed unexplained weight loss, fever, or urinary trouble?"',
            howAr:
              '«تگدر تصعد درج بدون تعب أو كتمة نفس؟ صار وياك نقص وزن غير مبرر أو حرارة أو حرقة بالبول؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Greet, clarify role, consent, and quickly verify hemodynamic stability before detailed questioning',
      'Characterize pain (SOCRATES) or swelling (site, size change, pain, reducibility, cough impulse)',
      'Screen obstruction/ischemia/perforation red flags (bilious/feculent vomit, absolute constipation, PR bleed)',
      'For Orthopedics: establish exact trauma mechanism, neurovascular symptoms (numbness/coldness), and Compartment red flags',
      'Ask Past Medical & Past Surgical History (previous abdominal scars/adhesions, anesthesia problems)',
      'Verify Last Meal / Last Drink time (NPO status), Anticoagulant / Steroid / Diabetes medications & Allergies',
      'Ask Family/Social History, baseline exercise tolerance (stairs), ICE & ROS before presenting summary',
    ],
    checklistAr: [
      'التحية، التعريف، أخذ الموافقة والتأكد أولاً أن حالة المريض مستقرة لأخذ القصة',
      'تفصيل الألم (SOCRATES) أو الكتلة (البداية، التغير، القابلية للرد، السعال)',
      'نفي علامات الخطر الجراحية (قيء مستمر، انقطاع غازات، نزف هضمي، حرارة)',
      'في العظام: تحديد آلية الحادث بدقة، التنميل/برودة الطرف، وأعراض متلازمة المقصورة',
      'سؤال السوابق المرضية والجراحية (عمليات بطن سابقة تسبب التصاقات) ومشاكل التخدير',
      'توثيق ساعة آخر طعام وشراب (NPO) وأدوية السيولة والكورتيزون والسكري والحساسية',
      'استكمال القصة العائلية والاجتماعية وتحمل الجهد ومراجعة الأجهزة ثم إلقاء الخلاصة',
    ],
  },
  {
    id: 'obgyn',
    nameEn: 'Obstetrics & Gynecology (Ten Teachers 21st & Williams 26th)',
    nameAr: 'النسائية والتوليد (Ten Teachers 21st & Williams 26th)',
    sourceEn: 'Obstetrics & Gynaecology by Ten Teachers (21st ed) & Williams Obstetrics (26th ed)',
    sourceAr: 'مرجع Ten Teachers (الطبعة ٢١) و Williams Obstetrics (الطبعة ٢٦)',
    overviewEn:
      'Follows strict clinical sequence: 1. Biodata & Chief Complaint (incl. GTPAL & LMP) -> 2. Present Illness / Current Pregnancy & Red Flags -> 3. Past Obstetric, Menstrual, Medical & Surgical History -> 4. Drugs/Allergies, Family & Social History + ICE -> 5. Systemic Review & Summary.',
    overviewAr:
      'تلتزم القصة بالتسلسل السريري الدقيق: ١. البيانات الشخصية والشكوى الرئيسية (والمعادلة التوليدية وآخر دورة) ← ٢. تاريخ المرض أو الحمل الحالي وعلامات الخطر ← ٣. السوابق التوليدية والطمثية والمرضية والجراحية ← ٤. الأدوية والحساسية والعائلة والاجتماعي و ICE ← ٥. مراجعة الأجهزة والخلاصة.',
    sections: [
      {
        id: 'ob-biodata-cc',
        headingEn: '1. Personal Data, Chief Complaint & Obstetric Formula (GTPAL / LMP / EDD)',
        headingAr: '١. البيانات الشخصية والشكوى الرئيسية والمعادلة التوليدية (G/P و LMP)',
        rows: [
          {
            whatEn: 'Name, Age, Married/Occupation, Chief Complaint + Duration; Gravida/Para (GTPAL), 1st day of LMP, cycle regularity, early 1st-trimester CRL scan',
            whatAr: 'الاسم، العمر، الحالة الزوجية، الشكوى الرئيسية والمدة؛ عدد الأحمال والولادات والإسقاطات والأحياء (GTPAL)؛ أول يوم من آخر دورة (LMP) وأول سونار بالثلث الأول',
            whyEn:
              'Naegele’s rule (LMP + 7 days − 3 months) estimates EDD; 1st-trimester ultrasound (CRL) is the gold-standard dating if cycles irregular.',
            whyAr:
              'قاعدة نيغل تحدد الولادة المتوقعة، وسونار الثلث الأول (CRL) هو الأدق لتحديد عمر الحمل إذا كانت الدورة غير منتظمة.',
            howEn:
              '"Assalamu Alaikum. How many times have you been pregnant in total, including miscarriages? When was the first day of your last menstrual period, and what brought you today?"',
            howAr:
              '«السلام عليكم، شلون صارت الشكوى اليوم ومن شوكت؟ وكم مرة صار عندج حمل بالحياة (مع الإجهاضات لا سمح الله)؟ شوكت جان أول يوم لآخر دورة شهرية وهل جانت منتظمة؟»',
          },
        ],
      },
      {
        id: 'ob-current-preg',
        headingEn: '2. History of Present Illness / Current Pregnancy & Red Flags (APH, PET, PROM)',
        headingAr: '٢. تاريخ المرض الحالي / متابعة الحمل الحالي وعلامات الخطر التوليدية',
        rows: [
          {
            whatEn:
              'Onset & progression of complaint; Fetal movements, Vaginal bleeding (painful vs painless), Fluid gush (PROM), Headache/Visual blurring/Epigastric pain (Severe Preeclampsia), Dysuria, Glucose/Rh status',
            whatAr:
              'بداية وتطور الشكوى؛ حركات الجنين، نزف مهبلي (مع ألم أو بدونه)، نزول ماء الرأس، صداع/غشاوة نظر/ألم رأس المعدة (تسمم الحمل)، التهابات بولية، السكر وفصيلة Rh',
            whyEn:
              'Painless bright red bleeding = Placenta Previa; painful woody uterus = Abruption; headache + RUQ pain = Severe Preeclampsia/HELLP; Rh− requires Anti-D.',
            whyAr:
              'النزف غير المؤلم يوجّه للمشيمة المتقدمة؛ المؤلم مع تقلص للانفصال؛ والصداع وزغللة العين لتسمم الحمل الشديد؛ وفصيلة الدم السالبة تستوجب Anti-D.',
            howEn:
              '"Is the baby moving well today? Have you had any vaginal bleeding, watery fluid leaking, severe headaches, blurred vision, or upper tummy pain?"',
            howAr:
              '«حركة الطفل طبيعية وزينة اليوم؟ نزل عليج دم أو مي؟ حسّيتي بصداع قوي، غواش بالعين، أو ألم بأعلى البطن؟»',
          },
        ],
      },
      {
        id: 'ob-past-obs-gyn',
        headingEn: '3. Past History (Past Obstetric, Menstrual, Medical & Surgical History)',
        headingAr: '٣. السوابق (التوليدية، الطمثية، المرضية، والجراحية)',
        rows: [
          {
            whatEn:
              'Prior deliveries (year, gestation, NVD vs CS indications, birth weight, PPH/PET); Menarche, cycle length, clots, IMB/PCB; Pap smear & contraception; Chronic DM/HTN/VTE & prior surgeries',
            whatAr:
              'الولادات السابقة بالتسلسل (السنة، طبيعية أم قيصرية وسببها، الوزن، نزف أو تسمم سابق)؛ سن البلوغ، انتظام الدورة وغزارتها، نزف بين الدورات أو بعد الجماع؛ مسحة عنق الرحم ومنع الحمل؛ الضغط/السكري/التخثرات والعمليات السابقة',
            whyEn:
              'Previous CS increases Placenta Accreta/Previa/scar rupture risk; postcoital bleeding (PCB) mandates ruling out cervical pathology; PMB = endometrial CA until excluded.',
            whyAr:
              'القيصرية السابقة ترفع خطر انغراس المشيمة وتمزق الرحم؛ النزف بعد الجماع يتطلب فحص عنق الرحم؛ ونزف ما بعد سن اليأس يستوجب نفي سرطان بطانة الرحم.',
            howEn:
              '"If you had any previous C-sections, do you know why? Are your periods regular or heavy with clots, when was your last Pap smear, and do you have diabetes, high pressure, or prior operations?"',
            howAr:
              '«إذا عندج ولادة قيصرية سابقة، شنو جان سببها؟ الدورة طبيعية لو غزيرة وياها خثر أو نزف بين الدورات؟ ومسوية مسحة عنق رحم قبل؟ وعندج ضغط أو سكري أو عمليات سابقة؟»',
          },
        ],
      },
      {
        id: 'ob-drugs-fam-soc',
        headingEn: '4. Drug & Allergy History, Family History, Social History & ICE',
        headingAr: '٤. الأدوية والحساسية، التاريخ العائلي والاجتماعي وتصوّر المريضة (ICE)',
        rows: [
          {
            whatEn:
              'Folic acid, Iron, Calcium, Aspirin, Antihypertensives/Insulin, teratogenic drugs avoided, Anti-D prophylaxis, Allergies; Family PET/twins/DM/VTE/breast & ovarian CA; Home support & ICE',
            whatAr:
              'الفوليك أسيد، الحديد، الأسبرين، خافضات الضغط الآمنة والأنسولين، إبرة Anti-D، الحساسية الدوائية؛ أمراض العائلة (ضغط/سكري/توائم/تجلطات/أورام الثدي والمبيض)؛ الدعم الأسري ومخاوف الأم (ICE)',
            whyEn:
              'Ensures teratogen safety (avoid ACEi/Warfarin/Valproate), screens familial preeclampsia/BRCA/thrombophilia risk, and addresses maternal anxiety.',
            whyAr:
              'يؤمّن سلامة الجنين من الأدوية الماسخة، ويكشف الخطورة العائلية لتسمم الحمل والتجلطات والأورام، ويطمئن الأم.',
            howEn:
              '"What pregnancy vitamins or medications are you taking, and do you have any drug allergies? Does anyone in your family have blood pressure, diabetes, twins, or clotting problems?"',
            howAr:
              '«شنو الفيتامينات أو الأدوية الي تاخذيها حالياً وهل عندج حساسية من أي علاج؟ أكو بالعائلة تسمم حمل، ضغط، سكري، أو تجلطات؟ وشنو أكثر شي مقلقج حالياً؟»',
          },
        ],
      },
      {
        id: 'ob-ros',
        headingEn: '5. Systemic Review (ROS) & Obstetric/Gynecologic Summary',
        headingAr: '٥. مراجعة بقية الأجهزة والخلاصة التوليدية والنسائية',
        rows: [
          {
            whatEn:
              'Cardiorespiratory dyspnea/calf pain (DVT/PE), urinary frequency/dysuria, GI nausea/epigastric pain, thyroid/weight changes + structured summary',
            whatAr:
              'فحص الكتمة وألم ربلة الساق (تجلطات)، الأعراض البولية، الغثيان والألم الشرسوفي، والغدة + خلاصة منظمة تشمل العمر الحملي والتشخيص المرجح',
            whyEn:
              'Pregnancy is hypercoagulable (PE/DVT vigilance); UTIs trigger preterm labor; thyroid disease alters pregnancy outcomes.',
            whyAr:
              'الحمل حالة فرط تخثر تستدعي نفي DVT/PE، والالتهاب البولي يحرض الولادة المبكرة.',
            howEn:
              '"To finish up: have you noticed any calf swelling or pain, shortness of breath, urinary burning, or sudden fever?"',
            howAr:
              '«وختاماً حتى نطمئن: صار عندج ورم أو ألم بالساق، كتمة نفس، حرقة بالبول، أو حرارة؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Ensure privacy, chaperone awareness, empathetic tone, and informed verbal consent',
      'Calculate accurate Gravidity & Parity (GTPAL) + Chief Complaint & gestational weeks',
      'Verify LMP, cycle regularity, and earliest dating Ultrasound scan (EDD)',
      'Screen Obstetric Red Flags: fetal movement count, bleeding, leaking liquor, headache/vision/RUQ pain (PET)',
      'Detail Past Obstetric History (year, gestation, mode of delivery & CS indication, birth weight, PPH/PET) + Gynecologic/Medical/Surgical history',
      'Document Medications (Folate, Iron, Anti-D, antihypertensives), Allergies & Family/Social history + ICE',
      'Complete Systemic Review (VTE/urinary/thyroid) & deliver crisp summary + urgent plan',
    ],
    checklistAr: [
      'تأمين الخصوصية، الأسلوب المتعاطف المهني، وأخذ الموافقة قبل الأسئلة',
      'حساب المعادلة التوليدية (Gravida / Para) والعمر الحملي والشكوى الرئيسية بدقة',
      'التحقق من تاريخ آخر دورة (LMP) وانتظامها وأول سونار لتحديد موعد الولادة (EDD)',
      'السؤال عن أعراض الخطر: حركة الجنين، النزف، نزول ماء الرأس، وصداع/زغللة/ألم معدة (تسمم الحمل)',
      'تفصيل الولادات السابقة وسبب القيصرية، مع السوابق النسائية والمرضية والجراحية',
      'توثيق الأدوية (الفوليك، الحديد، Anti-D، ضغط الحمل) والحساسية والعائلية والاجتماعية و ICE',
      'مراجعة سريعة للأجهزة (تجلطات/بولية/غدة) ثم إلقاء الخلاصة النهائية',
    ],
  },
  {
    id: 'pediatrics',
    nameEn: 'Pediatrics (Nelson 22nd Ed.)',
    nameAr: 'طب الأطفال (حسب مرجع Nelson 22nd Ed.)',
    sourceEn: 'Nelson Textbook of Pediatrics (22nd ed) & Iraqi EPI Guidelines',
    sourceAr: 'مرجع Nelson Textbook of Pediatrics (الطبعة ٢٢) وجدول اللقاحات العراقي',
    overviewEn:
      'Follows strict Pediatric clinical sequence: 1. Biodata (Child + Informant) & Chief Complaint -> 2. Present Illness & Red Flags -> 3. Past Medical/Surgical, Perinatal (Pregnancy/Birth/NICU), Feeding, EPI Immunization & Developmental Milestones -> 4. Drugs/Allergies, Family (Consanguinity!) & Social History -> 5. Systemic Review & Summary.',
    overviewAr:
      'تلتزم القصة بالتسلسل السريري للأطفال: ١. البيانات الشخصية (الطفل والمُخبِر) والشكوى ← ٢. تاريخ المرض الحالي وعلامات الخطر ← ٣. السوابق المرضية والجراحية، الحمل والولادة والحاضنة، التغذية، جدول اللقاحات EPI، ومعالم التطور ← ٤. الأدوية والحساسية، القصة العائلية (صلة القرابة!) والاجتماعية ← ٥. مراجعة الأجهزة والخلاصة.',
    sections: [
      {
        id: 'peds-biodata-cc',
        headingEn: '1. Personal Data (Child + Informant) & Chief Complaint (CC)',
        headingAr: '١. البيانات الشخصية (الطفل وهوية المُخبِر) والشكوى الرئيسية والمدة',
        rows: [
          {
            whatEn: 'Child Name, Exact Age (days/months/years), Sex, Residence, Admission date, Informant relationship/reliability + Main complaint & exact duration',
            whatAr: 'اسم الطفل وعمره بدقة (أيام/أشهر/سنوات)، الجنس، السكن، تاريخ الدخول، هوية المُخبِر (الأم/الأب) + الشكوى الرئيسية والمدة بدقة',
            whyEn:
              'Age in days/months narrows differential sharply (neonatal sepsis vs infantile colic vs bronchiolitis), and informant reliability validates accuracy.',
            whyAr:
              'العمر الدقيق يغيّر التشخيص جذرياً (إنتان حديثي الولادة مقابل التهاب القصيبات)، ومعرفة المخبر تثبت دقة المعلومات.',
            howEn:
              '"Hello mother/father, I am the doctor. What is your child’s name and exact age? What worried you most today and since when?"',
            howAr:
              '«أهلاً أم فلان، شنو اسم الطفل وعمره بالضبط؟ شنو أكثر عرض مخوفكم اليوم ومن شوكت بدأ؟»',
          },
        ],
      },
      {
        id: 'peds-hpi',
        headingEn: '2. History of Present Illness (Present History & Pediatric Red Flags)',
        headingAr: '٢. تاريخ المرض الحالي وعلامات الخطر (الإماهة، النشاط، الحرارة، التنفس، الاختلاج)',
        rows: [
          {
            whatEn: 'Onset/progression + feeding tolerance, wet diapers count/urine output, activity vs lethargy/irritability, fever, vomiting (clear vs bilious), diarrhea, cough/grunting, rash, seizures',
            whatAr: 'بداية وتطور العرض + تقبّل الرضاعة والأكل، عدد الحفاضات المبللة، النشاط مقابل الخمول، الحرارة، القيء (وهل هو صفراوي)، الإسهال، السعال والأنين، الطفح، والاختلاج',
            whyEn:
              'Reduced wet diapers (<3–4/day) + sunken eyes + lethargy quantify dehydration severity (WHO Plans A/B/C) and urgent sepsis.',
            whyAr:
              'قلة الحفاضات المبللة والخمول تحدد درجة الجفاف (خطط A/B/C) وتميّز الطفل الحرج المصاب بإنتان دموي عن الحالة البسيطة.',
            howEn:
              '"Is he still feeding or drinking well, and how many wet diapers has he had today? Is he playful or unusually sleepy, with any fever, vomiting, or breathing difficulty?"',
            howAr:
              '«دايرضع ويشرب طبيعي، وشكد عدد الحفاضات المبللة باليوم؟ نشط لو خامل ودايخ؟ وصار عنده حرارة، قيء، إسهال، أو ضيق بالتنفس؟»',
          },
        ],
      },
      {
        id: 'peds-past-perinatal-dev',
        headingEn: '3. Past History (PMH/PSH, Perinatal/NICU, Feeding, EPI Vaccines & Development)',
        headingAr: '٣. السوابق (المرضية والجراحية، الحمل والولادة والخداج، التغذية، اللقاحات EPI والتطور)',
        rows: [
          {
            whatEn:
              'PMH/PSH; Maternal pregnancy (GDM/PET), Term vs Preterm, NVD vs CS, Birth weight, immediate cry or NICU/jaundice; Breast/formula/weaning; EPI vaccine card; 4 Developmental milestones (Gross/Fine/Speech/Social)',
            whatAr:
              'السوابق المرضية والجراحية؛ حمل الأم (ضغط/سكري)، الولادة (تمام أم خديج)، وزن الولادة، البكاء الفوري أم حاضنة/بوصفار؛ الرضاعة والأكل؛ كارت لقاحات EPI؛ ومجالات التطور الأربعة (حركي كبير، دقيق، نطق، اجتماعي)',
            whyEn:
              'Prematurity/NICU drives RDS & neurodevelopmental risk; <24h jaundice signals G6PD/hemolysis; EPI card & 4 milestone domains detect preventable illness or developmental delay early.',
            whyAr:
              'الخداج والحاضنة يفسران مشاكل التنفس والتطور، ويرقان أول ٢٤ ساعة يوجه لـ G6PD، وكارت اللقاحات ومعالم التطور تكشف التأخر أو نقص المناعة باكراً.',
            howEn:
              '"Was he born full-term, what was his birth weight, and did he need incubator care? How is he fed, are his EPI vaccines complete up to date, and when did he sit, walk, and talk?"',
            howAr:
              '«انولد بوقته لو خديج وشكد جان وزنه وبجى رأساً لو احتاج حاضنة/بوصفار؟ شنو نوع رضاعته وأكله؟ وكارت اللقاحات كامل؟ وبياش عمر كعد ومشى وحجى؟»',
          },
        ],
      },
      {
        id: 'peds-drugs-fam-soc',
        headingEn: '4. Drug & Allergy History, Family History (Consanguinity!), Social & Parental ICE',
        headingAr: '٤. الأدوية والحساسية، القصة العائلية (صلة القرابة!)، الاجتماعية ومخاوف الأهل ICE',
        rows: [
          {
            whatEn:
              'Recent antipyretics/antibiotics (weight-based dosing), Vitamin D, Allergies (drug/food); Parental consanguinity (1st-degree cousins?), siblings health, genetic blood disorders (Thalassemia/G6PD), sick contacts; Home sanitation/smoking & parental ICE',
            whatAr:
              'الأدوية المعطاة (خافض حرارة/مضاد مع التحقق من الجرعة للوزن)، فيتامين D، الحساسية؛ صلة قرابة الوالدين، صحة الإخوة، أمراض الدم الوراثية (ثلاسيميا/G6PD)، المخالطون؛ السكن والتدخين السلبي ومخاوف الأهل ICE',
            whyEn:
              'Consanguinity strongly increases autosomal recessive diseases (Thalassemia, IEM); wrong weight-dosing causes toxicity or treatment failure.',
            whyAr:
              'صلة القرابة ترفع احتمال الأمراض الوراثية المتنحية بالمنطقة كالثلاسيميا، وضبط جرعة الدواء بالوزن أساسي عند الأطفال.',
            howEn:
              '"Did you give any fever medicine or antibiotics at home, and does the child have any allergies? Are the parents related, are siblings healthy, and has anyone sick been around?"',
            howAr:
              '«انطيتوه علاج بالبيت وشكد الجرعة وهل عنده حساسية؟ هل أكو صلة قرابة بين الأم والأب؟ الإخوة بصحة جيدة لو أكو نفس الحالة أو مريض بالبيت؟»',
          },
        ],
      },
      {
        id: 'peds-ros',
        headingEn: '5. Systemic Review (ROS) & Pediatric Summary',
        headingAr: '٥. مراجعة بقية الأجهزة والخلاصة الطبية للأطفال',
        rows: [
          {
            whatEn:
              'Brief check of GI/GU/CVS/Resp/Neuro negatives + child growth trajectory + crisp presentation summary (Age, Informant, Key positives, Provisional Dx, Stat workup)',
            whatAr:
              'نفي سريع لأعراض بقية الأجهزة (هضمية/بولية/تنفسية/عصبية) ومراقبة زيادة الوزن والنمو + خلاصة مرتبة للممتحن',
            whyEn:
              'Catches occult urinary infection, congenital heart murmur cues (feeding fatigue/sweating), or failure to thrive.',
            whyAr:
              'يكشف التهاب المجاري البولية الخفي أو تعرق الرضاعة القلبي أو فشل النمو.',
            howEn:
              '"Briefly, has there been any foul-smelling urine, sweating during feeding, ear tugging, or noticeable weight loss?"',
            howAr:
              '«وبصورة سريعة: هل لاحظتوا تغير برائحة الإدرار، تعرق زايد بالرضاعة، شد الأذن، أو ضعف بزيادة الوزن؟»',
          },
        ],
      },
    ],
    checklistEn: [
      'Engage both parent and child warmly; verify exact age (days/months/years), Informant reliability & Chief Complaint',
      'Complete Present History + hydration/red flags (feeding, wet diapers, activity/lethargy, fever, vomiting, rash)',
      'Take Past Medical/Surgical, Antenatal, Birth & NICU history (gestation, birth weight, cry, neonatal jaundice)',
      'Detail Feeding History (exclusive breast vs formula dilution/volume, weaning at 6m, Vitamin D)',
      'Check Immunization Card against Iraqi EPI schedule & screen 4 Developmental Milestone domains',
      'Verify Drugs (weight-based dosing), Allergies, Family Consanguinity & sick contacts + Social/Parental ICE',
      'Complete Systemic Review negatives & deliver crisp Pediatric summary + urgent management',
    ],
    checklistAr: [
      'كسب ود الطفل والأهل والتحقق من عمر الطفل بدقة (بالأيام/الأشهر) وهوية المُخبِر والشكوى الرئيسية',
      'تفصيل تاريخ المرض الحالي وعلامات الخطر (الرضاعة، عدد الحفاضات المبللة، الخمول، الحرارة، القيء)',
      'أخذ السوابق المرضية والجراحية مع الحمل والولادة وفترة الوليد (التمام/الخداج، الوزن، البكاء، الحاضنة، اليرقان)',
      'قصة التغذية (الرضاعة الطبيعية، الحليب الصناعي بالكمية الصحيحة، الأكل التكميلي، فيتامين D)',
      'مراجعة كارت اللقاحات EPI ومعالم التطور الأربعة حسب العمر',
      'الأدوية (حسب الوزن)، الحساسية، صلة القرابة العائلية والأمراض الوراثية أو المخالطة + الاجتماعي و ICE',
      'مراجعة سريعة لبقية الأجهزة ثم إلقاء الخلاصة النهائية',
    ],
  },
];

interface DynamicHistoryGuide {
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
    rows: HistoryQuestionRow[];
  }>;
  checklistEn: string[];
  checklistAr: string[];
  redFlagsEn: string[];
  redFlagsAr: string[];
  examFocusEn: string[];
  examFocusAr: string[];
}

const OSCE_HISTORY_CACHE_KEY = 'eha_osce_history_cache_v1';
const QUICK_DISEASE_CHIPS = [
  'Chest Pain / ACS',
  'Acute Appendicitis',
  'Preeclampsia',
  'Jaundice',
  'Asthma / COPD',
  'Febrile Seizure',
  'DKA',
  'Upper GI Bleed',
  'Fracture & Compartment',
  'Stroke / TIA',
  'UTI / Pyelonephritis',
  'Rheumatoid Arthritis',
];

function loadCachedGuide(query: string): DynamicHistoryGuide | null {
  try {
    const raw = localStorage.getItem(OSCE_HISTORY_CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, DynamicHistoryGuide>;
    return map[query.trim().toLowerCase()] || null;
  } catch {
    return null;
  }
}

function saveCachedGuide(query: string, guide: DynamicHistoryGuide) {
  try {
    const raw = localStorage.getItem(OSCE_HISTORY_CACHE_KEY);
    const map: Record<string, DynamicHistoryGuide> = raw ? JSON.parse(raw) : {};
    map[query.trim().toLowerCase()] = guide;
    const keys = Object.keys(map);
    if (keys.length > 25) {
      delete map[keys[0]];
    }
    localStorage.setItem(OSCE_HISTORY_CACHE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

function normalizeGuide(raw: unknown): DynamicHistoryGuide | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  const sectionsRaw = Array.isArray(g.sections) ? g.sections : [];
  const sections = sectionsRaw
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s) => ({
      headingEn: String(s.headingEn || ''),
      headingAr: String(s.headingAr || s.headingEn || ''),
      rows: Array.isArray(s.rows)
        ? s.rows
            .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
            .map((r) => ({
              whatEn: String(r.whatEn || ''),
              whatAr: String(r.whatAr || r.whatEn || ''),
              whyEn: String(r.whyEn || ''),
              whyAr: String(r.whyAr || r.whyEn || ''),
              howEn: String(r.howEn || ''),
              howAr: String(r.howAr || r.howEn || ''),
            }))
        : [],
    }))
    .filter((s) => s.rows.length > 0);
  if (sections.length === 0) return null;
  const toStrArray = (v: unknown) =>
    Array.isArray(v) ? v.map((x) => String(x || '').trim()).filter(Boolean) : [];
  return {
    diseaseTitleEn: String(g.diseaseTitleEn || ''),
    diseaseTitleAr: String(g.diseaseTitleAr || g.diseaseTitleEn || ''),
    disciplineLabelEn: String(g.disciplineLabelEn || 'Clinical OSCE Station'),
    disciplineLabelAr: String(g.disciplineLabelAr || 'محطة هستري سريرية'),
    textbookSourceEn: String(g.textbookSourceEn || 'Macleod 15th / Davidson 24th / Bailey & Love 28th / Ten Teachers / Nelson 22nd'),
    textbookSourceAr: String(g.textbookSourceAr || 'المصادر الطبية المعتمدة أحدث إصدار'),
    overviewEn: String(g.overviewEn || ''),
    overviewAr: String(g.overviewAr || g.overviewEn || ''),
    sections,
    checklistEn: toStrArray(g.checklistEn),
    checklistAr: toStrArray(g.checklistAr),
    redFlagsEn: toStrArray(g.redFlagsEn),
    redFlagsAr: toStrArray(g.redFlagsAr),
    examFocusEn: toStrArray(g.examFocusEn),
    examFocusAr: toStrArray(g.examFocusAr),
  };
}

interface OsceTakingHistoryPanelProps {
  isEn: boolean;
}

const OFFLINE_DRAFT_KEY = 'eha_offline_taking_history_draft_v1';
const OFFLINE_CASE_FILL_KEY = 'eha_offline_taking_history_fill_v1';

export function OsceTakingHistoryPanel({isEn}: OsceTakingHistoryPanelProps) {
  const [panelView, setPanelView] = useState<'joker' | 'disciplines'>('joker');
  const [jokerBranch, setJokerBranch] = useState<JokerBranchMode>('all');
  const [jokerLang, setJokerLang] = useState<'ar' | 'en'>(isEn ? 'en' : 'ar');
  const [copiedBlockId, setCopiedBlockId] = useState<string | null>(null);
  const [showQuickFiller, setShowQuickFiller] = useState(false);
  const [patientFill, setPatientFill] = useState<PatientCaseFill>(() => {
    try {
      const saved = localStorage.getItem(OFFLINE_CASE_FILL_KEY);
      return saved ? {...EMPTY_PATIENT_FILL, ...(JSON.parse(saved) as Partial<PatientCaseFill>)} : EMPTY_PATIENT_FILL;
    } catch {
      return EMPTY_PATIENT_FILL;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_CASE_FILL_KEY, JSON.stringify(patientFill));
    } catch {
      // ignore storage quota
    }
  }, [patientFill]);

  const [historyNote, setHistoryNote] = useState<string>(() => {
    try {
      return localStorage.getItem(OFFLINE_DRAFT_KEY) || '';
    } catch {
      return '';
    }
  });
  const [autoCorrectEnabled, setAutoCorrectEnabled] = useState(true);
  const [correctionLog, setCorrectionLog] = useState<AutoCorrectionChange[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_DRAFT_KEY, historyNote);
    } catch {
      // ignore storage quota
    }
  }, [historyNote]);

  const activeWordFragment = useMemo(() => {
    const trimmedRight = historyNote.slice(-32);
    const match = trimmedRight.match(/([^\s.,;:!?()[\]/،؛؟\n]{2,})$/);
    return match ? match[1] : '';
  }, [historyNote]);

  const offlineSuggestions = useMemo(
    () => findOfflineMedicalSuggestions(activeWordFragment, 6),
    [activeWordFragment]
  );

  const handleNoteChange = (nextRaw: string) => {
    if (!autoCorrectEnabled) {
      setHistoryNote(nextRaw);
      return;
    }
    const {text, changes} = autoCorrectClinicalText(nextRaw, {liveMode: true});
    setHistoryNote(text);
    if (changes.length > 0) {
      setCorrectionLog((prev) => [...changes, ...prev].slice(0, 12));
    }
  };

  const handleRunFullAutoCorrect = () => {
    const {text, changes} = autoCorrectClinicalText(historyNote, {liveMode: false});
    setHistoryNote(text);
    setCorrectionLog((prev) =>
      changes.length > 0 ? [...changes, ...prev].slice(0, 12) : prev
    );
  };

  const handleApplySuggestion = (canonical: string) => {
    if (!activeWordFragment) return;
    const idx = historyNote.lastIndexOf(activeWordFragment);
    if (idx === -1) return;
    const updated =
      historyNote.slice(0, idx) + canonical + ' ' + historyNote.slice(idx + activeWordFragment.length);
    setHistoryNote(updated);
  };

  const copyTextWithFeedback = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBlockId(id);
      window.setTimeout(() => setCopiedBlockId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const getRenderedUniversalParagraphs = () =>
    UNIVERSAL_4BRANCH_JOKER_PARAGRAPHS.map((p) => ({
      block: p,
      text: renderBranchJokerParagraph(p, jokerBranch, jokerLang, patientFill),
    }));

  const getRenderedFocusedParagraphs = () =>
    FOCUSED_HISTORY_JOKER_PARAGRAPHS.map((p) => ({
      block: p,
      text: renderBranchJokerParagraph(p, jokerBranch, jokerLang, patientFill),
    }));

  const loadJokerIntoEditor = (mode: 'full' | 'focused') => {
    const rendered =
      mode === 'focused' ? getRenderedFocusedParagraphs() : getRenderedUniversalParagraphs();
    const body = rendered.map((item) => item.text).join('\n\n');
    setHistoryNote(body);
  };

  const downloadOfflineNote = () => {
    const universalText = getRenderedUniversalParagraphs().map(
      ({block, text}) => `${jokerLang === 'en' ? block.titleEn : block.titleAr}\n${text}`
    );
    const focusedText = getRenderedFocusedParagraphs().map(
      ({block, text}) => `${jokerLang === 'en' ? block.titleEn : block.titleAr}\n${text}`
    );
    const fallbackText = [
      ...universalText,
      '\n--- Focused History Joker ---\n',
      ...focusedText,
    ].join('\n\n');
    const content = historyNote.trim() || fallbackText;
    const blob = new Blob(['\uFEFF' + content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EHA_Taking_History_${jokerBranch}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const [selectedDiscipline, setSelectedDiscipline] = useState<HistoryDisciplineId>('medicine');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchLabel, setActiveSearchLabel] = useState('');
  const [customGuide, setCustomGuide] = useState<DynamicHistoryGuide | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const template = useMemo(
    () => HISTORY_TEMPLATES.find((t) => t.id === selectedDiscipline) || HISTORY_TEMPLATES[0],
    [selectedDiscipline]
  );

  const activePrefix = customGuide
    ? `custom-${activeSearchLabel.toLowerCase()}`
    : template.id;
  const checklist = customGuide
    ? isEn
      ? customGuide.checklistEn
      : customGuide.checklistAr
    : isEn
    ? template.checklistEn
    : template.checklistAr;
  const completedCount = checklist.filter((_, idx) => checkedItems[`${activePrefix}-${idx}`]).length;
  const pct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;

  const toggleItem = (idx: number) => {
    const key = `${activePrefix}-${idx}`;
    setCheckedItems((prev) => ({...prev, [key]: !prev[key]}));
  };

  const resetChecklist = () => {
    setCheckedItems((prev) => {
      const next = {...prev};
      checklist.forEach((_, idx) => {
        delete next[`${activePrefix}-${idx}`];
      });
      return next;
    });
  };

  const runHistorySearch = async (rawTerm: string) => {
    const q = rawTerm.trim();
    if (!q) return;
    setSearchQuery(q);
    setSearchError(null);
    const offlineFallback = findOfflineCaseGuide(q);
    const cached = loadCachedGuide(q) || offlineFallback;
    if (cached) {
      setCustomGuide(cached);
      setActiveSearchLabel(q);
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }
    }
    setIsSearching(true);
    try {
      const res = await apiFetch('/api/osce/history-taking', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({query: q, isEn}),
      });
      const data = await safeReadJson<{
        guide?: unknown;
        error?: string;
      }>(res);
      if (!res.ok || !data.guide) {
        throw new Error(data.error || (isEn ? 'Failed to generate OSCE history.' : 'تعذر تجهيز نموذج الهستري لهذا المرض.'));
      }
      const normalized = normalizeGuide(data.guide);
      if (!normalized) {
        throw new Error(isEn ? 'Invalid guide format received.' : 'استجابة غير مكتملة، يرجى المحاولة مرة أخرى.');
      }
      saveCachedGuide(q, normalized);
      setCustomGuide(normalized);
      setActiveSearchLabel(q);
    } catch (err) {
      if (!cached) {
        setSearchError(
          err instanceof Error
            ? err.message
            : isEn
            ? 'Could not generate history guide right now.'
            : 'تعذر الاتصال بالخادم — يمكنك استخدام قالب الجوكر الذي يعمل بالكامل بدون نت.'
        );
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runHistorySearch(searchQuery);
  };

  const clearCustomSearch = () => {
    setCustomGuide(null);
    setActiveSearchLabel('');
    setSearchError(null);
  };

  const categoryBadge = (cat: CorrectionCategory) => {
    if (cat === 'disease') return isEn ? 'Disease' : 'مرض';
    if (cat === 'drug') return isEn ? 'Drug' : 'علاج';
    if (cat === 'symptom') return isEn ? 'Symptom' : 'عرض';
    return isEn ? 'Word' : 'كلمة';
  };

  return (
    <div className="space-y-6">
      {/* Top Offline-Ready Mode Switcher: Joker Paragraphs (+ Focused History + Auto-Correct) vs 4-Discipline Breakdown */}
      <div className="rounded-2xl border border-[#C59B38]/60 bg-[#FCF8E8] dark:bg-[#0F172A] p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPanelView('joker')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              panelView === 'joker'
                ? 'bg-[#9E7316] text-white shadow-xs'
                : 'bg-[#FFFDF6] dark:bg-[#1E293B] border border-[#E5D9AD] dark:border-[#334155] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]'
            }`}
          >
            <Wand2 className="h-4 w-4" />
            <span>
              {isEn
                ? '4-Branch Joker Paragraphs + Focused History (100% Offline)'
                : 'قالب الجوكر الشامل (بارغرافات) + فوكس هستري (بدون نت)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPanelView('disciplines')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              panelView === 'disciplines'
                ? 'bg-[#1B5E42] text-white shadow-xs'
                : 'bg-[#FFFDF6] dark:bg-[#1E293B] border border-[#E5D9AD] dark:border-[#334155] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#1B5E42]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>
              {isEn
                ? 'Discipline Templates & Condition Search (What / Why / How)'
                : 'قوالب الأفرع الأربعة والبحث عن أي مرض'}
            </span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1B5E42] dark:text-[#6EE7B7]">
          <WifiOff className="h-3.5 w-3.5" />
          <span>
            {isEn
              ? 'Offline Ready · Clinical Auto-Correct Active'
              : 'يعمل بالكامل بدون نت · تصحيح تلقائي للأمراض والعلاج والأعراض والكلمات'}
          </span>
        </div>
      </div>

      {panelView === 'joker' && (
        <div className="space-y-6">
          {/* Universal 4-Branch Joker Header & Controls */}
          <div className="rounded-2xl border border-[#C59B38] dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  {isEn
                    ? 'Universal 4-Branch Taking History Joker Template (Paragraph Format)'
                    : 'قالب الجوكر الشامل لأخذ القصة السريرية — على شكل بارغرافات لجميع الأفرع الأربعة'}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#5C4B24] dark:text-[#CBD5E1]">
                  {isEn
                    ? 'Ready-to-deliver prose paragraphs tailored for Internal Medicine, General Surgery, OB/GYN, and Pediatrics — works 100% offline with built-in medical auto-correction.'
                    : 'بارغرافات جاهزة للإلقاء أمام الممتحن والردهة تغطي كل مواضيع الباطنية والجراحة والنسائية والأطفال، وتعمل بدون إنترنت مع محرر ذكي للتصحيح التلقائي.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJokerLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                  className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer"
                >
                  {jokerLang === 'ar' ? 'عرض القالب بالإنكليزية (EN)' : 'عرض القالب بالعربية (AR)'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void copyTextWithFeedback(
                      'all-universal',
                      getRenderedUniversalParagraphs()
                        .map(({text}) => text)
                        .join('\n\n')
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-[#825D10]"
                >
                  {copiedBlockId === 'all-universal' ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedBlockId === 'all-universal' ? 'تم النسخ' : 'نسخ البارغرافات الـ ٨'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {id: 'all', label: 'كل الأفرع الأربعة (الجوكر الكامل)'},
                  {id: 'medicine', label: 'الباطنية · Davidson 24th'},
                  {id: 'surgery', label: 'الجراحة · Bailey & Love 28th'},
                  {id: 'obgyn', label: 'النسائية · Ten Teachers 21st & Williams 26th'},
                  {id: 'pediatrics', label: 'الأطفال · Nelson 22nd'},
                ] as Array<{id: JokerBranchMode; label: string}>
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setJokerBranch(b.id)}
                  className={`rounded-lg border px-3 py-1.5 text-[11px] font-bold cursor-pointer transition-colors ${
                    jokerBranch === b.id
                      ? 'border-[#1B5E42] bg-[#1B5E42] text-white'
                      : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {/* Sequential Clinical Jump Strip (1 -> 8 + Focused) */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E5D9AD]/70 dark:border-[#334155] pt-3">
              <span className="text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24] ml-1">
                {jokerLang === 'en' ? 'Clinical Sequence:' : 'التسلسل السريري الصحيح:'}
              </span>
              {UNIVERSAL_4BRANCH_JOKER_PARAGRAPHS.map((b) => (
                <a
                  key={b.id}
                  href={`#${b.id}`}
                  className="rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2 py-0.5 text-[11px] font-semibold text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]"
                >
                  {jokerLang === 'en' ? b.shortLabelEn : b.shortLabelAr}
                </a>
              ))}
              <a
                href="#focused-joker-section"
                className="rounded-md border border-[#9E7316]/60 bg-[#9E7316]/10 px-2 py-0.5 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24]"
              >
                {jokerLang === 'en' ? '★ Focused History' : '★ فوكس هستري'}
              </a>
            </div>

            {/* Collapsible Quick Case Filler (100% Offline) */}
            <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8]/80 dark:bg-[#0F172A] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickFiller((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1B5E42] dark:text-[#6EE7B7] cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    {showQuickFiller
                      ? 'إخفاء حقول التعبئة التلقائية السريعة'
                      : 'تعبئة سريعة لبيانات المريض داخل القوالب (الاسم، العمر، الشكوى، التشخيص — بدون نت)'}
                  </span>
                </button>
                {Object.values(patientFill).some((v) => v.trim()) && (
                  <button
                    type="button"
                    onClick={() => setPatientFill(EMPTY_PATIENT_FILL)}
                    className="text-[11px] font-bold text-[#991B1B] dark:text-[#FCA5A5] underline cursor-pointer"
                  >
                    مسح الحقول
                  </button>
                )}
              </div>

              {showQuickFiller && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {(
                    [
                      {k: 'name', label: 'الاسم (Name)', ph: 'أحمد علي'},
                      {k: 'age', label: 'العمر (Age)', ph: '45'},
                      {k: 'sex', label: 'الجنس (Sex)', ph: 'male / ذكر'},
                      {k: 'occupation', label: 'المهنة (Job)', ph: 'معلم / teacher'},
                      {k: 'residence', label: 'السكن (Residence)', ph: 'بغداد'},
                      {k: 'complaint', label: 'الشكوى الرئيسية (CC)', ph: 'chest pain / ألم صدر'},
                      {k: 'duration', label: 'المدة (Duration)', ph: '3 hours / ٣ ساعات'},
                      {k: 'pmh', label: 'السوابق المرضية (PMH)', ph: 'HTN & DM / ضغط وسكري'},
                      {k: 'psh', label: 'السوابق الجراحية (PSH)', ph: 'nil / لا يوجد'},
                      {k: 'drugs', label: 'الأدوية (Drugs)', ph: 'Amlodipine 5mg, Metformin'},
                      {k: 'allergy', label: 'الحساسية (Allergy)', ph: 'NKDA / لا توجد'},
                      {k: 'diagnosis', label: 'التشخيص المرجح (Dx)', ph: 'Acute Coronary Syndrome'},
                    ] as Array<{k: keyof PatientCaseFill; label: string; ph: string}>
                  ).map((f) => (
                    <label key={f.k} className="block space-y-1">
                      <span className="block text-[10px] font-bold text-[#5C4B24] dark:text-[#94A3B8]">
                        {f.label}
                      </span>
                      <input
                        type="text"
                        dir="auto"
                        value={patientFill[f.k]}
                        onChange={(e) =>
                          setPatientFill((prev) => ({...prev, [f.k]: e.target.value}))
                        }
                        placeholder={f.ph}
                        className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#334155] bg-white dark:bg-[#1E293B] px-2.5 py-1.5 text-xs text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#1B5E42] focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sequential 1 -> 8 Ordered Joker Paragraphs (Single Vertical Progression) */}
          <div className="space-y-4">
            {getRenderedUniversalParagraphs().map(({block, text}) => {
              return (
                <article
                  id={block.id}
                  key={block.id}
                  dir={jokerLang === 'en' ? 'ltr' : 'rtl'}
                  className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-xs"
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9AD]/70 dark:border-[#334155] pb-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#9E7316] text-[11px] font-bold text-white">
                          {block.order}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                          {jokerLang === 'en' ? block.titleEn : block.titleAr}
                        </h3>
                      </div>
                      <span className="rounded-md bg-[#FCF8E8] dark:bg-[#0F172A] border border-[#E5D9AD] dark:border-[#475569] px-2 py-0.5 text-[10px] font-bold text-[#1B5E42] dark:text-[#6EE7B7]">
                        {jokerLang === 'en' ? block.branchTagEn : block.branchTagAr}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm leading-relaxed text-[#241C0B] dark:text-[#F8FAFC] whitespace-pre-line">
                      {text}
                    </p>

                    <p className="rounded-lg bg-[#FCF8E8] dark:bg-[#0F172A] border border-[#E5D9AD]/60 dark:border-[#334155] px-3 py-2 text-[11px] text-[#6B5A32] dark:text-[#94A3B8]">
                      {jokerLang === 'en' ? block.tipEn : block.tipAr}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void copyTextWithFeedback(block.id, text)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer hover:border-[#9E7316]"
                    >
                      {copiedBlockId === block.id ? (
                        <Check className="h-3 w-3 text-[#1B5E42]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedBlockId === block.id ? 'تم النسخ' : 'نسخ البارغراف'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setHistoryNote((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1B5E42]/40 bg-[#ECFDF5] dark:bg-[#064E3B]/30 px-2.5 py-1.5 text-[11px] font-bold text-[#1B5E42] dark:text-[#6EE7B7] cursor-pointer hover:border-[#1B5E42]"
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>إدراج في محرر التصحيح التلقائي</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Interactive Offline History Note Editor with Real-Time Clinical Auto-Correction */}
          <div className="rounded-2xl border-2 border-[#1B5E42]/50 dark:border-[#047857] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#1B5E42] dark:text-[#6EE7B7] flex items-center gap-2">
                  <Wand2 className="h-4 w-4" />
                  <span>
                    {isEn
                      ? 'Offline History Note Editor + Live Medical Auto-Correction'
                      : 'محرر القصة السريرية المباشر (بدون نت) + التصحيح التلقائي للكلمات والأمراض والعلاج والأعراض'}
                  </span>
                </h3>
                <p className="mt-0.5 text-[11px] sm:text-xs text-[#5C4B24] dark:text-[#94A3B8]">
                  {isEn
                    ? 'Write or paste patient notes offline — automatically corrects typos in words, disease names, drugs/treatments, and symptoms (saved locally without internet).'
                    : 'اكتب أو عدّل القصة السريرية بدون إنترنت — يصحح تلقائياً أخطاء الكلمات وأسماء الأمراض وأسماء العلاج والأدوية وأسماء الأعراض ويُحفظ تلقائياً على جهازك.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1.5 text-[11px] font-bold text-[#241C0B] dark:text-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCorrectEnabled}
                    onChange={(e) => setAutoCorrectEnabled(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#1B5E42]"
                  />
                  <span>تصحيح تلقائي أثناء الكتابة</span>
                </label>

                <button
                  type="button"
                  onClick={handleRunFullAutoCorrect}
                  disabled={!historyNote.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B5E42] hover:bg-[#144732] disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>تصحيح تلقائي شامل الآن</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => loadJokerIntoEditor('full')}
                className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer hover:border-[#9E7316]"
              >
                تحميل بارغرافات الجوكر الكاملة بالمحرر
              </button>
              <button
                type="button"
                onClick={() => loadJokerIntoEditor('focused')}
                className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] cursor-pointer hover:border-[#9E7316]"
              >
                تحميل قالب الفوكس هستري بالمحرر
              </button>
              <button
                type="button"
                onClick={downloadOfflineNote}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#241C0B] dark:text-[#F8FAFC] cursor-pointer hover:border-[#9E7316]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>حفظ وتنزيل بدون نت (TXT)</span>
              </button>
              {historyNote.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setHistoryNote('');
                    setCorrectionLog([]);
                  }}
                  className="rounded-lg border border-[#FCA5A5] px-2.5 py-1.5 text-xs font-bold text-[#991B1B] dark:text-[#FCA5A5] cursor-pointer"
                >
                  مسح المحرر
                </button>
              )}
            </div>

            <textarea
              dir="auto"
              rows={7}
              value={historyNote}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder={
                isEn
                  ? 'Type clinical history notes (e.g. patinet with apendicitis, dyspnia, fever, treated with paracetmol and ceftriaxon) — auto-correct fixes typos automatically offline!'
                  : 'اكتب هنا قصة المريض (مثال: patinet with apendicitis, dyspnia, الم شرسوفي, given paracetmol & ceftriaxon) ليتم تصحيح الكلمات والأمراض والعلاج والأعراض تلقائياً بدون نت...'
              }
              className="w-full resize-y rounded-xl border border-[#CBD5E1] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#0F172A] p-4 text-xs sm:text-sm leading-relaxed text-[#0F172A] dark:text-[#F8FAFC] focus:border-[#1B5E42] focus:outline-none"
            />

            {offlineSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#6B5A32] dark:text-[#94A3B8]">
                  إكمال تلقائي سريع (بدون نت):
                </span>
                {offlineSuggestions.map((item) => (
                  <button
                    key={item.canonical}
                    type="button"
                    onClick={() => handleApplySuggestion(item.canonical)}
                    className="rounded-md border border-[#A7F3D0] bg-[#ECFDF5] dark:bg-[#064E3B]/40 px-2 py-0.5 text-[11px] font-bold text-[#065F46] dark:text-[#6EE7B7] cursor-pointer"
                  >
                    + {item.canonical} ({categoryBadge(item.category)})
                  </button>
                ))}
              </div>
            )}

            {correctionLog.length > 0 && (
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8]/70 dark:bg-[#0F172A] p-3 space-y-2">
                <div className="text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  آخر التصحيحات التلقائية المنفذة (بدون نت):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {correctionLog.map((chg, idx) => (
                    <span
                      key={`${chg.original}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#E5D9AD] dark:border-[#475569] bg-[#FFFDF6] dark:bg-[#1E293B] px-2 py-0.5 text-[11px] text-[#241C0B] dark:text-[#F8FAFC]"
                    >
                      <span className="font-bold text-[#1B5E42] dark:text-[#6EE7B7]">
                        [{categoryBadge(chg.category)}]
                      </span>
                      <span className="line-through opacity-60">{chg.original}</span>
                      <span>→</span>
                      <span className="font-bold">{chg.corrected}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* AT THE END: Focused History Joker Template (قالب جوكر للفوكس هستري) */}
          <div
            id="focused-joker-section"
            className="rounded-2xl border-2 border-[#C59B38] dark:border-[#6B5A32] bg-gradient-to-br from-[#FFFDF6] to-[#FCF8E8] dark:from-[#1E293B] dark:to-[#0F172A] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9AD] dark:border-[#334155] pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  {isEn
                    ? 'Focused History Joker Template (End of Consultation / Rapid 4-Min OSCE)'
                    : 'وفي النهاية: قالب جوكر للفوكس هستري (Focused History — للأوسكي السريع ٤ دقائق)'}
                </h2>
                <p className="mt-0.5 text-xs text-[#5C4B24] dark:text-[#94A3B8]">
                  {isEn
                    ? 'Crisp 3-paragraph rapid delivery template tailored to your selected branch across Medicine, Surgery, OB/GYN & Pediatrics.'
                    : '٣ بارغرافات مركزة وسريعة تتكيف مع الفرع المختار أعلاه (أو لجميع الأفرع) في امتحان الفوكس هستري القصير.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  void copyTextWithFeedback(
                    'all-focused',
                    getRenderedFocusedParagraphs()
                      .map(({text}) => text)
                      .join('\n\n')
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#9E7316] px-3 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-[#825D10]"
              >
                {copiedBlockId === 'all-focused' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedBlockId === 'all-focused' ? 'تم النسخ' : 'نسخ الفوكس هستري كاملاً'}</span>
              </button>
            </div>

            <div className="space-y-3">
              {getRenderedFocusedParagraphs().map(({block: fp, text}) => {
                return (
                  <article
                    key={fp.id}
                    dir={jokerLang === 'en' ? 'ltr' : 'rtl'}
                    className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFFFF] dark:bg-[#1E293B] p-4 flex flex-col justify-between gap-2.5"
                  >
                    <div className="space-y-2">
                      <h3 className="font-display text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                        {jokerLang === 'en' ? fp.titleEn : fp.titleAr}
                      </h3>
                      <p className="text-xs sm:text-sm leading-relaxed text-[#241C0B] dark:text-[#F8FAFC]">
                        {text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyTextWithFeedback(fp.id, text)}
                      className="inline-flex items-center self-start gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-2.5 py-1 text-[11px] font-bold text-[#5C4B24] dark:text-[#CBD5E1] cursor-pointer hover:border-[#9E7316]"
                    >
                      {copiedBlockId === fp.id ? (
                        <Check className="h-3 w-3 text-[#1B5E42]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span>{copiedBlockId === fp.id ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {panelView === 'disciplines' && (
        <>
      {/* Search Any Disease or Clinical Symptom for History Taking */}
      <div className="rounded-2xl border border-[#D9A74A]/80 dark:border-[#6B5A32] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24] flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#9E7316]" />
              <span>
                {isEn
                  ? 'Instant Disease-Specific OSCE History Search (Any Condition)'
                  : 'البحث عن أي مرض أو شكوى سريرية لأخذ الهستري (Taking History)'}
              </span>
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#6B5A32] dark:text-[#94A3B8]">
              {isEn
                ? 'Type any symptom or diagnosis — generates exact What / Why / How questions, Red Flags & OSCE Checklist grounded in Macleod, Davidson, Bailey & Love, Ten Teachers & Nelson.'
                : 'اكتب أي مرض أو عرض سريري — يولّد لك نموذج هستري كامل (ماذا تسأل / لماذا تسأل / شلون تسأل المريض) + علامات الخطر + جك لست الأوسكي حسب أحدث المراجع.'}
            </p>
          </div>
          {customGuide && (
            <button
              type="button"
              onClick={clearCustomSearch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] px-3 py-1.5 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24] hover:border-[#9E7316] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{isEn ? 'Back to 4 Disciplines' : 'العودة للمواد الأربع'}</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 right-3 h-4 w-4 text-[#9E7316]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Search ANY disease or symptom (e.g. Chest Pain, Appendicitis, DKA, Preeclampsia, Jaundice)...'
                  : 'ابحث عن أي مرض أو عرض سريري (مثال: Chest Pain، التهاب الزائدة، تسمم الحمل، DKA، اليرقان)...'
              }
              className="w-full rounded-xl border border-[#E5D9AD] dark:border-[#475569] bg-[#FCF8E8] dark:bg-[#0F172A] pr-10 pl-9 py-2.5 text-xs sm:text-sm text-[#241C0B] dark:text-[#F8FAFC] focus:border-[#9E7316] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear input"
                className="absolute top-1/2 -translate-y-1/2 left-2.5 rounded p-1 text-[#8A7548] hover:text-[#241C0B] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isSearching || !searchQuery.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#9E7316] hover:bg-[#825D10] disabled:opacity-50 px-5 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer shrink-0"
          >
            {isSearching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{isEn ? 'Generating...' : 'جاري التحضير...'}</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>{isEn ? 'Generate History' : 'توليد الهستري'}</span>
              </>
            )}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {QUICK_DISEASE_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={isSearching}
              onClick={() => void runHistorySearch(chip)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeSearchLabel.toLowerCase() === chip.toLowerCase()
                  ? 'border-[#9E7316] bg-[#9E7316] text-white'
                  : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        {searchError && (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#450A0A]/40 px-3 py-2 text-xs font-semibold text-[#991B1B] dark:text-[#FCA5A5]">
            {searchError}
          </div>
        )}
      </div>

      {/* Discipline Selector Tabs (visible when browsing standard 4 templates) */}
      {!customGuide && (
        <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC] flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-[#9E7316]" />
                <span>
                  {isEn
                    ? 'Taking History OSCE Mastery — Choose Discipline'
                    : 'قسم أخذ القصة السريرية (Taking History) — اختر المادة الطبية'}
                </span>
              </h2>
              <p className="mt-1 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                {isEn ? template.sourceEn : template.sourceAr}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {HISTORY_TEMPLATES.map((t) => {
              const active = t.id === selectedDiscipline;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedDiscipline(t.id)}
                  className={`rounded-xl border p-3 ${
                    isEn ? 'text-left' : 'text-right'
                  } transition-colors cursor-pointer ${
                    active
                      ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-sm'
                      : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#241C0B] dark:text-[#F8FAFC] hover:border-[#9E7316]'
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold leading-snug">
                    {isEn ? t.nameEn : t.nameAr}
                  </div>
                  <div
                    className={`mt-1 text-[10px] ${
                      active ? 'text-white/90' : 'text-[#6B5A32] dark:text-[#94A3B8]'
                    }`}
                  >
                    {isEn ? `${t.checklistEn.length} checklist steps` : `${t.checklistAr.length} خطوة تقييم`}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-3.5 text-xs sm:text-sm text-[#5C4B24] dark:text-[#CBD5E1] leading-relaxed flex items-start gap-2.5">
            <BookOpen className="h-4 w-4 text-[#9E7316] shrink-0 mt-0.5" />
            <span>{isEn ? template.overviewEn : template.overviewAr}</span>
          </div>
        </div>
      )}

      {/* Disease-Specific Header Banner when Searched */}
      {customGuide && (
        <div className="rounded-2xl border border-[#9E7316]/60 bg-[#FFFDF6] dark:bg-[#1E293B] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-block rounded-md bg-[#9E7316]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                {isEn ? customGuide.disciplineLabelEn : customGuide.disciplineLabelAr}
              </span>
              <h2 className="mt-1.5 font-display text-lg sm:text-xl font-bold text-[#241C0B] dark:text-[#F8FAFC]">
                {isEn ? customGuide.diseaseTitleEn : customGuide.diseaseTitleAr}
              </h2>
              <p className="mt-0.5 text-xs text-[#6B5A32] dark:text-[#94A3B8]">
                {isEn ? customGuide.textbookSourceEn : customGuide.textbookSourceAr}
              </p>
            </div>
            <button
              type="button"
              onClick={clearCustomSearch}
              className="rounded-lg border border-[#E5D9AD] dark:border-[#475569] px-3 py-1.5 text-xs font-bold text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316] cursor-pointer"
            >
              {isEn ? 'Clear Search' : 'مسح البحث'}
            </button>
          </div>
          <div className="rounded-xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] p-3.5 text-xs sm:text-sm text-[#5C4B24] dark:text-[#CBD5E1] leading-relaxed flex items-start gap-2.5">
            <BookOpen className="h-4 w-4 text-[#9E7316] shrink-0 mt-0.5" />
            <span>{isEn ? customGuide.overviewEn : customGuide.overviewAr}</span>
          </div>
        </div>
      )}

      {/* Main Content: Structured History Sections (What / Why / How) + Per-Discipline Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-5">
          {(customGuide ? customGuide.sections : template.sections).map((sec, sIdx) => (
            <section
              key={'id' in sec && typeof sec.id === 'string' ? sec.id : `dyn-${sIdx}`}
              className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-5 space-y-4"
            >
              <h3 className="font-display text-base sm:text-lg font-bold text-[#7D5A0E] dark:text-[#FBBF24] border-b border-[#E5D9AD] dark:border-[#334155] pb-2.5 flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-[#9E7316] shrink-0" />
                <span>{isEn ? sec.headingEn : sec.headingAr}</span>
              </h3>

              <div className="space-y-4">
                {sec.rows.map((row, rIdx) => (
                  <div
                    key={rIdx}
                    className="rounded-xl border border-[#E5D9AD]/80 dark:border-[#334155] bg-[#FCF8E8]/60 dark:bg-[#0F172A] p-4 space-y-3"
                  >
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#8A6212] dark:text-[#FBBF24]">
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span>{isEn ? 'WHAT to Ask' : 'ماذا نسأل؟ (What to Ask)'}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-[#241C0B] dark:text-[#F8FAFC] leading-relaxed">
                        {isEn ? row.whatEn : row.whatAr}
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-[#E5D9AD]/60 dark:border-[#334155] pt-2.5">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#065F46] dark:text-[#6EE7B7]">
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>{isEn ? 'WHY We Ask (Clinical Reasoning)' : 'لماذا نسأل؟ (الأهمية السريرية)'}</span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5C4B24] dark:text-[#CBD5E1] leading-relaxed">
                        {isEn ? row.whyEn : row.whyAr}
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-[#E5D9AD]/60 dark:border-[#334155] pt-2.5">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#1E40AF] dark:text-[#93C5FD]">
                        <MessageSquareQuote className="h-3.5 w-3.5" />
                        <span>{isEn ? 'HOW to Ask (Exact Patient Phrasing)' : 'شلون نسأل؟ (صيغة السؤال للمريض)'}</span>
                      </div>
                      <p className="rounded-lg bg-[#FFFDF6] dark:bg-[#1E293B] border border-[#E5D9AD] dark:border-[#334155] px-3 py-2 text-xs sm:text-sm italic text-[#241C0B] dark:text-[#F8FAFC] leading-relaxed">
                        {isEn ? row.howEn : row.howAr}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {customGuide && (customGuide.redFlagsEn.length > 0 || customGuide.examFocusEn.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {customGuide.redFlagsEn.length > 0 && (
                <div className="rounded-2xl border border-[#FCA5A5] dark:border-[#991B1B] bg-[#FEF2F2]/70 dark:bg-[#450A0A]/30 p-4 space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-[#991B1B] dark:text-[#FCA5A5] flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>{isEn ? 'Urgent Red Flags Not to Miss' : 'علامات الخطر الحرجة (Red Flags)'}</span>
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#7F1D1D] dark:text-[#FECACA] list-disc list-inside leading-relaxed">
                    {(isEn ? customGuide.redFlagsEn : customGuide.redFlagsAr).map((rf, i) => (
                      <li key={i}>{rf}</li>
                    ))}
                  </ul>
                </div>
              )}
              {customGuide.examFocusEn.length > 0 && (
                <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] p-4 space-y-2.5">
                  <h4 className="font-display text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24] flex items-center gap-1.5">
                    <Stethoscope className="h-4 w-4 shrink-0 text-[#9E7316]" />
                    <span>{isEn ? 'Focused Physical Exam Next' : 'الفحص السريري المركّز بعد القصة'}</span>
                  </h4>
                  <ul className="space-y-1.5 text-xs text-[#5C4B24] dark:text-[#CBD5E1] list-disc list-inside leading-relaxed">
                    {(isEn ? customGuide.examFocusEn : customGuide.examFocusAr).map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Per-Discipline Interactive Checklist */}
        <aside className="lg:col-span-4 rounded-2xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 p-5 space-y-4 lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#2E6B3E] dark:text-[#6EE7B7] flex items-center gap-2">
              <CheckSquare className="h-4 w-4 shrink-0" />
              <span>
                {isEn ? 'History OSCE Checklist' : 'جك لست أخذ القصة (Checklist)'}
              </span>
            </h3>
            <span className="font-mono text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
              {completedCount} / {checklist.length} ({pct}%)
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-[#0F172A]">
            <div
              className="h-full rounded-full bg-[#2E6B3E] transition-all duration-300"
              style={{width: `${pct}%`}}
            />
          </div>

          <div className="space-y-2">
            {checklist.map((step, idx) => {
              const checked = Boolean(checkedItems[`${activePrefix}-${idx}`]);
              return (
                <button
                  key={`${activePrefix}-${idx}`}
                  type="button"
                  onClick={() => toggleItem(idx)}
                  className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 ${
                    isEn ? 'text-left' : 'text-right'
                  } text-xs transition-colors cursor-pointer ${
                    checked
                      ? 'border-[#2E6B3E] bg-[#D1FAE5]/70 dark:bg-[#065F46]/40 text-[#065F46] dark:text-[#6EE7B7]'
                      : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] text-[#241C0B] dark:text-[#F8FAFC]'
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="h-4 w-4 shrink-0 mt-0.5 text-[#2E6B3E]" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 mt-0.5 text-[#9E7316]" />
                  )}
                  <span className={checked ? 'line-through opacity-80' : ''}>{step}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={resetChecklist}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5D9AD] dark:border-[#334155] bg-[#FFFDF6] dark:bg-[#1E293B] py-2 text-xs font-semibold text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isEn ? 'Reset Checklist' : 'إعادة تصفير القائمة'}</span>
          </button>
        </aside>
      </div>
        </>
      )}
    </div>
  );
}
