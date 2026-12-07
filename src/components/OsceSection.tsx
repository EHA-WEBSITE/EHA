import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CheckCircle,
  CheckSquare,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  Eye,
  Languages,
  Pause,
  Play,
  RotateCcw,
  Search,
  Square,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import {exportSvgElementAsPng} from '../utils/documentExporters';
import {EhaBrandBadge} from './EhaBrandBadge';
import {OsceDiagramId, OsceDiagramView} from './OsceDiagrams';
import {OsceTakingHistoryPanel} from './OsceTakingHistoryPanel';

interface OsceStation {
  id: string;
  discipline: 'surgery' | 'medicine' | 'obgyn' | 'pediatrics';
  disciplineNameEn: string;
  disciplineNameAr: string;
  stationTitleEn: string;
  stationTitleAr: string;
  sourceText: string;
  diagramId: OsceDiagramId;
  diagramTitleEn: string;
  diagramTitleAr: string;
  en: {
    clinicalPresentation: string;
    checklistSteps: string[];
    examinationFindings: string[];
    investigations: string[];
    management: string[];
    examinerQuestions: Array<{question: string; answer: string}>;
    pearls: string[];
  };
  ar: {
    clinicalPresentation: string;
    checklistSteps: string[];
    examinationFindings: string[];
    investigations: string[];
    management: string[];
    examinerQuestions: Array<{question: string; answer: string}>;
    pearls: string[];
  };
}

const OSCE_STATIONS: OsceStation[] = [
  {
    id: 'surg-1',
    discipline: 'surgery',
    disciplineNameEn: 'General Surgery & Orthopedics (Bailey & Love 28th)',
    disciplineNameAr: 'الجراحة العامة والعظام (Bailey & Love 28th)',
    stationTitleEn: 'Station 1: Strangulated Inguinal Hernia & Acute Intestinal Obstruction',
    stationTitleAr: 'محطة ١: الفتق الإربي المختنق والانسداد المعوي الحاد',
    sourceText: 'Bailey & Love 28th Ed. — Hernias, Umbilicus and Abdominal Wall',
    diagramId: 'osce_axr_hernia',
    diagramTitleEn: 'Erect AXR (Air-Fluid Levels) & Inguinal vs Femoral Anatomy',
    diagramTitleAr: 'أشعة البطن الواقفة وتشريح القناة الإربية والفخذية',
    en: {
      clinicalPresentation:
        'A 58-year-old man presents to the surgical emergency department with a painful, irreducible right groin swelling after heavy lifting, accompanied by colicky abdominal pain, bilious progressing to feculent vomiting, and absolute constipation.',
      checklistSteps: [
        'Introduce yourself, obtain verbal consent, sanitize hands, ensure chaperone/privacy, and expose from nipples to mid-thigh.',
        'Inspect both standing and supine: identify site relative to inguinal ligament and pubic tubercle, overlying erythema, and cough impulse.',
        'Palpate gently: assess temperature, tenderness, consistency, reducibility, and whether you can get above the swelling.',
        'Perform the deep inguinal ring occlusion test if reducible, and always examine the contralateral groin and external genitalia.',
        'Examine the entire abdomen (distension, guarding/rebound, tinkling bowel sounds) and check vital signs for sepsis/dehydration.',
      ],
      examinationFindings: [
        'Tense, tender, warm, irreducible swelling located ABOVE and MEDIAL to the pubic tubercle.',
        'Absent cough impulse (diagnostic of incarceration/strangulation).',
        'Abdominal distension with high-pitched tinkling bowel sounds and localized guarding if ischemia progresses.',
      ],
      investigations: [
        'Erect Abdominal X-Ray (AXR): >3 central air-fluid levels, dilated small bowel loops (>3 cm) with valvulae conniventes.',
        'Inguinal Doppler Ultrasound: confirms bowel/omentum content and reduced/absent blood flow.',
        'Labs: CBC (leukocytosis), U&Es (pre-renal AKI, hypokalemia), Serum Lactate & ABG (metabolic acidosis), Group & Save.',
      ],
      management: [
        'Resuscitation ("Drip and Suck"): NPO, IV crystalloids (Ringer Lactate), Nasogastric tube decompression, Foley catheter for urine output.',
        'Broad-spectrum IV antibiotics (Ceftriaxone + Metronidazole) for suspected strangulation.',
        'Urgent surgical exploration: assess bowel viability (color, peristalsis, mesenteric pulsation). Resect necrotic bowel; avoid prosthetic mesh if grossly contaminated.',
      ],
      examinerQuestions: [
        {
          question: 'How do you clinically distinguish an indirect from a direct inguinal hernia?',
          answer:
            'After reducing the hernia, apply pressure over the deep inguinal ring (1.5 cm above the midpoint of the inguinal ligament) and ask the patient to cough: controlled = indirect; bulges medially = direct.',
        },
        {
          question: 'What are the intraoperative signs of non-viable (gangrenous) bowel?',
          answer:
            'Dusky/black or slate-gray discoloration, loss of serosal sheen, absent peristalsis, and absent mesenteric arterial pulsations.',
        },
      ],
      pearls: [
        'NEVER attempt forceful taxis (reduction) on a strangulated hernia—risk of "reduction en masse" returning dead bowel into the peritoneum.',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض يبلغ من العمر ٥٨ عاماً يراجع طوارئ الجراحة بكتلة مؤلمة في الناحية الأربية اليمنى ظهرت بعد رفع ثقل، غير قابلة للرد مصحوبة بألم بطني حاد وإقياء صفراوي ثم برازي وانحباس الغازات.',
      checklistSteps: [
        'أخذ الموافقة الشفهية وتعقيم اليدين وتأمين الخصوصية وكشف المنطقة من حلمة الصدر حتى منتصف الفخذ.',
        'فحص المريض واقفاً ومستلقياً: تحديد الموقع نسبة للرباط الأربي والحديبة العانية وفحص نبض السعال.',
        'الجس: تقييم الحرارة والألم والقساوة وإمكانية الوصول لأعلى الكتلة (Can get above swelling).',
        'إجراء اختبار إغلاق الفتحة الأربية العميقة وفحص الجهة المقابلة والخصيتين.',
        'فحص البطن الكامل للبحث عن تمدد البطن وأصوات الأمعاء المعدنية والمضض الارتدادي مع العلامات الحيوية.',
      ],
      examinationFindings: [
        'كتلة أربية يمنى متوترة ومؤلمة فوق وإنسي الحديبة العانية غير قابلة للرد.',
        'غياب نبض السعال (Absent cough impulse) مع حرارة موضعية بالجلد.',
        'تمدد بالبطن وأصوات أمعاء معدنية عالية النبرة (Tinkling sounds).',
      ],
      investigations: [
        'صورة بطن شعاعية واقفة (Erect AXR): مستويات سائل-هواء متعددة وعروات معوية متوسعة.',
        'سونار أربي مع دوبلر: لتقييم التروية الدموية داخل الكيس الفتقي.',
        'تحاليل: CBC، شوارد ووظائف كلى U&E، Lactate و ABG، وتطابق دم.',
      ],
      management: [
        'إنعاش إسعافي: لا شيء بالفم (NPO)، سوائل وريدية، أنبوب أنفي معدي (NG)، وقسطرة بولية.',
        'مضادات حيوية وريدية واسعة الطيف (Ceftriaxone + Metronidazole).',
        'استكشاف جراحي عاجل لتقييم حيوية الأمعاء واستئصال الجزء المتنخر إن وجد.',
      ],
      examinerQuestions: [
        {
          question: 'كيف تفرق سريرياً بين الفتق الإربي المباشر وغير المباشر؟',
          answer:
            'بعد رد الفتق والضغط على الفتحة الأربية العميقة (١.٥ سم فوق منتصف الرباط الأربي): إن لم يظهر مع السعال فهو غير مباشر، وإن ظهر إنسيّاً فهو مباشر.',
        },
        {
          question: 'ما علامات فقدان حيوية الأمعاء أثناء العملية؟',
          answer:
            'تغير اللون للأسود/الرمادي، فقدان اللمعان المصلي، غياب التمعج، وغياب نبض الأوعية المساريقية.',
        },
      ],
      pearls: [
        'ممنوع محاولة رد الفتق المختنق بالقوة لتجنب دفع أمعاء متنخرة لداخل البريتون (Reduction en masse).',
      ],
    },
  },
  {
    id: 'surg-2',
    discipline: 'surgery',
    disciplineNameEn: 'General Surgery & Orthopedics (Bailey & Love 28th)',
    disciplineNameAr: 'الجراحة العامة والعظام (Bailey & Love 28th)',
    stationTitleEn: 'Station 2: Thyroid Gland & Anterior Neck Swelling Examination',
    stationTitleAr: 'محطة ٢: فحص الغدة الدرقية والكتل الرقبية الأمامية',
    sourceText: 'Bailey & Love 28th Ed. — Thyroid & Parathyroid Glands',
    diagramId: 'osce_thyroid_neck',
    diagramTitleEn: 'Dynamic Neck Tests, TFTs Panel & Post-Thyroidectomy Emergencies',
    diagramTitleAr: 'اختبارات الرقبة الحركية وتحاليل الدرق وطوارئ ما بعد الجراحة',
    en: {
      clinicalPresentation:
        'A 34-year-old woman presents to the surgical clinic with a 6-month history of progressive anterior neck swelling associated with palpitations, weight loss, heat intolerance, and irritability.',
      checklistSteps: [
        'Sit in front of the patient and perform general inspection: agitation, fine tremor (place paper on outstretched hands), palmar erythema, and eye signs (exophthalmos, lid lag, ophthalmoplegia).',
        'Inspect the neck from the front: offer a sip of water to watch upward movement on swallowing; ask to protrude the tongue to exclude thyroglossal cyst.',
        'Stand behind with neck slightly flexed: palpate right lobe, left lobe, isthmus, cervical lymph nodes, and tracheal deviation.',
        'Percuss over the manubrium sterni for retrosternal dullness and perform Pemberton sign (arms overhead for 60 sec).',
        'Auscultate both thyroid lobes with the bell for a systolic thyroid bruit (Graves hypervascularity).',
      ],
      examinationFindings: [
        'Smooth diffuse thyroid enlargement moving upward with swallowing, NOT with tongue protrusion.',
        'Audible thyroid bruit, tachycardia/AF, fine resting hand tremor, exophthalmos, and lid lag.',
      ],
      investigations: [
        'TFTs: Suppressed TSH (<0.01 mIU/L), elevated Free T4/T3, positive TSH-receptor antibodies (TRAb).',
        'High-resolution Neck Ultrasound + Bethesda-graded FNAC for any suspicious cold/hypoechoic nodule.',
        'Preoperative Indirect Laryngoscopy to document baseline vocal cord mobility.',
      ],
      management: [
        'Render patient euthyroid preoperatively using Antithyroid drugs (Carbimazole / PTU) + Propranolol to prevent thyroid storm.',
        'Lugol iodine for 7–10 days pre-op in Graves disease to reduce gland vascularity.',
        'Total or subtotal thyroidectomy preserving recurrent laryngeal nerves and parathyroid glands.',
      ],
      examinerQuestions: [
        {
          question: 'What is the most immediately life-threatening complication hours after thyroidectomy?',
          answer:
            'Tension neck hematoma compressing the trachea—immediate bedside suture/clip removal and airway decompression BEFORE returning to theatre!',
        },
      ],
      pearls: [
        'Always percuss the manubrium sterni and check Pemberton sign to rule out retrosternal goiter.',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريضة تبلغ من العمر ٣٤ عاماً تراجع العيادة الجراحية بسبب تضخم تدريجي في مقدمة الرقبة منذ ٦ أشهر مع خفقان ونزول وزن وعدم تحمل الحر.',
      checklistSteps: [
        'التفتيش العام أمام المريضة: التململ، رجفة اليدين الممدودتين مع ورقة، وجحوظ العينين وغطاء الجفن المتأخر.',
        'التفتيش من الأمام مع شرب رشفة ماء لمراقبة حركة الكتلة مع البلع، وإخراج اللسان لنفي كيسة القناة الدرقية اللسانية.',
        'الجس من الخلف والرقبة مثنية قليلاً: فحص الفصين والبرزخ والعقد اللمفية الرقبية وانحراف الرغامي.',
        'القرع على عظم القص لنفي الامتداد خلف القص (Retrosternal goiter) واختبار Pemberton.',
        'التسمع بالسماعة فوق الفصين للبحث عن اللغط الدرقي (Thyroid bruit).',
      ],
      examinationFindings: [
        'تضخم درقي منتشر يتحرك مع البلع للأعلى ولا يتحرك مع إخراج اللسان.',
        'لغط وعائي مسموع فوق الفصين + تسرع قلب + ارتعاش ناعم باليدين + جحوظ عينين.',
      ],
      investigations: [
        'وظائف الدرق (TSH منخفض، Free T4 و T3 مرتفعان، أجسام مضادة TRAb).',
        'سونار الرقبة والدرق + خزعة بالإبرة الدقيقة (FNAC) لأي عقدة مشبوهة.',
        'فحص الحبال الصوتية بالمنظار قبل العملية الجراحية.',
      ],
      management: [
        'ضبط السمية الدرقية دوائياً (Carbimazole / PTU + Propranolol) لتجنب العاصفة الدرقية.',
        'إعطاء Lugol iodine قبل العملية بـ ٧–١٠ أيام لتقليل التروية الدموية.',
        'استئصال الدرق مع الحفاظ على العصب الحنجري الراجع والغدد جارات الدرق.',
      ],
      examinerQuestions: [
        {
          question: 'ما أخطر مضاعفة إسعافية خلال الساعات الأولى بعد استئصال الدرق؟',
          answer:
            'الورم الدموي الضاغط على الرغامي (Tension hematoma): علاجه فتح الغرز فوراً بجانب السرير لإنقاذ مجرى التنفس!',
        },
      ],
      pearls: [
        'دائماً افحص عظم القص بالقرع واختبار بيمبرتون لاستبعاد الدراق الغاطس.',
      ],
    },
  },
  {
    id: 'surg-3',
    discipline: 'surgery',
    disciplineNameEn: 'General Surgery & Orthopedics (Bailey & Love 28th)',
    disciplineNameAr: 'الجراحة العامة والعظام (Bailey & Love 28th)',
    stationTitleEn: 'Station 3: Breast Lump Triple Assessment & Axillary Examination',
    stationTitleAr: 'محطة ٣: فحص كتلة الثدي والتقييم الثلاثي والعقد الإبطية',
    sourceText: 'Bailey & Love 28th Ed. — The Breast',
    diagramId: 'osce_breast_triple',
    diagramTitleEn: 'Triple Assessment Pathway, Clinical Signs & BI-RADS Chart',
    diagramTitleAr: 'خوارزمية التقييم الثلاثي للثدي وتصنيف BI-RADS',
    en: {
      clinicalPresentation:
        'A 47-year-old woman notices a painless, hard lump in the upper outer quadrant of her left breast for 2 months with subtle skin dimpling.',
      checklistSteps: [
        'Obtain consent and ensure a female chaperone is present; expose from waist up.',
        'Inspect sitting: hands on lap, hands pressed on hips (tensing pectoralis major), and arms raised above head looking for asymmetry, dimpling, peau d’orange, or nipple inversion.',
        'Palpate supine (arm behind head) using palmar surface of fingers across all 4 quadrants + axillary tail + subareolar region.',
        'Assess lump characteristics: site, size, shape, surface, consistency, tenderness, fixity to skin or pectoralis major.',
        'Palpate all 5 axillary lymph node groups (apical, central, lateral, anterior, posterior) + supraclavicular nodes.',
      ],
      examinationFindings: [
        'Hard, irregular, poorly circumscribed 3 cm mass in left UOQ with skin tethering and palpable mobile anterior axillary node.',
      ],
      investigations: [
        'Triple Assessment: (1) Clinical Exam + (2) Imaging: Mammography (≥35 yrs; spiculated mass + microcalcifications) / Ultrasound (<35 yrs) + (3) Core Needle (Tru-Cut) Biopsy with ER/PR/HER2 receptor status.',
        'Staging if malignant: CT Chest/Abdomen/Pelvis + Bone scan.',
      ],
      management: [
        'Discuss at Breast MDT (Multidisciplinary Team).',
        'Breast-conserving surgery (Wide Local Excision + Sentinel Lymph Node Biopsy + Radiotherapy) OR Mastectomy +/- Axillary clearance.',
        'Adjuvant systemic therapy guided by receptors: Tamoxifen/Anastrozole (ER+), Trastuzumab (HER2+), Chemotherapy.',
      ],
      examinerQuestions: [
        {
          question: 'Why do you prefer Core Needle Biopsy over FNAC in suspected breast cancer?',
          answer:
            'Core biopsy provides histological architecture (differentiates DCIS from invasive carcinoma) and allows ER, PR, and HER2 receptor testing.',
        },
      ],
      pearls: [
        'Never reassure a breast lump based on normal imaging alone if clinical exam or biopsy is discordant—always complete the Triple Assessment.',
      ],
    },
    ar: {
      clinicalPresentation:
        'سيدة عمرها ٤٧ عاماً لاحظت كتلة صلبة غير مؤلمة في الربع العلوي الوحشي للثدي الأيسر منذ شهرين مع ترصع بسيط في الجلد.',
      checklistSteps: [
        'أخذ الموافقة وحضور مرافقة (Chaperone) وكشف الجزء العلوي بخصوصية.',
        'التفتيش بوضعية الجلوس: اليدان على الوركين (لشد العضلة الصدرية) ثم رفعهما فوق الرأس لكشف انغماز الجلد أو قشرة البرتقال أو انقلاب الحلمة.',
        'الجس بوضعية الاستلقاء بباطن الأصابع على الأرباع الأربعة وذيل الثدي وتحت الحلمة.',
        'تقييم مواصفات الكتلة: الحجم، الحواف، القساوة، الحركة أو التثبيت بالجلد والعضلة.',
        'جس العقد اللمفية الإبطية الخمس وفوق الترقوة.',
      ],
      examinationFindings: [
        'كتلة صلبة غير منتظمة ٣ سم مع شد جلدي وعقدة إبطية مجسوسة.',
      ],
      investigations: [
        'التقييم الثلاثي: (١) الفحص السريري + (٢) التصوير: ماموغرام (≥٣٥ سنة) أو سونار (<٣٥ سنة) + (٣) خزعة Tru-Cut لتحديد مستقبلات ER/PR/HER2.',
      ],
      management: [
        'قرار فريق متعدد التخصصات (MDT): استئصال موضعي واسع مع خزعة العقدة الحارسة وأشعة أو استئصال ثدي كامل + علاج هرموني/مناعي/كيماوي حسب المستقبلات.',
      ],
      examinerQuestions: [
        {
          question: 'لماذا نفضل خزعة Tru-Cut على FNAC في أورام الثدي؟',
          answer:
            'لأنها تحفظ البنية النسيجية فتفرق بين الغازي والموضعي وتمكن من فحص مستقبلات الهرمونات والـ HER2.',
        },
      ],
      pearls: [
        'لا يطمأن المريض إذا تعارض الفحص السريري مع السونار؛ التقييم الثلاثي المتطابق إلزامي.',
      ],
    },
  },
  {
    id: 'surg-4',
    discipline: 'surgery',
    disciplineNameEn: 'General Surgery & Orthopedics (Bailey & Love 28th)',
    disciplineNameAr: 'جراحة الأوعية والقدم السكري والعظام (Bailey & Love 28th)',
    stationTitleEn: 'Station 4: Peripheral Arterial Disease, ABPI & Diabetic Foot Ulcer',
    stationTitleAr: 'محطة ٤: أمراض الشرايين المحيطية وقياس ABPI وقرحة القدم السكري',
    sourceText: 'Bailey & Love 28th Ed. — Arterial & Venous Disorders',
    diagramId: 'osce_abpi_ulcer',
    diagramTitleEn: 'ABPI Doppler Interpretation & Arterial vs Venous vs Neuropathic Ulcers',
    diagramTitleAr: 'تفسير مؤشر ABPI وتمييز القرح الشريانية والوريدية والعصبية',
    en: {
      clinicalPresentation:
        'A 64-year-old smoker with poorly controlled diabetes presents with calf pain after walking 80 meters (claudication) and a painful punched-out ulcer on the left lateral toe.',
      checklistSteps: [
        'Expose both lower limbs completely; inspect skin color, hair loss, muscle wasting, nail dystrophy, ulcers (toes/pressure points vs gaiter area), and prior scars.',
        'Palpate skin temperature from thigh down to toes, assess capillary refill time (<2 sec normal), and examine all pulses (femoral, popliteal, posterior tibial, dorsalis pedis).',
        'Perform Buerger test: elevate legs to 45° for 1 minute (watch for pallor angle), then dangle over bed edge (dependent rubor / sunset foot).',
        'Measure Ankle-Brachial Pressure Index (ABPI) using handheld Doppler probe and BP cuff.',
        'Perform diabetic sensory testing (10g Semmes-Weinstein monofilament & 128Hz tuning fork) if diabetic.',
      ],
      examinationFindings: [
        'Cold, pale left foot with absent dorsalis pedis & posterior tibial pulses, Buerger angle < 20°, and ABPI = 0.48.',
      ],
      investigations: [
        'Handheld Doppler ABPI (0.9–1.2 normal; <0.5 critical ischemia; >1.3 calcified vessels in DM → use Toe Pressure).',
        'Arterial Duplex Ultrasound followed by CT Angiography (CTA) or MR Angiography.',
        'Lipid panel, HbA1c, ECG, renal function, wound swab culture if infected.',
      ],
      management: [
        'Risk factor modification: strict smoking cessation, Antiplatelet (Clopidogrel 75mg / Aspirin), High-intensity Statin, Glycemic & BP control.',
        'Supervised exercise program for stable intermittent claudication.',
        'Revascularization (Endovascular angioplasty/stenting or Bypass graft) for critical limb ischemia / rest pain / tissue loss.',
      ],
      examinerQuestions: [
        {
          question: 'When is compression bandaging strictly contraindicated for a leg ulcer?',
          answer:
            'Whenever ABPI is < 0.8 (mixed/arterial insufficiency), as compression can precipitate acute limb necrosis.',
        },
      ],
      pearls: [
        'Always feel between toes and under the heel—hidden ischemic ulcers or interdigital infections are classic OSCE traps!',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض مدخن عمره ٦٤ عاماً ومصاب بالسكري يراجع بألم بالساق بعد مشي ٨٠ متراً مع قرحة مؤلمة عميقة في إصبع القدم الأيسر.',
      checklistSteps: [
        'كشف الطرفين السفليين بالكامل: فحص اللون، تساقط الشعر، ضمور العضلات، الأظافر، وموقع القرحة.',
        'جس الحرارة، فحص زمن امتلاء الشعيرات، وجس النبض في جميع النقاط (الفخذي، المأبضي، الظنبوبي الخلفي، ظهر القدم).',
        'إجراء اختبار بيرغر (Buerger test): رفع الساق ٤٥ درجة لدقيقة لملاحظة الشحوب ثم تدليتها لظهور الاحمرار التفاعلي.',
        'قياس مؤشر ABPI بجهاز الدوبلر اليدوي وفحص الحس بالخيط الدقيق ١٠ غرام لمريض السكري.',
      ],
      examinationFindings: [
        'قدم باردة شاحبة مع غياب النبضات المحيطية وزاوية بيرغر < ٢٠ درجة ومؤشر ABPI = 0.48.',
      ],
      investigations: [
        'دوبلر الشرايين (ABPI) وتصوير شرايين مقطعي CTA، مع فحص HbA1c والدهون.',
      ],
      management: [
        'إيقاف التدخين، Clopidogrel / Aspirin، Statin، ضبط السكر، وإعادة التروية (قسطرة توسيع أو مجازة وعائية) للإقفار الحرج.',
      ],
      examinerQuestions: [
        {
          question: 'متى يُمنع استخدام الأربطة الضاغطة لقرحة الساق؟',
          answer:
            'إذا كان مؤشر ABPI أقل من 0.8 لوجود قصور شرياني قد يتفاقم إلى غرغرينا.',
        },
      ],
      pearls: [
        'افحص ما بين الأصابع وتحت الكعب دائماً كي لا تفوتك قرحة مخفية.',
      ],
    },
  },
  {
    id: 'med-1',
    discipline: 'medicine',
    disciplineNameEn: 'Internal Medicine (Macleod 15th & Davidson 24th)',
    disciplineNameAr: 'الطب الباطني (Macleod 15th & Davidson 24th)',
    stationTitleEn: 'Station 5: Chronic Liver Disease, Ascites & Asterixis Examination',
    stationTitleAr: 'محطة ٥: تشمع الكبد والاستسقاء وفحص الرعاش الخافق',
    sourceText: "Macleod's 15th Ed. & Davidson's 24th Ed. — Hepatology & GI Examination",
    diagramId: 'osce_liver_saag',
    diagramTitleEn: 'Ascitic Fluid Analysis (SAAG), SBP Diagnosis & Child-Pugh Score',
    diagramTitleAr: 'تحليل سائل الاستسقاء (SAAG) والتهاب الصفاق البكتيري وتصنيف Child-Pugh',
    en: {
      clinicalPresentation:
        'A 62-year-old man with chronic Hepatitis C cirrhosis presents with progressive abdominal distension, scleral icterus, and bilateral ankle swelling.',
      checklistSteps: [
        'Hands & Arms: look for palmar erythema, Dupuytren contracture, leukonychia, clubbing, scratch marks, and test for Asterixis (flapping tremor).',
        'Face, Eyes & Chest: scleral jaundice, fetor hepaticus, parotid swelling, spider naevi above nipple line, gynecomastia, loss of axillary hair.',
        'Abdomen Inspection & Palpation: distension, everted umbilicus, caput medusae, surgical scars, dipping palpation for liver/spleen enlargement.',
        'Abdomen Percussion & Auscultation: shifting dullness (flank dullness shifting on rolling) and fluid thrill; check hepatic bruit/venous hum.',
        'Conclude by checking ankles for pitting edema and assessing encephalopathy/Glasgow Coma Scale.',
      ],
      examinationFindings: [
        'Positive shifting dullness, splenomegaly, spider naevi, palmar erythema, and flapping tremor (early hepatic encephalopathy).',
      ],
      investigations: [
        'Diagnostic Paracentesis: calculate SAAG (≥ 1.1 g/dL = portal hypertension); Ascitic PMN ≥ 250/mm³ = Spontaneous Bacterial Peritonitis (SBP).',
        'Labs: LFTs (low albumin, raised bilirubin), INR (prolonged), CBC (thrombocytopenia from hypersplenism), Renal U&Es.',
        'Upper GI Endoscopy (OGD) for esophageal varices screening + Abdominal Ultrasound.',
      ],
      management: [
        'Salt restriction (<2g/day) + Spironolactone 100mg + Furosemide 40mg (100:40 ratio), monitoring Na+ and creatinine.',
        'For SBP: IV Cefotaxime + IV Human Albumin (day 1 & day 3) to prevent Hepatorenal Syndrome.',
        'For Encephalopathy: Lactulose (target 2–3 soft stools/day) + Rifaximin.',
      ],
      examinerQuestions: [
        {
          question: 'What are the 5 components of the Child-Pugh cirrhosis score?',
          answer:
            'ABCDE: Albumin, Bilirubin, Coagulation (INR), Distension (Ascites), and Encephalopathy.',
        },
      ],
      pearls: [
        'Avoid NSAIDs and aminoglycosides in decompensated cirrhosis—high risk of precipitating GI bleeding and Hepatorenal Syndrome.',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض يبلغ من العمر ٦٢ عاماً لديه التهاب كبد فيروسي مزمن C، راجع بانتفاخ تدريجي بالبطن واصفرار بالعينين ووذمة بالكاحلين.',
      checklistSteps: [
        'فحص اليدين: احمرار الراحتين، تقفع دوبويتران، ابيضاض الأظافر، تعجر الأصابع، واختبار Flapping tremor.',
        'فحص الوجه والصدر: اليرقان في الصلبة، وشم عنكبوتية أعلى الخط الحلمي، التثدي.',
        'فحص البطن: تفتيش الأوردة المتوسعة، جس الكبد والطحال بتقنية Dipping.',
        'إثبات الاستسقاء بالقرع: الأصمية المتنقلة (Shifting dullness) والموجة السائلة.',
        'تقييم الوعي وعلامات الاعتلال الدماغي وفحص الوذمة بالكاحلين.',
      ],
      examinationFindings: [
        'أصمية متنقلة إيجابية مع ضخامة طحالية ووشم عنكبوتية ووجود Asterixis.',
      ],
      investigations: [
        'بزل السائل الاستسقائي: SAAG ≥ 1.1 وعدد العدلات PMN ≥ 250 لنفي الـ SBP، تحاليل كبد وتخثر، وناظور معدة للدوالي.',
      ],
      management: [
        'تقييد الملح، Spironolactone + Furosemide بنسبة 100:40، Cefotaxime + ألبومين للـ SBP، و Lactulose + Rifaximin للاعتلال الدماغي.',
      ],
      examinerQuestions: [
        {
          question: 'ما عناصر تقييم Child-Pugh؟',
          answer:
            'ABCDE: الألبومين، البيليروبين، التخثر (INR)، الاستسقاء، والاعتلال الدماغي.',
        },
      ],
      pearls: [
        'يُمنع إعطاء NSAIDs لمريض تشمع الكبد لتجنب الفشل الكلوي والنزف الهضمي.',
      ],
    },
  },
  {
    id: 'med-2',
    discipline: 'medicine',
    disciplineNameEn: 'Internal Medicine (Macleod 15th & Davidson 24th)',
    disciplineNameAr: 'الطب الباطني (Macleod 15th & Davidson 24th)',
    stationTitleEn: 'Station 6: Cardiovascular Precordial Exam & Valvular Murmurs',
    stationTitleAr: 'محطة ٦: فحص القلب والأصوات المرضية والنفخات الصمامية',
    sourceText: "Macleod's 15th Ed. & Davidson's 24th Ed. — Cardiology Examination",
    diagramId: 'osce_cardio_murmurs',
    diagramTitleEn: 'Valvular Murmur Timing, Radiation & Bedside Maneuvers',
    diagramTitleAr: 'توقيت النفخات الصمامية وانتشارها ومناورات التسمع',
    en: {
      clinicalPresentation:
        'A 48-year-old man complains of exertional dyspnea, exertional chest pain, and presyncope, referred for evaluation of a cardiac murmur.',
      checklistSteps: [
        'Position at 45°, inspect chest for sternotomy/thoracotomy scars, pacemakers, visible apex beat.',
        'Check peripheral signs: splinter hemorrhages, Osler nodes, Janeway lesions, radial pulse rate/rhythm & radio-radial/femoral delay, collapsing pulse.',
        'Examine JVP (45° head turned slightly left), carotid pulse character (slow-rising vs collapsing), and conjunctiva/malar flush.',
        'Palpate Apex Beat (5th ICS mid-clavicular line), parasternal heave, and thrills across all 4 valve areas.',
        'Auscultate Mitral, Tricuspid, Pulmonary, and Aortic areas while timing with carotid pulse; perform left-lateral expiration (MS/MR) & leaning-forward expiration (AR) maneuvers.',
      ],
      examinationFindings: [
        'Aortic Stenosis: slow-rising pulse, narrow pulse pressure, heaving apex, harsh ejection systolic murmur at R 2nd ICS radiating to carotids.',
        'Mitral Regurgitation: displaced apex, pansystolic murmur at apex radiating to left axilla.',
      ],
      investigations: [
        '12-lead ECG, Chest X-Ray, and Transthoracic Echocardiogram (diagnostic gold standard).',
      ],
      management: [
        'Symptomatic severe Aortic Stenosis: Surgical AVR or TAVI.',
        'HFrEF / MR: GDMT (ARNI/ACEi + Beta-blocker + MRA + SGLT2i) + surgical repair if indicated.',
      ],
      examinerQuestions: [
        {
          question: 'What is the classic symptom triad of severe Aortic Stenosis?',
          answer: 'Angina, Syncope (exertional), and Dyspnea (Heart Failure — SAD).',
        },
      ],
      pearls: [
        'Mitral Stenosis produces a low-pitched mid-diastolic rumble heard best with the BELL at the apex, patient in left lateral position during expiration.',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض عمره ٤٨ عاماً يعاني من ضيق نفس جهدي وذبحة صدرية ودوار، محول لتقييم نفخة قلبية.',
      checklistSteps: [
        'وضعية ٤٥ درجة وتفتيش الصدر عن الندب الجراحية أو نبض القمة المرئي.',
        'فحص اليدين والنبض الكعبري والسباتي والضغط الوريدي الوداجي JVP.',
        'جس نبض القمة بالمسافة الوربية الخامسة خط منتصف الترقوة والبحث عن Heave أو Thrill.',
        'التسمع بالبوق والغشاء على البؤر الأربع مع جس النبض السباتي وإجراء مناورات التسمع الجانبية والأمامية.',
      ],
      examinationFindings: [
        'تضيق الأبهر: نبض بطيء الصعود ونفخة انقباضية خشنة بالبؤرة الأبهرية تنتشر للسباتي.',
      ],
      investigations: [
        'تخطيط قلب ECG، صورة صدر CXR، وإيكو القلب Transthoracic Echo كفحص حاسم.',
      ],
      management: [
        'تبديل الصمام (TAVI أو جراحة) لتضيق الأبهر الشديد المصحوب بأعراض.',
      ],
      examinerQuestions: [
        {
          question: 'ما الثلاثي الكلاسيكي لتضيق الأبهر الشديد؟',
          answer: 'الذبحة الصدرية (Angina)، الإغماء الجهدي (Syncope)، وضيق النفس/عجز القلب (Dyspnea).',
        },
      ],
      pearls: [
        'نفخة تضيق التاجي تُسمع أفضل ببوق السماعة والمريض على جانبه الأيسر أثناء الزفير.',
      ],
    },
  },
  {
    id: 'med-3',
    discipline: 'medicine',
    disciplineNameEn: 'Internal Medicine (Macleod 15th & Davidson 24th)',
    disciplineNameAr: 'الطب الباطني — الصدرية (Macleod 15th & Davidson 24th)',
    stationTitleEn: 'Station 7: Respiratory Exam, Pleural Effusion & CXR Interpretation',
    stationTitleAr: 'محطة ٧: فحص الجهاز التنفسي والانصباب الجنبي وقراءة CXR',
    sourceText: "Macleod's 15th Ed. & Davidson's 24th Ed. — Respiratory Medicine",
    diagramId: 'osce_cxr_resp',
    diagramTitleEn: 'CXR Effusion vs Pneumothorax & Light Criteria Diagnostic Panel',
    diagramTitleAr: 'مقارنة الأشعة السينية للصدر ومعايير Light للانصباب الجنبي',
    en: {
      clinicalPresentation:
        'A 55-year-old patient presents with progressive dyspnea, pleuritic right chest pain, and productive cough with fever for 2 weeks.',
      checklistSteps: [
        'Inspect from foot of bed: respiratory rate, accessory muscle use, pursed-lip breathing, oxygen device, sputum pot.',
        'Hands & Head: clubbing, tar staining, CO2 retention flap (asterixis) & bounding pulse, central cyanosis under tongue.',
        'Check trachea position (suprasternal notch) and cricosternal distance; assess chest expansion symmetrically.',
        'Percuss anterior and posterior chest wall (supraclavicular, chest zones, axillae) comparing sides.',
        'Auscultate breath sounds (vesicular vs bronchial), vocal resonance / tactile fremitus, and added sounds (crackles, wheezes, pleural rub).',
      ],
      examinationFindings: [
        'Right Pleural Effusion: Trachea deviated to left (if large), ↓ chest expansion, STONY DULL percussion, ↓/absent breath sounds, ↓ vocal resonance.',
        'Consolidation (Pneumonia): Dull percussion, bronchial breathing, coarse crepitations, ↑ vocal resonance.',
      ],
      investigations: [
        'PA Chest X-Ray: blunted costophrenic angle with concave meniscus line; mediastinal shift.',
        'Ultrasound-guided Diagnostic Thoracentesis: apply Light Criteria (Protein ratio >0.5, LDH ratio >0.6, or LDH >2/3 ULN = Exudate), pH, glucose, Gram stain/culture, AFB/ADA, cytology.',
      ],
      management: [
        'Parapneumonic Effusion/Empyema (pH <7.2, pus, or positive Gram stain): immediate Chest Tube drainage + IV antibiotics.',
        'Transudative Effusion (CHF, Cirrhosis): treat underlying organ failure + diuretics.',
      ],
      examinerQuestions: [
        {
          question: 'When is a diagnostic pleural tap indicated for an empyema chest tube?',
          answer:
            'Frank pus on aspiration, positive Gram stain/culture, pleural fluid pH < 7.20, or glucose < 40 mg/dL.',
        },
      ],
      pearls: [
        'Stony dullness + absent breath sounds + tracheal shift AWAY = Effusion; shift TOWARD = Collapse!',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض عمره ٥٥ عاماً يراجع بضيق نفس متزايد وألم صدري جنبي أيمن وسعال مع حرارة منذ أسبوعين.',
      checklistSteps: [
        'التفتيش العام: معدل التنفس، استخدام العضلات المساعدة، زرقة مركزية، تعجر الأصابع، ورعاش احتباس CO2.',
        'فحص موضع الرغامي (منحرف أم متوسط) وتناظر توسع الصدر.',
        'القرع المقارن بين الجهتين على جدار الصدر الأمامي والخلفي والإبطين.',
        'التسمع بالسماعة لأصوات التنفس والاهتزاز الصوتي والخرخر أو الوزيز.',
      ],
      examinationFindings: [
        'انصباب جنبي أيمن: أصمية حجرية (Stony dullness)، انعدام أصوات التنفس، وانحراف الرغامي للجهة المقابلة إذا كان كبيراً.',
      ],
      investigations: [
        'صورة صدر CXR (خط هلالي Meniscus) وبزل جنبي تشخيصي لتطبيق معايير Light (بروتين > 0.5 أو LDH > 0.6 = نضحي Exudate).',
      ],
      management: [
        'علاج السبب؛ وإذا كان قيحياً (Empyema أو pH < 7.2) يُركب مفجر صدر فوراً مع مضادات وريدية.',
      ],
      examinerQuestions: [
        {
          question: 'ما معايير تركيب مفجر صدر في الانصباب المجاور لذات الرئة؟',
          answer: 'وجود قيح صريح، صبغة غرام موجبة، أو pH < 7.20.',
        },
      ],
      pearls: [
        'أصمية حجرية + انحراف الرغامي للجهة المقابلة = انصباب؛ انحراف لنفس الجهة = انخماص رئوي.',
      ],
    },
  },
  {
    id: 'med-4',
    discipline: 'medicine',
    disciplineNameEn: 'Internal Medicine (Macleod 15th & Davidson 24th)',
    disciplineNameAr: 'الطب الباطني — العصبية (Macleod 15th & Davidson 24th)',
    stationTitleEn: 'Station 8: Acute Stroke, Cranial Nerves & CT Head Differentiation',
    stationTitleAr: 'محطة ٨: الجلطة الدماغية وفحص الأعصاب القحفية وقراءة CT الدماغ',
    sourceText: "Macleod's 15th Ed. & Davidson's 24th Ed. — Neurology & Acute Stroke",
    diagramId: 'osce_neuro_ct',
    diagramTitleEn: 'Non-Contrast CT Head: EDH vs SDH vs SAH & Thrombolysis Protocol',
    diagramTitleAr: 'قراءة CT الدماغ بدون صبغة: النزف فوق وتحت الجافية والعنكبوتي وبروتوكول الجلطة',
    en: {
      clinicalPresentation:
        'A 68-year-old hypertensive man with atrial fibrillation develops sudden left-sided facial droop, slurred speech, and dense left arm weakness 90 minutes ago.',
      checklistSteps: [
        'Assess airway, vitals, capillary blood glucose immediately (always exclude hypoglycemia stroke mimic!).',
        'Perform focused Cranial Nerve screen (CN II visual fields/neglect, CN III/IV/VI gaze deviation, CN VII UMN vs LMN forehead sparing, CN IX/X swallow safety).',
        'Examine Motor Power (0–5 MRC scale), Tone, Deep Tendon Reflexes, and Plantar response (Babinski upgoing).',
        'Assess Cerebellar signs & Sensory/Cortical neglect; calculate NIHSS stroke severity score.',
      ],
      examinationFindings: [
        'Left hemiparesis (arm > leg = MCA territory), UMN CN VII palsy (forehead spared!), left homonymous hemianopia, and upgoing left plantar.',
      ],
      investigations: [
        'IMMEDIATE Non-Contrast CT Head: MUST rule out intracranial hemorrhage BEFORE giving antiplatelets or thrombolysis!',
        'CT Angiography (if thrombectomy candidate), ECG (AF), Coagulation/Platelets, Troponin.',
      ],
      management: [
        'IV Thrombolysis (Alteplase / Tenecteplase) if onset < 4.5 hours, CT shows NO hemorrhage, and BP < 185/110 mmHg (lower gently with IV Labetalol).',
        'Mechanical Thrombectomy within 6–24 hours for proximal large-vessel occlusion.',
        'If ineligible for tPA: Aspirin 300mg daily for 14 days (after hemorrhage excluded), Swallow Screen before oral intake, DVT prophylaxis.',
      ],
      examinerQuestions: [
        {
          question: 'How do you distinguish an Upper vs Lower Motor Neuron CN VII (Facial) palsy?',
          answer:
            'UMN stroke SPARES the upper face/forehead (bilateral cortical innervation), whereas LMN (Bell palsy) paralyzes the entire ipsilateral face including forehead wrinkling.',
        },
      ],
      pearls: [
        'Time is Brain: check blood glucose FIRST, scan CT Head STAT, never lower BP aggressively unless >220/120 or undergoing thrombolysis (<185/110).',
      ],
    },
    ar: {
      clinicalPresentation:
        'مريض عمره ٦٨ عاماً لديه ضغط ورجفان أذيني أصيب فجأة بثقل بالكلام وضعف شقي أيسر منذ ٩٠ دقيقة.',
      checklistSteps: [
        'فحص الوعي والـ ABC وقياس سكر الدم الشعري فوراً (لاستبعاد هبوط السكر).',
        'فحص الأعصاب القحفية (خاصة العصب السابع وتمييز UMN عن LMN وفحص البلع قبل أي سوائل).',
        'فحص القوة العضلية، المقوية، المنعكسات الوترية، ومنعكس بابنسكي.',
      ],
      examinationFindings: [
        'شلل نصفي أيسر مع إصابة عصب سابع مركزي (الجبين سليم) وبابنسكي موجب.',
      ],
      investigations: [
        'مفراس الدماغ بدون صبغة (Non-contrast CT Head) فوراً لنفي النزف قبل أي مميع!',
      ],
      management: [
        'حالة الخثرة الوريدية (Alteplase) خلال ٤.٥ ساعات بعد نفي النزف وضبط الضغط < 185/110، أو سحب الخثرة بالقسطرة.',
      ],
      examinerQuestions: [
        {
          question: 'كيف تفرق بين شلل العصب السابع المركزي والمحيطي؟',
          answer:
            'المركزي (الجلطة) يحفظ عضلات الجبين والقدرة على إغلاق العين بقوة، بينما المحيطي (شلل بيل) يصيب كامل نصف الوجه والجبين.',
        },
      ],
      pearls: [
        'تأكد من سلامة البلع (Swallow screen) قبل إعطاء أي ماء أو حبة دواء لمريض الجلطة.',
      ],
    },
  },
  {
    id: 'obgyn-1',
    discipline: 'obgyn',
    disciplineNameEn: 'Obstetrics & Gynecology (Ten Teachers 21st & Williams 26th)',
    disciplineNameAr: 'النسائية والتوليد (Ten Teachers 21st & Williams 26th)',
    stationTitleEn: 'Station 9: Severe Preeclampsia Assessment & Fetal CTG Interpretation',
    stationTitleAr: 'محطة ٩: تسمم الحمل الشديد وقراءة تخطيط نبض الجنين CTG',
    sourceText: 'Ten Teachers 21st Ed. & Williams Obstetrics 26th Ed. — Hypertensive Disorders & CTG',
    diagramId: 'osce_ctg_strip',
    diagramTitleEn: 'Fetal CTG Strip Interpretation (DR C BRAVADO)',
    diagramTitleAr: 'قراءة شريط تخطيط نبض الجنين CTG (قاعدة DR C BRAVADO)',
    en: {
      clinicalPresentation:
        'A primigravida at 36 weeks gestation presents with BP 165/110 mmHg, severe frontal headache, visual blurring, epigastric/RUQ pain, and +3 proteinuria.',
      checklistSteps: [
        'Introduce yourself, ensure left-lateral tilt to avoid aortocaval compression, recheck BP with correct cuff size.',
        'Test Patellar deep tendon reflexes and ankle clonus (assess magnesium toxicity risk & CNS irritability).',
        'Perform obstetric abdominal exam: symphysis-fundal height, Leopold maneuvers (lie/presentation), and fetal heart auscultation.',
        'Systematically interpret the CTG using DR C BRAVADO (Risk, Contractions, Baseline 110–160, Variability 5–25, Accelerations, Decelerations, Overall).',
        'Explain urgent MgSO4 seizure prophylaxis, antihypertensive control, and timing of delivery clearly to the patient.',
      ],
      examinationFindings: [
        'Hyperreflexia with sustained ankle clonus (>3 beats), RUQ/epigastric tenderness; CTG showing reduced variability and late decelerations.',
      ],
      investigations: [
        'CBC (platelets <100,000), LFTs (AST/ALT >2x normal), Renal U&Es/Uric acid, LDH & blood film (HELLP screen), Urine Protein:Creatinine ratio.',
        'Fetal growth & Umbilical Artery Doppler ultrasound.',
      ],
      management: [
        'Seizure prophylaxis: IV Magnesium Sulfate (Loading 4g over 15–20 min, Maintenance 1g/hr for 24h post-delivery/last seizure).',
        'BP control (target <150/100, avoid sudden drop): IV Labetalol, IV Hydralazine, or Oral Nifedipine.',
        'Stabilize mother and arrange expeditious Delivery (the only definitive cure); give corticosteroids if <34 weeks.',
      ],
      examinerQuestions: [
        {
          question: 'How do you monitor for Magnesium Sulfate toxicity and what is the antidote?',
          answer:
            'Hourly checks of 3 parameters: intact Patellar reflex, Respiratory rate ≥12–16/min, and Urine output ≥30 mL/hr. Antidote: IV Calcium Gluconate 10% (10 mL).',
        },
      ],
      pearls: [
        'Epigastric/RUQ pain in preeclampsia demands immediate HELLP syndrome exclusion (Hemolysis, Elevated Liver enzymes, Low Platelets).',
      ],
    },
    ar: {
      clinicalPresentation:
        'حامل بكر في الأسبوع ٣٦ راجعت الطوارئ بضغط ١٦٥/١١٠ ملم زئبق، صداع جبهي شديد، زغللة بالعينين، وألم شرسوفي مع زلال بول (+3).',
      checklistSteps: [
        'التعريف بالنفس ووضع الحامل بوضعية مائلة لليسار وإعادة قياس الضغط.',
        'فحص منعكس الركبة والرمع بالكاحل (Clonus).',
        'فحص البطن التوليدي (ارتفاع قاع الرحم، مناورات ليوبولد، ونبض الجنين).',
        'قراءة تخطيط نبض الجنين CTG وفق قاعدة DR C BRAVADO.',
      ],
      examinationFindings: [
        'فرط المنعكسات مع رمع مستمر، مضض بالربع العلوي الأيمن، وتباطؤات متأخرة بالـ CTG.',
      ],
      investigations: [
        'تحاليل HELLP (CBC, LFTs, LDH, وظائف كلى وبول 24 ساعة) وسونار الدوبلر.',
      ],
      management: [
        'سلفات المغنيسيوم (4g تحميل ثم 1g/hr)، خفض الضغط بـ Labetalol أو Nifedipine، والتوليد بعد الاستقرار.',
      ],
      examinerQuestions: [
        {
          question: 'كيف تراقب سميّة MgSO4 وما الترياق؟',
          answer:
            'مراقبة منعكس الرضفة، التنفس ≥ ١٢، والإدرار ≥ ٣٠ مل/ساعة. الترياق: Calcium Gluconate 10% (10 مل وريدياً).',
        },
      ],
      pearls: [
        'الألم الشرسوفي لدى الحامل بضغط مرتفع يعني متلازمة HELLP حتى يثبت العكس.',
      ],
    },
  },
  {
    id: 'obgyn-2',
    discipline: 'obgyn',
    disciplineNameEn: 'Obstetrics & Gynecology (Ten Teachers 21st & Williams 26th)',
    disciplineNameAr: 'النسائية والتوليد (Ten Teachers 21st & Williams 26th)',
    stationTitleEn: 'Station 10: Postpartum Hemorrhage (4 Ts) & Obstetric Resuscitation',
    stationTitleAr: 'محطة ١٠: النزف ما بعد الولادة (قاعدة 4Ts) والإنعاش التوليدي',
    sourceText: 'Ten Teachers 21st Ed. & Williams Obstetrics 26th Ed. — Obstetrical Hemorrhage',
    diagramId: 'osce_pph_4ts',
    diagramTitleEn: 'PPH 4 Ts Etiology & Stepwise Escalation Protocol',
    diagramTitleAr: 'بروتوكول النزف ما بعد الولادة التدريجي (4Ts)',
    en: {
      clinicalPresentation:
        'A 29-year-old Para 4 woman develops brisk vaginal bleeding (>850 mL) 30 minutes after normal delivery, with HR 122 bpm and BP 85/55 mmHg.',
      checklistSteps: [
        'Call for immediate help (obstetric registrar/consultant, anesthetist, blood bank) and declare Massive Obstetric Hemorrhage.',
        'Resuscitate ABC: high-flow O2, two wide-bore 14G/16G IV lines, crossmatch 4–6 units RBC + FFP, warm crystalloids.',
        'Palpate the uterine fundus and initiate immediate Bimanual Uterine Compression/Massage.',
        'Insert Foley catheter to empty the bladder and systematically inspect placenta/membranes & genital tract for lacerations (The 4 Ts).',
      ],
      examinationFindings: [
        'Boggy, soft, enlarged uterine fundus palpable above the umbilicus—Uterine Atony (Tone 70%).',
      ],
      investigations: [
        'Stat CBC, Crossmatch, Coagulation profile (PT, aPTT, Fibrinogen), venous lactate (do NOT delay treatment waiting for labs).',
      ],
      management: [
        'Uterotonics sequence: IV Oxytocin infusion → IV/IM Ergometrine (AVOID in HTN!) → IM Carboprost (AVOID in Asthma!) → Rectal Misoprostol 800 mcg + IV Tranexamic Acid 1g within 3 hours.',
        'If refractory: Bakri intrauterine balloon tamponade → B-Lynch compression suture → Uterine/Internal iliac artery ligation → Hysterectomy.',
      ],
      examinerQuestions: [
        {
          question: 'List the 4 Ts of Postpartum Hemorrhage.',
          answer:
            'Tone (uterine atony, ~70%), Trauma (cervical/vaginal tears, uterine rupture), Tissue (retained placenta/clots), Thrombin (coagulopathy/DIC).',
        },
      ],
      pearls: [
        'Early IV Tranexamic Acid (within 3 hrs) reduces maternal bleeding mortality by ~30% without increasing thrombosis.',
      ],
    },
    ar: {
      clinicalPresentation:
        'سيدة عمرها ٢٩ عاماً وضعت مولودها الرابع وتتعرض لنزف مهبلي غزير (>850 مل) مع هبوط ضغط وتسارع نبض.',
      checklistSteps: [
        'طلب المساعدة العاجلة وتفعيل بروتوكول النزف التوليدي.',
        'خطان وريديان عريضان، فصيلة ومطابقة دم، وسوائل دافئة.',
        'تدليك الرحم ثنائي اليد (Bimanual massage) وتفريغ المثانة بقسطرة فولي واستكشاف القنوات (4 Ts).',
      ],
      examinationFindings: [
        'رحم رخو ومرتفع فوق السرة (ارتخاء الرحم — Tone 70%).',
      ],
      investigations: [
        'CBC وتطابق دم وعوامل التخثر مع البدء الفوري بالعلاج دون انتظار.',
      ],
      management: [
        'Oxytocin + Ergometrine (ممنوع بالضغط) + Carboprost (ممنوع بالربو) + Misoprostol + Tranexamic Acid 1g IV ← بالون Bakri ← غرز B-Lynch.',
      ],
      examinerQuestions: [
        {
          question: 'ما هي قاعدة 4Ts لأسباب PPH؟',
          answer: 'Tone ارتخاء الرحم، Trauma تمزقات، Tissue بقايا مشيمة، Thrombin اضطراب تخثر.',
        },
      ],
      pearls: [
        'إعطاء Tranexamic Acid خلال ٣ ساعات يقلل الوفيات بالنزف التوليدي بنسبة الثلث.',
      ],
    },
  },
  {
    id: 'peds-1',
    discipline: 'pediatrics',
    disciplineNameEn: 'Pediatrics (Nelson 22nd Ed.)',
    disciplineNameAr: 'طب الأطفال (Nelson 22nd Ed.)',
    stationTitleEn: 'Station 11: Pediatric Dehydration Assessment & WHO Plan A/B/C',
    stationTitleAr: 'محطة ١١: تقييم الجفاف عند الأطفال وخطة منظمة الصحة العالمية A/B/C',
    sourceText: 'Nelson Textbook of Pediatrics 22nd Ed. — Fluid & Electrolyte Therapy',
    diagramId: 'osce_peds_dehydration',
    diagramTitleEn: 'WHO Dehydration Classification & Plan A / B / C Fluid Protocol',
    diagramTitleAr: 'تصنيف منظمة الصحة للجفاف وبروتوكول السوائل A و B و C',
    en: {
      clinicalPresentation:
        'A 10-month-old infant weighing 9 kg presents with 8 episodes of watery diarrhea and vomiting over 48 hours; mother notes decreased wet diapers and marked drowsiness.',
      checklistSteps: [
        'Inspect general mental status (alert vs restless/irritable vs lethargic/unconscious).',
        'Assess eyes (sunken or normal) and tears when crying, plus moistness of buccal mucosa.',
        'Offer oral fluid to observe drinking behavior (normal vs eager/thirsty vs unable to drink).',
        'Perform abdominal Skin Pinch test (goes back quickly vs slowly <2s vs very slowly >2s) and check anterior fontanelle & capillary refill time (<2s).',
        'Classify dehydration severity and calculate exact WHO Plan A/B/C fluid volume clearly.',
      ],
      examinationFindings: [
        'Lethargic infant, deeply sunken eyes, unable to drink, and very slow skin pinch (>2 seconds) = SEVERE DEHYDRATION (Plan C).',
      ],
      investigations: [
        'Stat Bedside Blood Glucose (rule out hypoglycemia!), Serum Electrolytes (Na+, K+, HCO3-), Renal function (Urea/Creatinine).',
      ],
      management: [
        'WHO Plan C (Severe Dehydration): IV Ringer Lactate or 0.9% NaCl 100 mL/kg total. Under 12 months: 30 mL/kg over 1st hour (270 mL for 9kg), then 70 mL/kg over next 5 hours (630 mL).',
        'Reassess every 15–30 minutes; add Zinc supplementation (20mg/day ≥6mo for 10–14 days) and resume breastfeeding once alert.',
      ],
      examinerQuestions: [
        {
          question: 'How fast should you correct severe hypernatremic dehydration (Na+ > 150)?',
          answer:
            'Slowly over 48 hours (do not drop serum sodium faster than 10–12 mEq/L per 24 hours) to prevent fatal cerebral edema.',
        },
      ],
      pearls: [
        'Always check bedside glucose in any lethargic diarrheal child—hypoglycemia can mimic severe dehydration coma!',
      ],
    },
    ar: {
      clinicalPresentation:
        'رضيع بعمر ١٠ أشهر ووزنه ٩ كغ أحضرته والدته بـ ٨ مرات إسهال مائي وإقياء وخمول شديد وعدم قدرة على الشرب.',
      checklistSteps: [
        'تقييم الوعي (متيقظ أم متهيج أم خامل).',
        'فحص العينين الغائرتين والقدرة على الشرب.',
        'اختبار ثنية جلد البطن (Skin pinch) وزمن امتلاء الشعيرات واليافوخ.',
        'تصنيف الجفاف وشرح خطة العلاج مع حساب الجرعة بدقة.',
      ],
      examinationFindings: [
        'خمول شديد، عيون غائرتان، عجز عن الشرب، وثنية جلد بطيئة جداً (> ثانيتين) ← جفاف شديد (خطة C).',
      ],
      investigations: [
        'فحص سكر الدم فوراً بجانب السرير والشوارد ووظائف الكلى.',
      ],
      management: [
        'خطة C: 100 ml/kg من Ringer Lactate (للرضيع < ١٢ شهر: 30 ml/kg بأول ساعة ثم 70 ml/kg خلال ٥ ساعات) + الزنك ١٠–١٤ يوماً.',
      ],
      examinerQuestions: [
        {
          question: 'كيف تصحح الجفاف مع ارتفاع الصوديوم > 150؟',
          answer:
            'ببطء خلال ٤٨ ساعة (انخفاض ≤ 10-12 mEq/L باليوم) لتجنب الوذمة الدماغية.',
        },
      ],
      pearls: [
        'افحص سكر الدم فوراً لكل طفل خامل مصاب بالإسهال.',
      ],
    },
  },
  {
    id: 'peds-2',
    discipline: 'pediatrics',
    disciplineNameEn: 'Pediatrics (Nelson 22nd Ed.)',
    disciplineNameAr: 'طب الأطفال (Nelson 22nd Ed.)',
    stationTitleEn: 'Station 12: Growth Charts Assessment, Neonatal Jaundice & EPI Vaccines',
    stationTitleAr: 'محطة ١٢: مخططات النمو ويرقان الوليد وجدول اللقاحات العراقي',
    sourceText: 'Nelson Textbook of Pediatrics 22nd Ed. — Growth, Jaundice & Preventive Pediatrics',
    diagramId: 'osce_peds_growth_bili',
    diagramTitleEn: 'WHO Growth Percentiles, Neonatal Jaundice Phototherapy Zones & EPI',
    diagramTitleAr: 'مخططات النمو ومنحنيات يرقان الوليد وجدول اللقاحات',
    en: {
      clinicalPresentation:
        'A mother brings her 18-month-old toddler to the well-baby clinic for growth plotting, nutritional review, and immunization catch-up.',
      checklistSteps: [
        'Measure Weight on calibrated scale, Length supine (<2 years) or Height standing (≥2 years), and Occipitofrontal Circumference (OFC) at widest prominence.',
        'Plot all 3 measurements accurately on gender- and age-appropriate WHO growth charts; check for crossing ≥2 major centile lines.',
        'Distinguish nutritional failure-to-thrive (Weight drops first, then Height, then OFC) from endocrine/constitutional causes.',
        'Take focused feeding history and verify the Iraqi EPI immunization card.',
      ],
      examinationFindings: [
        'Weight below 3rd centile while Length (50th) and OFC (50th) remain preserved → acute/subacute malnutrition or malabsorption.',
      ],
      investigations: [
        'Detailed diet log, Urinalysis & Culture (rule out occult UTI), Celiac serology (anti-tTG IgA + total IgA), CBC & Ferritin.',
      ],
      management: [
        'Caloric nutritional rehabilitation, treat iron deficiency or underlying malabsorption, monthly growth tracking.',
        'Catch-up EPI immunizations without restarting schedules.',
      ],
      examinerQuestions: [
        {
          question: 'Which vaccines are given at Birth and 2 Months in the Iraqi EPI schedule?',
          answer:
            'At Birth: BCG + OPV0 + HepB. At 2 Months: Hexavalent/Pentavalent (DTP-Hib-HepB-IPV) + OPV1 + Rotavirus + PCV.',
        },
      ],
      pearls: [
        'Jaundice appearing in the FIRST 24 HOURS of life is ALWAYS pathological (ABO/Rh hemolysis, G6PD, sepsis) until proven otherwise.',
      ],
    },
    ar: {
      clinicalPresentation:
        'أم راجعت عيادة الأطفال السليمين مع طفلها بعمر ١٨ شهراً لتقييم وزنه وطوله ومحيط رأسه ومطابقة اللقاحات.',
      checklistSteps: [
        'قياس الوزن والطول مستلقياً (< سنتين) ومحيط الرأس OFC بدقة.',
        'توقيع القراءات على مخطط النمو المناسب وتحديد هبوط الوزن قبل الطول أم العكس.',
        'مراجعة بطاقة اللقاحات الوطنية والتغذية التكميلية.',
      ],
      examinationFindings: [
        'انخفاض الوزن تحت المئوي الثالث مع بقاء الطول ومحيط الرأس طبيعيين ← سوء تغذية حاد أو سوء امتصاص.',
      ],
      investigations: [
        'قصة تغذية، فحص وزرع بول، تحاليل داء الزلاقي، صورة دم وحديد.',
      ],
      management: [
        'تحسين التغذية العلاجية وعلاج فقر الدم وإكمال اللقاحات حسب الجدول.',
      ],
      examinerQuestions: [
        {
          question: 'ما اللقاحات المعطاة عند الولادة وعمر شهرين بالجدول العراقي؟',
          answer:
            'الولادة: BCG + OPV0 + HepB. عمر شهرين: الخماسي/السداسي + OPV1 + الروتا + PCV.',
        },
      ],
      pearls: [
        'ظهور اليرقان خلال أول ٢٤ ساعة من الولادة مرضي دائماً (انحلال دم أو إنتان) ويحتاج فحص TSB وفصيلة الدم فوراً.',
      ],
    },
  },
];

export function OsceSection() {
  const [osceMode, setOsceMode] = useState<'stations' | 'history'>('stations');
  const [contentLang, setContentLang] = useState<'en' | 'ar'>('en');
  const [selectedDiscipline, setSelectedDiscipline] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeStationId, setActiveStationId] = useState<string>(OSCE_STATIONS[0].id);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [timerSeconds, setTimerSeconds] = useState<number>(8 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const diagramWrapRef = useRef<HTMLDivElement | null>(null);

  const isEn = contentLang === 'en';

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const filteredStations = useMemo(() => {
    return OSCE_STATIONS.filter((st) => {
      const matchDisc = selectedDiscipline === 'all' || st.discipline === selectedDiscipline;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        `${st.stationTitleEn} ${st.stationTitleAr} ${st.en.clinicalPresentation} ${st.ar.clinicalPresentation} ${st.sourceText}`
          .toLowerCase()
          .includes(q);
      return matchDisc && matchQuery;
    });
  }, [selectedDiscipline, searchQuery]);

  const activeStation = useMemo(() => {
    return (
      filteredStations.find((st) => st.id === activeStationId) ||
      filteredStations[0] ||
      OSCE_STATIONS[0]
    );
  }, [filteredStations, activeStationId]);

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const toggleChecklistStep = (stepKey: string) => {
    setCheckedSteps((prev) => ({...prev, [stepKey]: !prev[stepKey]}));
  };

  const localized = activeStation ? (isEn ? activeStation.en : activeStation.ar) : null;
  const completedStepsCount =
    activeStation && localized
      ? localized.checklistSteps.filter((_, i) => checkedSteps[`${activeStation.id}-${i}`]).length
      : 0;

  return (
    <div className="space-y-6" dir={isEn ? 'ltr' : 'rtl'}>
      {/* Header Banner */}
      <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FCF8E8] dark:bg-[#2A2111] px-3.5 py-1 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24] border border-[#E5D9AD] dark:border-[#3A301A]">
              <Award className="h-3.5 w-3.5 text-[#9E7316]" />
              <span>{isEn ? 'Medical Curricula · Comprehensive OSCE' : 'المناهج الطبية · OSCE الشامل'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
              {isEn
                ? 'OSCE Clinical Stations (Surgery · Medicine · OB/GYN · Pediatrics)'
                : 'محطات الأوسكي السريري الشامل (جراحة · باطنية · نسائية · أطفال)'}
            </h1>
            <p className="text-sm text-[#6B5A32] dark:text-[#C5B488] max-w-3xl">
              {isEn
                ? 'Complete OSCE stations with visual test & radiology schematics (AXR, CXR, CT Head, ABPI, CTG, Growth/Bilirubin), examiner checklists, viva Q&A, and 8-minute station timer.'
                : 'محطات أوسكي السريرية الكاملة مع صور الفحوصات والأشعة والتحاليل التوضيحية، قائمة تدقيق الممتحنين، أسئلة اللجنة، ومؤقت ٨ دقائق.'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <EhaBrandBadge variant="corner" />
            <div className="inline-flex items-center rounded-xl border border-[#D9A74A] bg-[#FCF8E8] dark:bg-[#161209] p-1">
              <Languages className="h-4 w-4 text-[#9E7316] mx-1.5" />
              <button
                type="button"
                onClick={() => setContentLang('en')}
                className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  isEn ? 'bg-[#9E7316] text-white' : 'text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setContentLang('ar')}
                className={`rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  !isEn ? 'bg-[#9E7316] text-white' : 'text-[#5C4B24] dark:text-[#D4C59A]'
                }`}
              >
                العربية
              </button>
            </div>
          </div>
        </div>

        {/* OSCE Primary Mode Switcher: Examination Stations vs Taking History */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E5D9AD] dark:border-[#334155] pt-4">
          <button
            type="button"
            onClick={() => setOsceMode('stations')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              osceMode === 'stations'
                ? 'border-[#9E7316] bg-[#9E7316] text-white shadow-sm'
                : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#9E7316]'
            }`}
          >
            <Stethoscope className="h-4 w-4" />
            <span>{isEn ? 'Clinical Exam Stations (12)' : 'محطات الفحص السريري (١٢ محطة)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setOsceMode('history')}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              osceMode === 'history'
                ? 'border-[#2E6B3E] bg-[#2E6B3E] text-white shadow-sm'
                : 'border-[#E5D9AD] dark:border-[#334155] bg-[#FCF8E8] dark:bg-[#0F172A] text-[#5C4B24] dark:text-[#CBD5E1] hover:border-[#2E6B3E]'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            <span>
              {isEn
                ? 'Taking History (Templates + What/Why/How + Checklist)'
                : 'أخذ القصة السريرية Taking History (نماذج + ماذا/لماذا/شلون نسأل + جك لست)'}
            </span>
          </button>
        </div>

        {/* Filters, Search & OSCE Station Timer */}
        {osceMode === 'stations' && (
        <div className="mt-4 flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between border-t border-[#E5D9AD] dark:border-[#334155] pt-4">
          <div className="flex flex-wrap gap-2">
            {[
              {
                id: 'all',
                label: isEn ? `All Branches (${OSCE_STATIONS.length})` : `كل الفروع (${OSCE_STATIONS.length})`,
              },
              {id: 'surgery', label: isEn ? 'Surgery' : 'الجراحة'},
              {id: 'medicine', label: isEn ? 'Internal Medicine' : 'الباطنية'},
              {id: 'obgyn', label: isEn ? 'OB/GYN' : 'النسائية والتوليد'},
              {id: 'pediatrics', label: isEn ? 'Pediatrics' : 'الأطفال'},
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedDiscipline(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer border ${
                  selectedDiscipline === tab.id
                    ? 'bg-[#9E7316] text-white border-[#825D10]'
                    : 'bg-[#FCF8E8] dark:bg-[#161209] text-[#5C4B24] dark:text-[#E5D9AD] border-[#E5D9AD] dark:border-[#3A301A] hover:bg-[#F3E8C8]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 8-Min OSCE Timer */}
            <div className="flex items-center gap-2 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1.5">
              <Clock className="h-4 w-4 text-[#9E7316]" />
              <span
                dir="ltr"
                className={`font-mono text-sm font-bold ${
                  timerSeconds <= 60 ? 'text-[#B91C1C]' : 'text-[#241C0B] dark:text-[#FAF3DC]'
                }`}
              >
                {formatClock(timerSeconds)}
              </span>
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="rounded bg-[#9E7316] p-1 text-white hover:bg-[#825D10] cursor-pointer"
                title={timerRunning ? 'Pause' : 'Start 8-min Timer'}
              >
                {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSeconds(8 * 60);
                }}
                className="rounded border border-[#E5D9AD] p-1 text-[#6B5A32] hover:text-[#241C0B] cursor-pointer"
                title="Reset 8:00"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="relative min-w-[230px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E7316]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search stations, signs, tests...' : 'ابحث في المحطات والعلامات...'}
                className="w-full rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] py-2 pl-9 pr-3 text-xs text-[#241C0B] dark:text-[#FAF3DC] focus:border-[#9E7316] focus:outline-none"
              />
            </div>
          </div>
        </div>
        )}
      </div>

      {osceMode === 'history' ? (
        <OsceTakingHistoryPanel isEn={isEn} />
      ) : (
      /* Main Grid: Stations List & Active Station Detail */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <h2 className="text-xs font-bold text-[#5C4B24] dark:text-[#E5D9AD] px-1">
            {isEn
              ? `Available OSCE Stations (${filteredStations.length})`
              : `محطات الأوسكي المتاحة (${filteredStations.length})`}
          </h2>
          <div className="space-y-2.5 max-h-[760px] overflow-y-auto pr-1">
            {filteredStations.map((st) => {
              const isSelected = st.id === activeStation?.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStationId(st.id)}
                  className={`w-full ${isEn ? 'text-left' : 'text-right'} rounded-xl border p-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#9E7316] bg-[#FFFDF6] dark:bg-[#261F10] shadow-sm ring-1 ring-[#9E7316]'
                      : 'border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] hover:border-[#9E7316]/50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-[#9E7316]">
                      {isEn ? st.disciplineNameEn : st.disciplineNameAr}
                    </span>
                    <span className="rounded bg-[#FCF8E8] dark:bg-[#161209] px-2 py-0.5 text-[10px] font-bold text-[#6B5A32] dark:text-[#C5B488] border border-[#E5D9AD] dark:border-[#3A301A]">
                      OSCE
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] line-clamp-2">
                    {isEn ? st.stationTitleEn : st.stationTitleAr}
                  </h3>
                  <p className="mt-1 text-[11px] text-[#6B5A32] dark:text-[#C5B488] line-clamp-1">
                    {st.sourceText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {activeStation && localized && (
            <div className="rounded-2xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="border-b border-[#E5D9AD] dark:border-[#3A301A] pb-4">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FCF8E8] dark:bg-[#2A2111] px-2.5 py-1 text-xs font-semibold text-[#7D5A0E] dark:text-[#FBBF24] border border-[#E5D9AD] dark:border-[#3A301A]">
                    <Stethoscope className="h-3.5 w-3.5 text-[#9E7316]" />
                    <span>{isEn ? activeStation.disciplineNameEn : activeStation.disciplineNameAr}</span>
                  </span>
                  <span className="text-xs font-medium text-[#6B5A32] dark:text-[#C5B488]">
                    {activeStation.sourceText}
                  </span>
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                  {isEn ? activeStation.stationTitleEn : activeStation.stationTitleAr}
                </h2>
              </div>

              {/* Clinical Presentation Scenario */}
              <div className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 sm:p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                  <ClipboardList className="h-4 w-4" />
                  <span>{isEn ? 'Clinical Case Vignette' : 'السيناريو السريري (Clinical Presentation)'}</span>
                </div>
                <p className="text-sm text-[#241C0B] dark:text-[#FAF3DC] leading-relaxed">
                  {localized.clinicalPresentation}
                </p>
              </div>

              {/* Visual Clinical Tests, Imaging & Lab Panel Diagram */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24]">
                    {isEn
                      ? `Visual Tests & Clinical Schematic: ${activeStation.diagramTitleEn}`
                      : `صور الفحوصات والاختبارات السريرية: ${activeStation.diagramTitleAr}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const svg = diagramWrapRef.current?.querySelector('svg') || null;
                      exportSvgElementAsPng(svg, `OSCE-${activeStation.id}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9AD] dark:border-[#4B3E22] bg-[#FCF8E8] dark:bg-[#161209] px-3 py-1 text-xs font-semibold text-[#8A6212] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isEn ? 'Save Test Chart PNG' : 'حفظ اللوحة PNG'}</span>
                  </button>
                </div>
                <div ref={diagramWrapRef} dir="ltr">
                  <OsceDiagramView diagramId={activeStation.diagramId} />
                </div>
              </div>

              {/* Interactive OSCE Examiner Checklist */}
              <div className="rounded-xl border border-[#A7F3D0] dark:border-[#047857] bg-[#ECFDF5]/60 dark:bg-[#064E3B]/20 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#2E6B3E] dark:text-[#6EE7B7] flex items-center gap-2">
                    <CheckSquare className="h-4 w-4" />
                    <span>{isEn ? 'Examiner OSCE Checklist' : 'قائمة خطوات الفحص السريري (Checklist)'}</span>
                  </h3>
                  <span className="font-mono text-xs font-bold text-[#2E6B3E] dark:text-[#6EE7B7]">
                    {completedStepsCount} / {localized.checklistSteps.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {localized.checklistSteps.map((step, idx) => {
                    const key = `${activeStation.id}-${idx}`;
                    const checked = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleChecklistStep(key)}
                        className={`flex w-full items-start gap-2.5 rounded-lg border p-2.5 ${
                          isEn ? 'text-left' : 'text-right'
                        } text-xs sm:text-sm transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#2E6B3E] bg-[#D1FAE5]/60 dark:bg-[#065F46]/40 text-[#065F46] dark:text-[#6EE7B7]'
                            : 'border-[#E5D9AD] dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] text-[#241C0B] dark:text-[#FAF3DC]'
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
              </div>

              {/* Examination Findings */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
                  <Eye className="h-4 w-4 text-[#9E7316]" />
                  <span>{isEn ? 'Expected Clinical Findings' : 'العلامات السريرية وفحص المريض'}</span>
                </h3>
                <ul className="space-y-2">
                  {localized.examinationFindings.map((finding, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-[#E5D9AD]/60 dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                    >
                      <CheckCircle className="h-4 w-4 text-[#2E6B3E] shrink-0 mt-0.5" />
                      <span>{finding}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Investigations */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#9E7316]" />
                  <span>{isEn ? 'Diagnostic Tests & Investigations' : 'الاستقصاءات والتحاليل المطلوبة'}</span>
                </h3>
                <ul className="space-y-2">
                  {localized.investigations.map((inv, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-[#E5D9AD]/60 dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                    >
                      <ChevronRight className="h-4 w-4 text-[#9E7316] shrink-0 mt-0.5" />
                      <span>{inv}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Management Plan */}
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#241C0B] dark:text-[#FAF3DC] flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-[#9E7316]" />
                  <span>{isEn ? 'Management Plan' : 'خطة التدبير والعلاج السريري'}</span>
                </h3>
                <ul className="space-y-2">
                  {localized.management.map((mgmt, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-lg border border-[#E5D9AD]/60 dark:border-[#3A301A] bg-[#FFFDF6] dark:bg-[#1E190E] p-3 text-xs sm:text-sm text-[#241C0B] dark:text-[#FAF3DC]"
                    >
                      <CheckCircle className="h-4 w-4 text-[#2E6B3E] shrink-0 mt-0.5" />
                      <span>{mgmt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Examiner Viva Q&A */}
              <div className="space-y-3 pt-2 border-t border-[#E5D9AD] dark:border-[#3A301A]">
                <h3 className="text-sm font-bold text-[#7D5A0E] dark:text-[#FBBF24] flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  <span>{isEn ? 'Examiner Viva Questions & Model Answers' : 'أسئلة لجنة الممتحنين المتوقعة'}</span>
                </h3>
                <div className="space-y-3">
                  {localized.examinerQuestions.map((qa, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#E5D9AD] dark:border-[#3A301A] bg-[#FCF8E8] dark:bg-[#161209] p-4 space-y-1.5"
                    >
                      <div className="text-xs font-bold text-[#241C0B] dark:text-[#FAF3DC]">
                        {isEn ? `Q${idx + 1}: ` : `سؤال ${idx + 1}: `}
                        {qa.question}
                      </div>
                      <div className="text-xs text-[#6B5A32] dark:text-[#C5B488] leading-relaxed">
                        <span className="font-semibold text-[#7D5A0E] dark:text-[#FBBF24]">
                          {isEn ? 'Answer: ' : 'الجواب النموذجي: '}
                        </span>
                        {qa.answer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pearls */}
              <div className="rounded-xl border border-[#FCD34D] dark:border-[#78350F] bg-[#FFFBEB] dark:bg-[#78350F]/25 p-4 space-y-2">
                <div className="text-xs font-bold text-[#92400E] dark:text-[#FDE68A]">
                  {isEn ? 'High-Yield Exam Pearls' : 'خلاصة الممتحن (Exam Pearls)'}
                </div>
                <ul className="space-y-1.5 text-xs text-[#5C4B24] dark:text-[#FAF3DC]">
                  {localized.pearls.map((p, idx) => (
                    <li key={idx}>• {p}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}
