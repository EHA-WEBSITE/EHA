import {CurriculumDiscipline} from './curriculumTypes';

export const PHARMACOLOGY_DISCIPLINE: CurriculumDiscipline = {
  id: 'pharmacology',
  badgeLabel: 'الفارماكولوجي الشامل',
  titleAr: 'قسم الفارماكولوجي الشامل والمبسّط',
  titleEn: 'Complete Clinical Pharmacology',
  subtitle:
    'شرح جميع أبواب الفارماكولوجي بالتفصيل وبأسلوب سلس مع الآليات، الاستخدامات، الأعراض الجانبية، الترياقات، والرسوم التوضيحية.',
  curriculumSource: 'منهج الفارماكولوجي السريري الشامل — من الأساسيات إلى جميع الأجهزة',
  quickPrompts: [
    'اشرح الأدوية الخافضة للضغط وآلية كل مجموعة ببساطة مع جدول مقارنة',
    'قارن بين مضادات التخثر Warfarin و Heparin و DOACs مع الترياق لكل واحد',
    'فصّل المضادات الحيوية التي تغطي البكتيريا اللاهوائية والـ MRSA والـ Pseudomonas',
    'اشرح أدوية السكري الحديثة (SGLT2i, GLP-1, Metformin, Insulin) بشكل مبسط',
  ],
  topics: [
    {
      id: 'pharma-pk-pd',
      titleAr: 'أساسيات حركية وديناميكية الدواء (PK & PD)',
      titleEn: 'Pharmacokinetics & Pharmacodynamics',
      category: 'الأساسيات العامة',
      summarySimple:
        'حركية الدواء (PK) تعني ماذا يفعل الجسم بالدواء: امتصاص، توزيع، استقلاب، وطرح (ADME). أما ديناميكية الدواء (PD) فتعني ماذا يفعل الدواء بالجسم عبر المستقبلات (Agonist vs Antagonist) والجرعة الفعالة مقابل السمّية.',
      keyPoints: [
        'الامتصاص (Absorption): يعتمد على الذوبان بالدهون و pH الوسط (الحمض الضعيف يمتص بالوسط الحامضي والقاعدة الضعيفة بالقاعدي) والتوافر الحيوي (Bioavailability F = 100% بالوريد IV).',
        'حجم التوزيع (Vd): كلما زاد Vd (مثل الكلوروكين والديجوكسين) يعني أن الدواء يتركز بالأنسجة ويصعب سحبه بغسل الكلى.',
        'الاستقلاب (Metabolism): المرحلة الأولى Phase I (CYP450 أكسدة واختزال) والمرحلة الثانية Phase II (اقتران Conjugation لجعل الدواء ذائباً بالماء).',
        'تثبيط أو تحفيز CYP450: المحفزات (Inducers: Rifampin, Carbamazepine, Phenytoin) تقلل مستوى الأدوية؛ المثبطات (Inhibitors: Ciprofloxacin, Erythromycin, Cimetidine, Azoles) ترفع سمّية الأدوية.',
        'النافذة العلاجية (Therapeutic Index = TD50 / ED50): الأدوية ذات النافذة الضيقة تحتاج مراقبة دقيقة مثل Warfarin و Digoxin و Lithium و Aminoglycosides و Theophylline.',
      ],
      managementOrRules: [
        'جرعة التحميل (Loading Dose) = (Vd × التركيز المطلوب) / F — تعتمد على حجم التوزيع فقط حتى مع فشل الكلى.',
        'جرعة الصيانة (Maintenance Dose) = (Clearance × التركيز) / F — تعتمد على تصفية الكبد والكلى وتُخفّض في الفشل الكلوي.',
        'حالة الثبات (Steady State) تحتاج 4 إلى 5 أنصاف عمر (4–5 × t1/2).',
        'Zero-Order Kinetics (كمية ثابتة تُطرح بالساعة مثل Phenytoin, Ethanol, Aspirin بجرعات عالية) تسبب قفزات سمّية خطيرة عند زيادة الجرعة.',
      ],
      examPearls: [
        'أدوية Phase II تبقى آمنة نسبياً لكبار السن لأن الاقتران يتأثر أقل من CYP450.',
        'مثال سريع: مريض يأخذ Warfarin وبدأ Rifampin ← ينخفض الـ INR وقد تحدث جلطة! وإذا أخذ Ciprofloxacin ← يرتفع INR ويحدث نزيف.',
      ],
      comparison: {
        title: 'مقارنة المحفزات والمثبطات لإنزيمات CYP450',
        headers: ['المجموعة', 'أشهر الأدوية', 'الأثر السريري'],
        rows: [
          ['محفزات (Inducers)', 'Rifampin, Phenytoin, Carbamazepine, Phenobarbital', 'تسرّع تكسير الأدوية وتُفشل مفعول حبوب منع الحمل والوارفارين'],
          ['مثبطات (Inhibitors)', 'Macrolides, Azoles, Cimetidine, Amiodarone, Ritonavir', 'تبطئ التكسير وترفع تركيز الأدوية فتسبب سمّية واضحة'],
        ],
      },
      diagramId: 'pk_curves',
      diagramTitle: 'منحنى الجرعة والاستجابة (Potency vs Efficacy & Therapeutic Window)',
      diagramExplain:
        'يوضح الرسم الفرق بين الفعالية القصوى (Efficacy) والقوة (Potency)، وشكل الـ Agonist الكامل والجزئي والمثبط التنافسي، والنافذة العلاجية الآمنة.',
      keywords: ['pharmacokinetics', 'pharmacodynamics', 'adme', 'cyp450', 'half life', 'loading dose', 'حركية الدواء'],
    },
    {
      id: 'pharma-ans',
      titleAr: 'أدوية الجهاز العصبي اللاإرادي (Cholinergic & Adrenergic)',
      titleEn: 'Autonomic Nervous System Pharmacology',
      category: 'الجهاز العصبي اللاإرادي',
      summarySimple:
        'الجهاز اللاإرادي ينقسم إلى الودي (Sympathetic — الكر والفر عبر النورأدرينالين) والنظير ودي (Parasympathetic — الراحة والهضم عبر الأسيتيل كولين). فهم المستقبلات α و β و M يحل ٨٠٪ من أسئلة الفارما بسهولة.',
      keyPoints: [
        'المستقبلات الكولينية (Muscarinic M1-M3): تحفيزها يسبب DUMBBELSS (إسهال، تبول، تضيق حدقة، بطء قلب، تشنج قصبي، زيادة إفرازات). مثال: Pilocarpine للزرق و Neostigmine للـ Myasthenia Gravis.',
        'مضادات الكولين (Atropine): توقف تأثيرات M فتوسع الحدقة، تسرّع القلب، تجفف الفم، وتحبس البول — الترياق الأساسي لتسمم المبيدات الفسفورية (Organophosphates) مع Pralidoxime.',
        'الأدرينالين (Epinephrine): يحفز α1 (تضييق أوعية ورفع الضغط)، β1 (زيادة ضربات وقوة القلب)، و β2 (توسيع القصبات) — الدواء الأول للـ Anaphylaxis بالعضل.',
        'النورأدرينالين (Norepinephrine): α1 > β1 (قوي جداً في Septic Shock لرفع الضغط مع بطء نبض انعكاسي).',
        'حاصرات بيتا (Beta Blockers): الانتقائية β1 (Atenolol, Metoprolol, Bisoprolol) آمنة نسبياً بالربو، بينما غير الانتقائية (Propranolol) تُمنع في الربو والـ Prinzmetal angina.',
      ],
      managementOrRules: [
        'في الصدمة التحسسية (Anaphylaxis): Epinephrine IM 0.3–0.5 mg في منتصف الفخذ فوراً.',
        'في تسمم Organophosphates: Atropine أولاً لتجفيف الرئة (حتى تختفي الخراخر الرئوية) ثم Pralidoxime (2-PAM) لإعادة تنشيط الإنزيم.',
        'في Pheochromocytoma: يُعطى حاصر ألفا (Phenoxybenzamine) أولاً قبل حاصر بيتا لمنع أزمة ارتفاع الضغط القاتلة.',
      ],
      examPearls: [
        'Propranolol يغطي أعراض هبوط السكر (الخفقان والرجفة) ما عدا التعرق (لأن التعرق M3 كوليني!).',
        'Tamsulosin يحصر α1A في البروستات بدون هبوط ضغط شديد مثل Prazosin.',
      ],
      diagramId: 'ans_receptors',
      diagramTitle: 'خريطة المستقبلات الودية ونظير الودية والأدوية المؤثرة عليها',
      diagramExplain:
        'رسم تفصيلي للناقلات العصبية (ACh و NE) ومستقبلات N و M و α1 و β1 و β2 في القلب والقصبات والأوعية والحدقة.',
      keywords: ['ans', 'cholinergic', 'adrenergic', 'atropine', 'epinephrine', 'beta blocker', 'اللاإرادي'],
    },
    {
      id: 'pharma-cvs',
      titleAr: 'أدوية القلب والأوعية الدموية والضغط',
      titleEn: 'Cardiovascular & Antihypertensive Drugs',
      category: 'القلب والأوعية',
      summarySimple:
        'تعمل أدوية الضغط والقلب عبر أربعة محاور: إيقاف محور الرينين-أنجيوتنسين (ACEi/ARBs)، توسيع الأوعية (CCB/Nitrates)، تهدئة القلب (Beta Blockers)، أو طرد السوائل (Diuretics).',
      keyPoints: [
        'ACE Inhibitors (Lisinopril, Enalapril, Captopril): تمنع تحويل Angiotensin I إلى II وتحمي الكلية في السكري. أعراضها المميزة: سعال جاف (بسبب Bradykinin)، ارتفاع البوتاسيوم، الوذمة الوعائية، وتُمنع بالحمل وتضيق الشريان الكلوي الثنائي.',
        'ARBs (Losartan, Valsartan, Candesartan): نفس فوائد ACEi لكن بدون سعال جاف (لا ترفع البراديكينين).',
        'حاصرات قنوات الكالسيوم: DHP (Amlodipine, Nifedipine) توسع الشرايين وتسبب وذمة كاحل؛ Non-DHP (Verapamil, Diltiazem) تبطئ عقدة AV القلبية وتسبب إمساكاً.',
        'النيترات (Nitroglycerin, Isosorbide): توسع الأوردة فتقلل Preload وتخفف ألم الذبحة الصدرية — يُمنع جمعها مع Sildenafil خلال ٢٤-٤٨ ساعة لتجنب هبوط الضغط الحاد.',
        'أدوية تزيد البقاء في عجز القلب (HFrEF Mortality Benefit): ACEi/ARNI + Beta-blocker (Carvedilol/Bisoprolol/Metoprolol succinate) + Spironolactone + SGLT2i (Dapagliflozin/Empagliflozin).',
      ],
      managementOrRules: [
        'Digoxin يحسّن الأعراض ولا يقلل الوفيات؛ يرفع سمّيته نقص البوتاسيوم (Hypokalemia) وفشل الكلى، وترياقه Digibind.',
        'Amiodarone مضاد اضطراب نظم واسع الطيف: يفحص الطبيب له الرئة والغدة الدرقية والكبد والقرنية دورياً (PFT, TFT, LFT).',
      ],
      examPearls: [
        'أفضل خافض ضغط آمن في الحمل: Labetalol، Methyldopa، و Nifedipine؛ بينما ACEi/ARBs تسبب تشوهات كلوية للجنين.',
        'Adenosine هو علاج الخط الأول للـ SVT (يُعطى حقنة سريعة بالوريد مع رفع الذراع لأنه يتحلل خلال ١٠ ثوانٍ).',
      ],
      diagramId: 'cvs_raas_bp',
      diagramTitle: 'نظام الرينين-أنجيوتنسين (RAAS) ومواقع عمل أدوية الضغط',
      diagramExplain:
        'رسم يربط الكبد والكلى والرئة ومواقع تدخل حاصرات بيتا، ACEi، ARBs، وحاصرات الألدوستيرون.',
      keywords: ['acei', 'arbs', 'hypertension', 'heart failure', 'amlodipine', 'digoxin', 'amiodarone', 'الضغط', 'القلب'],
    },
    {
      id: 'pharma-diuretics',
      titleAr: 'المدرات البولية ومواقع عملها بالنفرون',
      titleEn: 'Diuretics Along the Nephron',
      category: 'الكلى والمدرات',
      summarySimple:
        'المدرات البولية تطرد الصوديوم والماء من مناطق مختلفة بالوحدة الكلوية (النفرون). معرفة موقع عمل كل مدر يحدد قوته وأثره على البوتاسيوم والكالسيوم.',
      keyPoints: [
        'المدرات التناضحية (Mannitol): تعمل في الأنبوب القريب (PCT) — تسحب الماء لتقليل ضغط الدماغ والعين؛ تُمنع في وذمة الرئة وعجز القلب.',
        'مدرات العروة (Loop: Furosemide, Bumetanide): أقوى المدرات على الإطلاق! تحصر Na-K-2Cl في الطرف الصاعد السميك من عروة هنلي. تطرد الكالسيوم (مفيدة بفرط الكالسيوم) وتسبب نقص البوتاسيوم، القلاء الاستقلابي، وسمّية الأذن.',
        'الثيازيد (Thiazides: Hydrochlorothiazide, Chlorthalidone): تحصر Na-Cl في الأنبوب البعيد (DCT). تحبس الكالسيوم (مفيدة لمنع حصوات الكالسيوم!) وتسبب ارتفاع السكر والدهون واليوريك (نقرص).',
        'الحافظة للبوتاسيوم (Spironolactone, Eplerenone, Amiloride): تعمل بالأنبوب الجامع، تحفظ البوتاسيوم وتقلل الوفيات في عجز القلب وتُعالج استسقاء الكبد.',
      ],
      managementOrRules: [
        'مريض حساسية السلفا: جميع المدرات ما عدا Ethacrynic acid قد تتحفز معها الحذر، و Ethacrynic acid أكثرهم سمّية للأذن.',
        'الأربعة الكبار التي ترفع الكالسيوم بالدم مع الثيازيد تحفظ كـ "Loops Lose Calcium" بينما الثيازيد يحفظه.',
      ],
      examPearls: [
        'Acetazolamide يثبط Carbonic Anhydrase في PCT ويسبب الحماض الاستقلابي؛ يستخدم في داء المرتفعات (Mountain Sickness) والزرق.',
      ],
      diagramId: 'diuretic_nephron',
      diagramTitle: 'خريطة النفرون الكلوي ومواقع عمل المدرات الخمسة',
      diagramExplain:
        'رسم توضيحي للوحدة الكلوية (PCT, Loop of Henle, DCT, Collecting Duct) وأثر كل مدر على الصوديوم والبوتاسيوم والكالسيوم.',
      keywords: ['diuretics', 'furosemide', 'thiazide', 'spironolactone', 'mannitol', 'nephron', 'المدرات'],
    },
    {
      id: 'pharma-antimicrobials',
      titleAr: 'المضادات الحيوية والميكروبية بالتفصيل',
      titleEn: 'Antibiotics & Antimicrobials',
      category: 'المضادات الحيوية',
      summarySimple:
        'المضادات الحيوية تقسم حسب هدفها في الخلية البكتيرية: الجدار الخلوي (بنسلينات وسيفالوسبورينات وفانكومايسين)، الريبوسوم 30S/50S (ماكروليد، أمينوغليكوسيد، تتراسايكلين)، أو الحمض النووي (فلوروكينولون وميترونيدازول).',
      keyPoints: [
        'مثبطات الجدار الخلوي (Cell Wall — قاتلة Bactericidal): البنسلينات (Amoxicillin, Pip-Tazo للزائفة)، السيفالوسبورينات (Ceftriaxone الجيل 3 للسحايا، Ceftazidime/Cefepime للزائفة)، الكاربابينيمات (Meropenem أوسعها طيفاً)، و Vancomycin للـ MRSA (يسبب Red Man Syndrome إذا حُقن بسرعة).',
        'مثبطات 30S: الأمينوغليكوسيدات (Gentamicin, Amikacin للغرام السالب الهوائي — سمية كلوية وسمعية) والتتراسايكلينات (Doxycycline ممنوع بالحامل وتحت 8 سنوات لتلون الأسنان).',
        'مثبطات 50S: الماكروليدات (Azithromycin لالتهاب الرئة اللانمطي)، Clindamycin (للاهوائيات فوق الحجاب الحاجز، يرتبط بـ C. difficile)، و Linezolid (يغطي VRE و MRSA وقد يسبب متلازمة السيروتونين).',
        'مثبطات DNA: الفلوروكينولونات (Ciprofloxacin, Levofloxacin — قد تسبب تمزق وتر أخيل وتطيل QT)، و Metronidazole (للاهوائيات تحت الحجاب الحاجز والطفيليات — يسبب تفاعل Disulfiram مع الكحول).',
      ],
      managementOrRules: [
        'علاج C. difficile: إيقاف المضاد المسبب + إعطاء Vancomycin فموي أو Fidaxomicin.',
        'التهاب السحايا الجرثومي بالبالغين: Ceftriaxone + Vancomycin (+ Ampicillin فوق 50 سنة لتغطية Listeria).',
      ],
      examPearls: [
        'Cefazolin (جيل 1) هو المفضل للوقاية الجراحية؛ Ceftaroline (جيل 5) الوحيد من السيفالوسبورينات الذي يغطي MRSA.',
        'Rifampin يلون البول والدموع باللون البرتقالي المحمر وهو آمن للوقاية لمخالطي التهاب السحايا بالمكورات السحائية.',
      ],
      diagramId: 'antibiotic_targets',
      diagramTitle: 'أهداف المضادات الحيوية داخل الخلية البكتيرية (Cell Wall / 30S / 50S / DNA)',
      diagramExplain:
        'مخطط بصري للخلية البكتيرية يبين بدقة أي مجموعة تستهدف الجدار، وأيها تستهدف الريبوسوم 30S و 50S، وأيها توقف الحمض النووي وحمض الفوليك.',
      keywords: ['antibiotics', 'penicillin', 'vancomycin', 'mrsa', 'pseudomonas', 'metronidazole', 'المضادات الحيوية'],
    },
    {
      id: 'pharma-anticoag',
      titleAr: 'مميعات الدم ومضادات الصفيحات والتخثر',
      titleEn: 'Anticoagulants, Antiplatelets & Thrombolytics',
      category: 'الدم والتخثر',
      summarySimple:
        'تنقسم مميعات الدم إلى مضادات الصفيحات (تمنع الجلطة الشريانية كالقلب والدماغ) ومضادات التخثر (تمنع الجلطة الوريدية والرجفان الأذيني عبر إيقاف عوامل التخثر).',
      keyPoints: [
        'مضادات الصفيحات: Aspirin يثبط COX-1 بشكل لا رجعة فيه؛ Clopidogrel و Ticagrelor يحصران مستقبل P2Y12 (مزدوج DAPT بعد القسطرة والدعامات).',
        'Heparin (UFH): ينشط Antithrombin III، يتابع عبر aPTT، آمن في الحمل وفشل الكلى، وترياقه Protamine Sulfate (قد يسبب HIT نقص صفيحات خطير).',
        'LMWH (Enoxaparin): يثبط Factor Xa غالباً، لا يحتاج متابعة روتينية، لكن يتراكم في فشل الكلى.',
        'Warfarin: يثبط فيتامين K (عوامل 2، 7، 9، 10 وبروتين C & S)، يتابع عبر INR، ممنوع بالحمل؛ عند بدئه يرتفع التخثر مؤقتاً لذا يُعطى Heparin معه كجسر (Bridge). ترياقه Vitamin K + PCC.',
        'DOACs (Apixaban, Rivaroxaban = مثبطات Xa؛ Dabigatran = مثبط Thrombin): لا تحتاج INR، ترياقها Andexanet alfa أو Idarucizumab.',
      ],
      managementOrRules: [
        'عند حدوث نزيف مهدد للحياة مع الوارفارين (INR مرتفع): أوقف الوارفارين وأعطِ Vitamin K وريدياً مع 4-Factor PCC فوراً.',
        'حالة HIT (نقص صفيحات بعد الهيبارين): أوقف كل الهيبارين فوراً وحوّل المريض إلى Argatroban أو Bivalirudin.',
      ],
      examPearls: [
        'Alteplase (tPA) يُعطى للجلطة الدماغية الإقفارية خلال 4.5 ساعات بعد نفي النزيف بالـ CT scan.',
      ],
      diagramId: 'coagulation_cascade',
      diagramTitle: 'شلال التخثر ومواقع عمل Heparin و Warfarin و DOACs و tPA',
      diagramExplain:
        'رسم يوضح المسار الداخلي والخارجي والمشترك (Factor X و Thrombin و Fibrin) وأين يوقف كل دواء المسار وترياقه.',
      keywords: ['warfarin', 'heparin', 'enoxaparin', 'apixaban', 'aspirin', 'inr', 'aptt', 'المميعات'],
    },
    {
      id: 'pharma-endocrine',
      titleAr: 'أدوية السكري والغدد الصماء والستيرويدات',
      titleEn: 'Endocrine, Diabetes & Corticosteroid Pharmacology',
      category: 'الغدد الصماء',
      summarySimple:
        'يغطي أدوية السكري الفموية والأنسولين بأنواعه، وأدوية الغدة الدرقية (فرط أو خمول)، والكورتيكوستيرويدات وآلية تقليلها التدريجي.',
      keyPoints: [
        'Metformin: الخط الأول للسكري النوع 2، يقلل تصنيع السكر بالكبد ويزيد الحساسية؛ قد يسبب نقص فيتامين B12 و Lactic Acidosis إذا كان eGFR < 30.',
        'SGLT2 Inhibitors (Empagliflozin, Dapagliflozin): تطرح السكر بالبول وتحمي القلب والكلى بشكل مذهل؛ ترفع خطر التهابات الفطريات والحماض الكيتوني سوي السكر.',
        'GLP-1 Agonists (Liraglutide, Semaglutide): تحفز الأنسولين وتنقص الوزن وتبطئ المعدة؛ ممنوعة بتاريخ عائلي لسرطان الدرقية النخاعي MTC.',
        'أنواع الأنسولين: سريع جداً (Lispro, Aspart مع الأكل 15 د)، قصير (Regular للـ DKA بالوريد)، متوسط (NPH)، وطويل بدون ذروة (Glargine, Detemir).',
        'أدوية فرط الدرقية: Methimazole (الأساسي خارج الثلث الأول للحمل) و Propylthiouracil (PTU المفضل بالثلث الأول للحمل وعاصفة الدرقية لأنه يمنع تحويل T4 لـ T3 أيضاً).',
      ],
      managementOrRules: [
        'علاج عاصفة الدرقية (Thyroid Storm) بالترتيب: Propranolol ثم PTU ثم يود Lugol (بعد ساعة من PTU) ثم Hydrocortisone.',
        'الستيرويدات لأكثر من أسبوعين تُوقف بالتدريج (Taper) لتجنب أزمة الغدة الكظرية (Adrenal Crisis).',
      ],
      examPearls: [
        'Sulfonylureas (Glimepiride, Glibenclamide) تسبب هبوط سكر وزيادة وزن، بعكس Metformin و SGLT2i و GLP-1.',
      ],
      diagramId: 'endocrine_pancreas',
      diagramTitle: 'منحنى عمل أنواع الأنسولين + محور أدوية السكري والدرقية',
      diagramExplain:
        'رسم مقارن لبداية وذروة ومدة عمل أنواع الأنسولين الأربعة مع مواقع عمل الأدوية الفموية في البنكرياس والكبد والكلية.',
      keywords: ['insulin', 'metformin', 'sglt2', 'glp1', 'thyroid', 'ptu', 'steroids', 'السكري', 'الأنسولين'],
    },
    {
      id: 'pharma-cns',
      titleAr: 'أدوية الجهاز العصبي المركزي والسموم والترياقات',
      titleEn: 'CNS Pharmacology & Emergency Antidotes',
      category: 'الأعصاب والسموم',
      summarySimple:
        'يشمل أدوية الصرع والاكتئاب والذهان والمسكنات الأفيونية والتخدير، بالإضافة إلى جدول الترياقات الطارئة التي يُسأل عنها دائماً في الامتحانات والمستشفيات.',
      keyPoints: [
        'الصرع: Sodium Valproate (شامل لكن خطير بالحمل يسبب تشوه الأنبوب العصبي)، Carbamazepine (للنوبات البؤرية وألم العصب الخامس)، Lamotrigine و Levetiracetam (خيارات ممتازة وآمنة نسبياً بالحمل).',
        'الاكتئاب: SSRIs (Fluoxetine, Sertraline) الخط الأول، تأخذ 4–6 أسابيع لتعمل؛ جمعها مع MAOIs أو Tramadol/Linezolid يسبب متلازمة السيروتونين (حرارة، تيبس، رمع عضلي).',
        'الأفيونات (Morphine, Fentanyl): تسكن الألم القوي عبر مستقبل Mu وتسبب تثبيط التنفس وتضيق الحدقة بشدة (Pinpoint pupils) — ترياقها Naloxone.',
        'NSAIDs (Ibuprofen, Diclofenac, Ketorolac): تمنع البروستاغلاندين عبر COX فتسبب قرحة معدية وقصور كلوي؛ تمنع بالثلث الثالث للحمل (تغلق القناة الشريانية PDA).',
      ],
      managementOrRules: [
        'تسمم الباراسيتامول (Acetaminophen): الترياق هو N-Acetylcysteine (NAC) خلال 8 ساعات لحماية الكبد بتعويض الجلوتاثيون.',
        'أشهر الترياقات: Benzodiazepines ← Flumazenil؛ Opioid ← Naloxone؛ Beta-blocker ← Glucagon؛ Iron ← Deferoxamine؛ CO ← 100% O2؛ Cyanide ← Hydroxocobalamin.',
      ],
      examPearls: [
        'الباراسيتامول يُعطى للمسنين والحوامل بأمان نسبي لكن الجرعة القصوى اليومية 4 غم (أو 2 غم بمرضى الكبد).',
      ],
      diagramId: 'cns_synapse',
      diagramTitle: 'المشبك العصبي المركزي ومواقع عمل أدوية الاكتئاب والصرع والتخدير',
      diagramExplain:
        'رسم يوضح نواقل GABA و Glutamate و Serotonin و Dopamine وكيف تعمل SSRIs و Benzodiazepines و Antiepileptics.',
      keywords: ['cns', 'antidotes', 'opioids', 'naloxone', 'nac', 'ssri', 'antiepileptics', 'الترياق'],
    },
  ],
};

export const ENGLISH_DISCIPLINE: CurriculumDiscipline = {
  id: 'english',
  badgeLabel: 'تعلم الإنكليزية',
  titleAr: 'أكاديمية تعلم اللغة الإنجليزية بالتفصيل وبأسلوب مبسط',
  titleEn: 'Simplified Comprehensive English Academy',
  subtitle:
    'تعلم الإنجليزية من الصفر حتى الإتقان الأكاديمي والطبي: جميع الأزمنة الـ ١٢، بناء الجملة، حروف الجر، الأفعال المركبة، المحادثة، والمصطلحات الطبية.',
  curriculumSource: 'المنهج التدرّجي الشامل للناطقين بالعربية + الإنجليزية الطبية والأكاديمية',
  quickPrompts: [
    'اشرح الفرق بين Present Perfect و Past Simple بأمثلة بسيطة وواضحة',
    'أعطني أهم القواعد لتكوين جملة إنجليزية صحيحة وتجنب أخطاء العرب الشائعة',
    'علّمني كتابة إيميل رسمي احترافي وأهم جمل المحادثة الطبية بالمستشفى',
    'فصّل الجمل الشرطية الأربعة (Zero, 1st, 2nd, 3rd Conditionals) ببساطة',
  ],
  topics: [
    {
      id: 'eng-tenses',
      titleAr: 'الأزمنة الإنجليزية الـ ١٢ على خط الزمن بشكل مبسط',
      titleEn: 'All 12 English Tenses Visually',
      category: 'القواعد الأساسية',
      summarySimple:
        'اللغة الإنجليزية لها 3 أوقات فقط (ماضي، حاضر، مستقبل) وفي كل وقت 4 أشكال (بسيط، مستمر، تام، تام مستمر) = 12 زمناً. إذا فهمت منطق كل شكل، فلن تحفظها عن ظهر قلب بعد الآن!',
      keyPoints: [
        'البسيط (Simple): يعبر عن الحقائق والعادات في الحاضر (I study)، وحدث انتهى بوقت محدد في الماضي (I studied yesterday)، أو قرار بالمستقبل (I will study).',
        'المستمر (Continuous = be + V-ing): يركز على الحدث أثناء وقوعه واستمراره (I am reading now / was reading when you called).',
        'التام (Perfect = have/has/had + V3): يربط زمنين معاً! المضارع التام (I have lived here for 5 years) حدث بالماضي وله أثر أو استمرار الآن؛ الماضي التام (had + V3) حدث أقدم من حدث ماضٍ آخر.',
        'التام المستمر (Perfect Continuous = have been + V-ing): يركز على طول المدة المستمرة حتى لحظة معينة (I have been studying for 3 hours).',
      ],
      managementOrRules: [
        'القاعدة الذهبية للسؤال والنفي: المضارع البسيط يستخدم do/does (ومع he/she/it يعود الفعل للمصدر: Does she work?). الماضي البسيط يستخدم did (Did you go?).',
        'لا نستخدم صيغة الاستمرار (-ing) غالباً مع أفعال الحالة والشعور (know, believe, love, own, want).',
      ],
      examPearls: [
        'الفرق الذهبي: "I lost my key" (انتهى الأمر بالماضي) vs "I have lost my key" (ما زال ضائعاً ولا أستطيع فتح الباب الآن!).',
      ],
      comparison: {
        title: 'ملخص الأزمنة الأربعة الأكثر استخداماً',
        headers: ['الزمن', 'الصيغة', 'متى نستخدمه؟', 'مثال'],
        rows: [
          ['Present Simple', 'V1 / V+s', 'عادة أو حقيقة ثابتة', 'The heart pumps blood.'],
          ['Present Continuous', 'am/is/are + V-ing', 'الآن أو حالياً', 'The patient is resting now.'],
          ['Past Simple', 'V2 (ed / شاذ)', 'حدث انتهى ووقته معروف', 'He arrived two hours ago.'],
          ['Present Perfect', 'have/has + V3', 'أثر باقٍ أو تجربة بدون وقت محدد', 'She has taken the dose.'],
        ],
      },
      diagramId: 'english_12_tenses',
      diagramTitle: 'المخطط الزمني للأزمنة الإنجليزية الـ ١٢ (Past ← Present → Future)',
      diagramExplain:
        'خط زمني بصري يضع كل زمن بموقعه الحقيقي ليبين الفرق بين الحدث اللحظي والمستمر وما قبل الماضي.',
      keywords: ['tenses', 'grammar', 'present perfect', 'past simple', 'الأزمنة', 'قواعد انكليزي'],
    },
    {
      id: 'eng-sentence',
      titleAr: 'تركيب الجملة، الضمائر، والمبني للمجهول (Passive)',
      titleEn: 'Sentence Structure, Conditionals & Passive Voice',
      category: 'بناء الجملة',
      summarySimple:
        'الجملة الإنجليزية تبدأ غالباً بالفاعل ثم الفعل ثم المفعول به (S + V + O) عكس العربية التي تبدأ بالفعل. وفي اللغة العلمية والطبية نستخدم المبني للمجهول (Passive Voice) بكثرة لأن التركيز يكون على الفعل والنتيجة لا الفاعل.',
      keyPoints: [
        'أقسام الكلام الثمانية: Noun (اسم), Pronoun (ضمير), Verb (فعل), Adjective (صفة تسبق الاسم: red car), Adverb (ظرف يصف الفعل: quickly), Preposition, Conjunction.',
        'الصفة تأتي قبل الاسم دائماً بالإنجليزية (A smart student) ولا تُجمع (smart students وليس smarts).',
        'المبني للمجهول (Passive = be + V3): "The doctor gave the drug" ← "The drug was given (by the doctor)". أساسي جداً في كتابة الأبحاث والتقارير الطبية.',
        'الشرطية (Conditionals): Type 0 للحقائق (If + Pres, Pres)؛ Type 1 للممكن (If + Pres, will + V)؛ Type 2 للخيال بالحاضر (If + Past, would + V)؛ Type 3 للندم بالماضي (If + had V3, would have V3).',
      ],
      managementOrRules: [
        'لا تترك جملة بدون فعل! خطأ شائع بالعربية: "He doctor" ❌ ← الصحيح "He is a doctor" ✅.',
        'أدوات التعريف a/an للمفرد النكرة (an قبل صوت علة مثل an ECG, an hour لأن h صامتة؛ a university لأن نطقها يو)، و the للمعروف أو الوحيد.',
      ],
      examPearls: [
        'المبني للمجهول يُجعل الفعل الأساسي دائماً بالتصريف الثالث (V3) ويتغير فعل الكينونة (is / was / will be / has been) حسب الزمن.',
      ],
      diagramId: 'english_sentence_tree',
      diagramTitle: 'شجرة تركيب الجملة الإنجليزية وتحويل المبني للمعلوم إلى مجهول',
      diagramExplain:
        'مخطط يوضح ترتيب Subject + Verb + Object + Place + Time وحركة المفعول به عند بناء Passive Voice.',
      keywords: ['sentence', 'passive', 'conditionals', 'adjectives', 'articles', 'بناء الجملة'],
    },
    {
      id: 'eng-prepositions-modals',
      titleAr: 'حروف الجر (in/on/at) والأفعال الناقصة (Modals)',
      titleEn: 'Prepositions, Modals & Phrasal Verbs',
      category: 'الاستخدام الدقيق',
      summarySimple:
        'حروف الجر in و on و at تربك الكثيرين لأنها تترجم جميعها أحياناً إلى «في» أو «على»، لكن قاعدة الهرم المقلوب تحلها بثوانٍ: IN للأوسع، ON للأوسط، AT للأدق.',
      keyPoints: [
        'هرم الزمان والمكان: IN (القرون، السنوات، الأشهر، الدول والمدن: in 2026, in Baghdad, in the room) ← ON (الأيام والتواريخ والأسطح والشوارع: on Monday, on May 5, on the table) ← AT (الساعات الدقيقة والنقاط المحددة: at 8:00 AM, at the door, at home).',
        'الأفعال الناقصة (Modal Verbs + مصدر بدون to): Must (إلزام قوي/استنتاج شبه مؤكد)، Have to (إلزام خارجي)، Should/Ought to (نصيحة)، May/Might (احتمال)، Can/Could (قدرة وطلب مهذب).',
        'أفعال مركبة يومية شائعة (Phrasal Verbs): look after (يعتني بـ)، give up (يستسلم/يتوقف عن)، carry out (ينفذ)، put off (يؤجل)، rule out (يستبعد تشخيصاً).',
      ],
      managementOrRules: [
        'بعد جميع الـ Modals يأتي الفعل مجرداً تماماً بدون s أو ed أو to: "He must take it" ✅ وليس "He must to takes" ❌.',
        'للطلب المهذب بالأكاديمية والعيادة: استخدم "Could you please...?" أو "Would you mind + V-ing?" بدلاً من الأمر المباشر.',
      ],
      examPearls: [
        'نقول "at night" و "in the morning / in the evening" و "on Monday morning" (بمجرد ذكر اليوم يتحول لـ on).',
      ],
      diagramId: 'english_prepositions',
      diagramTitle: 'خريطة حروف الجر المكانية والزمنية + مقياس التأكيد للأفعال الناقصة',
      diagramExplain:
        'رسم مرئي يجمع مواقع الأجسام لحروف الجر (in, on, at, above, below, between, through) مع هرم الزمان.',
      keywords: ['prepositions', 'modals', 'phrasal verbs', 'in on at', 'حروف الجر'],
    },
    {
      id: 'eng-medical-english',
      titleAr: 'الإنجليزية الطبية والأكاديمية (جذور المصطلحات وكتابة التقارير)',
      titleEn: 'Medical English Roots, Clinical Communication & Academic Writing',
      category: 'الإنجليزية الطبية والأكاديمية',
      summarySimple:
        'أي مصطلح طبي طويل بالإنكليزية ليس كلمة صعبة للحفظ، بل هي 3 قطع ليغو: بادئة (Prefix) + جذر العضو (Root) + لاحقة (Suffix). معرفة 25 قطعة تكشف لك معنى آلاف الكلمات الطبية فوراً!',
      keyPoints: [
        'البادئات (Prefixes): Brady- (بطء)، Tachy- (سرعة)، Hyper- (فرط)، Hypo- (نقص)، Dys- (صعوبة/خلل)، Peri- (حول)، Poly- (متعدد)، Sub- (تحت).',
        'الجذور (Roots): Cardi/o (قلب)، Hepat/o (كبد)، Nephr/o أو Ren/o (كلية)، Pneum/o (رئة)، Gastr/o (معدة)، Encephal/o (دماغ)، Hem/o (دم).',
        'اللاحقات (Suffixes): -itis (التهاب)، -ectomy (استئصال)، -otomy (فتح جراحي)، -ostomy (توصيل فتحة)، -megaly (تضخم)، -algia (ألم)، -emia (حالة في الدم).',
        'تراكيب أخذ القصة المرضية بالإنجليزية: "What brings you here today?", "When did the pain start?", "Does it radiate anywhere?", "Have you noticed any fever or weight loss?".',
      ],
      managementOrRules: [
        'عند كتابة التقرير أو الإيميل الأكاديمي: ابدأ بـ "Dear Dr. ...," ثم جملة واضحة للغرض "I am writing to...", ثم الفقرات المنظمة، واختم بـ "Sincerely," أو "Best regards,".',
        'تجنب الترجمة الحرفية من العربية مثل "I have 20 years" ❌ ← قل "I am 20 years old" ✅؛ وليس "take a decision" ← الأفضل "make a decision".',
      ],
      examPearls: [
        'تذكر الترتيب من النهاية للبداية لفك أي مصطلح طبي: Pericarditis = -itis (التهاب) + peri- (حول) + cardi (القلب).',
      ],
      diagramId: 'english_medical_roots',
      diagramTitle: 'تشريح الكلمة الطبية: Prefix + Root + Suffix مع أمثلة عملية',
      diagramExplain:
        'رسم يوضح كيف تتركب الكلمات الطبية الطويلة كالقطع وتتفكك فورياً لفهم معناها دون حفظ أعمى.',
      keywords: ['medical english', 'prefixes', 'suffixes', 'writing', 'history taking', 'مصطلحات طبية'],
    },
  ],
};

export const ECG_DISCIPLINE: CurriculumDiscipline = {
  id: 'ecg',
  badgeLabel: 'إتقان قراءة الـ ECG',
  titleAr: 'القسم المتكامل لتخطيط القلب الكهربائي (ECG Mastery)',
  titleEn: 'Complete 12-Lead ECG Interpretation',
  subtitle:
    'كل تفاصيل قراءة تخطيط القلب من المربع الصغير والمحور والموجات إلى اضطرابات النظم، إحصارات التوصيل، الجلطات وتحديد الشريان المصاب، وتغيرات الشوارد مع رسوم تخطيط دقيقة.',
  curriculumSource: 'الدليل السريري الشامل لقراءة الـ ECG — كل التفاصيل والمربعات والموجات',
  quickPrompts: [
    'اشرح طريقة حساب المحور الكهربائي للقلب (Axis) بسهولة مع كل حالاته',
    'فصّل كيفية التمييز بين Ventricular Tachycardia و SVT with aberrancy (Brugada criteria)',
    'اشرح كل حالات ST Elevation غير الجلطة القلبية وكيف أميزها عن STEMI',
    'اعمل مراجعة سريعة لجميع تغيرات البوتاسيوم والكالسيوم والديجوكسين على الـ ECG',
  ],
  topics: [
    {
      id: 'ecg-basics-grid',
      titleAr: 'الشبكة، الموجات، المسافات الطبيعية، والطريقة المنهجية ذات 8 خطوات',
      titleEn: 'ECG Paper Grid, Waves, Intervals & 8-Step Approach',
      category: 'الأساسيات والقياسات',
      summarySimple:
        'ورقة التخطيط تسير بسرعة 25 ملم/ثانية؛ كل مربع صغير (1 ملم) يساوي 0.04 ثانية (40ms)، وكل مربع كبير (5 ملم) يساوي 0.20 ثانية (200ms). قراءة أي تخطيط بنجاح تبدأ دائماً بنفس الترتيب المنهجي ولا تقفز مباشرة لشكل الموجة!',
      keyPoints: [
        'السرعة القياسية 25 mm/s والمعايرة 10 mm = 1 mV. تحقق دائماً من المعايرة وصحة وضع الأقطاب (aVR يجب أن تكون سالبة!).',
        'الموجات: P (زوال استقطاب الأذينين <120ms)، QRS (زوال استقطاب البطينين <120ms = <3 مربعات صغيرة)، T (إعادة استقطاب البطينين، تتبع اتجاه QRS غالباً)، U (قد تظهر بنقص البوتاسيوم).',
        'مسافة PR الطبيعية: 120–200 ms (من 3 إلى 5 مربعات صغيرة). تقصر في WPW وتطول في AV Block الدرجة الأولى.',
        'مسافة QTc الطبيعية (Bazett: QT / √RR): للرجال < 440–450 ms وللنساء < 460 ms. إطالتها > 500 ms خطر لـ Torsades de Pointes!',
        'حساب السرعة (Rate): للمنتظم = 300 ÷ عدد المربعات الكبيرة (أو 1500 ÷ عدد الصغيرة). لغير المنتظم = عدد مركبات QRS في 6 ثوانٍ (30 مربعاً كبيراً) × 10.',
      ],
      managementOrRules: [
        'الخطوات الـ 8 الذهبية: 1. الهوية والمعايرة 2. السرعة (Rate) 3. الانتظام (Rhythm) 4. المحور (Axis) 5. موجة P 6. مسافة PR 7. مركب QRS 8. قطعة ST وموجة T و QT.',
        'المجال الطبيعي للنبض الجيبي: 60–100 نبضة/دقيقة، وكل QRS يسبقها P موجبة في I و II وسالبة في aVR.',
      ],
      examPearls: [
        'إذا رأيت P موجبة في aVR و QRS معكوسة في Lead I، غالباً أسلاك اليدين (LA/RA) معكوسة أو المريض لديه Dextrocardia!',
      ],
      diagramId: 'ecg_normal_grid',
      diagramTitle: 'تشريح موجة الـ ECG الطبيعية على الشبكة المليمترية (P - QRS - T - U)',
      diagramExplain:
        'رسم دقيق على ورق تخطيط القلب الوردي يظهر كل مربع صغير (0.04s) وكبير (0.20s) وحدود PR و QRS و ST و QTc.',
      keywords: ['ecg basics', 'pr interval', 'qtc', 'rate calculation', '300 rule', 'تخطيط القلب'],
    },
    {
      id: 'ecg-axis-leads',
      titleAr: 'محور القلب الكهربائي (Axis) وتوزّع الأقطاب الـ ١٢',
      titleEn: 'Cardiac Axis Quadrants & 12-Lead Anatomy',
      category: 'المحور والأقطاب',
      summarySimple:
        'أسرع طريقة لمعرفة محور القلب هي النظر إلى اتجاه QRS في قطبين فقط: Lead I و Lead aVF (قاعدة الإبهامين). والـ 12 قطباً هي 12 كاميرا تصور القلب من كل زواياه.',
      keyPoints: [
        'المحور الطبيعي (-30° إلى +90°): Lead I موجب و Lead aVF (أو Lead II) موجب.',
        'انحراف أيسر LAD (< -30°): Lead I موجب، Lead II و aVF سالبان. أسبابه: LBBB، LAFB، احتشاء سفلي قديم، تضخم بطين أيسر أحياناً.',
        'انحراف أيمن RAD (> +90°): Lead I سالب، aVF موجب. أسبابه: RVH، الصمة الرئوية الحادة PE، COPD، LPFB، أو وضع أقطاب خاطئ.',
        'انحراف أقصى (Extreme Axis): كلاهما I و aVF سالبان (كلاسيكي لـ VT أو فرط بوتاسيوم شديد).',
        'تطور موجة R بالصدر (R-wave progression V1→V6): تبدأ R صغيرة بـ V1 وتكبر تدريجياً لتصبح أكبر من S في V3/V4 (Transition zone).',
      ],
      managementOrRules: [
        'اجمع الـ Leads حسب الجدار التشريحي والشريان: Inferior (II, III, aVF = RCA)، Septal (V1-V2 = LAD)، Anterior (V3-V4 = LAD)، Lateral (I, aVL, V5-V6 = LCx/LAD).',
      ],
      examPearls: [
        'إذا كان Lead I موجباً و aVF سالباً، انظر إلى Lead II: إذا كان II موجباً فالمحور لا يزال طبيعياً (بين 0° و -30°)؛ إذا كان II سالباً فهو LAD حقيقي!',
      ],
      diagramId: 'ecg_axis_quadrants',
      diagramTitle: 'دائرة المحور الكهربائي (Hexaxial System) وطريقة Lead I & aVF',
      diagramExplain:
        'مخطط الأرباع الأربعة لمحور القلب الكهربائي مع زوايا الأقطاب الطرفية وشرح سريع لانحراف اليسار واليمين.',
      keywords: ['axis', 'lad', 'rad', '12 lead', 'r wave progression', 'محور القلب'],
    },
    {
      id: 'ecg-atrial-arrhythmias',
      titleAr: 'اضطرابات النظم الأذينية (AF, Atrial Flutter, SVT, WPW)',
      titleEn: 'Sinus & Supraventricular Arrhythmias',
      category: 'اضطرابات النظم',
      summarySimple:
        'تتميز هذه الاضطرابات غالباً بمركب QRS ضيق (<120ms) لأنها فوق البطينين. أهم تمييز سريري هو بين النظم غير المنتظم بشكل عشوائي (AF) والنظم المنشاري المنتظم (Flutter) وتسرع الوصلية المفاجئ (AVNRT/SVT).',
      keyPoints: [
        'الرجفان الأذيني (AF): عدم انتظام تام (Irregularly Irregular R-R) مع غياب موجة P وتذبذب خط الأساس (f waves). تزيد خطر الجلطة الدماغية (تقييم CHA2DS2-VASc).',
        'الرفرفة الأذينية (Atrial Flutter): موجات أسنان المنشار (Sawtooth flutter waves ~300/min) تظهر بوضوح في II, III, aVF، والنبض غالباً 150/min (توصيل 2:1).',
        'SVT (AVNRT): تسرع منتظم جداً (150–250/min) بـ QRS ضيق وغياب P أو P مقلوبة ملاصقة لنهاية QRS (Pseudo-R\' in V1).',
        'متلازمة وولف باركنسون وايت (WPW): PR قصيرة (<120ms) + موجة دلتا مائلة بصعود QRS (Delta wave) + QRS عريضة.',
      ],
      managementOrRules: [
        'أي مريض تسرع نظم غير مستقر ديناميكياً (هبوط ضغط، وذمة رئة، ألم صدري، فقدان وعي): الصدمة الكهربائية المتزامنة (Synchronized DC Cardioversion) فوراً!',
        'في SVT المستقر: مناورات المبهم (Valsalva / Carotid massage بعد نفي اللغط) ← Adenosine IV سريع (6 ثم 12 ثم 12 mg).',
        'في WPW مع الرجفان الأذيني (AF): يُمنع منعاً باتاً إعطاء AV blockers (Adenosine, Verapamil, Digoxin, Beta-blockers) لأنها تحوّل الإشارات لمسار كينت وتسبب VF! العطِ Procainamide أو صدمة كهربائية.',
      ],
      examPearls: [
        'النبض السريع المنتظم تماماً حول 150 نبضة/دقيقة دائماً اشتبه في Atrial Flutter بتوصيل 2:1 حتى يثبت العكس.',
      ],
      diagramId: 'ecg_arrhythmias_atrial',
      diagramTitle: 'مقارنة تخطيط AF و Atrial Flutter و SVT و WPW Delta Wave',
      diagramExplain:
        'أربع شرائط ECG حقيقية متوازية على الشبكة توضح الفرق البصري بين غياب P في AF وأسنان المنشار في Flutter وموجة دلتا في WPW.',
      keywords: ['af', 'atrial fibrillation', 'flutter', 'svt', 'wpw', 'adenosine', 'رجفان أذيني'],
    },
    {
      id: 'ecg-av-blocks',
      titleAr: 'إحصارات العقدة الأذينية البطينية (AV Blocks 1st, Mobitz I & II, 3rd)',
      titleEn: 'Atrioventricular Conduction Blocks',
      category: 'إحصارات التوصيل',
      summarySimple:
        'لمعرفة درجة إحصار القلب انظر للعلاقة بين P و QRS: هل تزداد PR تدريجياً ثم تسقط (Wenckebach الحميد)، أم PR ثابتة ثم تسقط فجأة (Mobitz II الخطير)، أم P و QRS منفصلتان تماماً (الدرجة الثالثة التامة)؟',
      keyPoints: [
        'الدرجة الأولى (1st Degree): كل P تتبعها QRS، لكن PR أطول من 200ms (> 5 مربعات صغيرة) بشكل ثابت. حميد غالباً.',
        'الدرجة الثانية Mobitz Type I (Wenckebach): تطول مسافة PR تدريجياً ضربة بعد ضربة حتى تسقط موجة QRS واحدة (P بدون QRS)، ثم تتكرر الدورة (Grouped beating).',
        'الدرجة الثانية Mobitz Type II: مسافة PR ثابتة تماماً للضربات الموصلة، ثم فجأة تسقط QRS (تنتقل من العقدة لمسار His-Purkinje — خطير وقد يتطور لتوقف قلب!).',
        'الدرجة الثالثة (Complete Heart Block): انفصال تام (AV Dissociation) — الأذينات تنبض بإيقاع P منتظم (مثلاً 80) والبطينات بإيقاع إفلات بطيء مستقل (مثلاً 35) لا علاقة بينهما.',
      ],
      managementOrRules: [
        'Mobitz I المستقر لا يحتاج ناظم خطا غالباً؛ أما Mobitz II والدرجة الثالثة فيحتاجان منظماً دائماً (Permanent Pacemaker) وأثناء الطوارئ Atropine أو Transcutaneous Pacing.',
      ],
      examPearls: [
        'عبارة الامتحان الذهبية: "Longer, longer, longer, drop — then you have a Wenckebach!". أما في Mobitz II فـ PR ثابتة قبل السقوط.',
      ],
      diagramId: 'ecg_av_blocks',
      diagramTitle: 'شرائط ECG التوضيحية لإحصارات القلب الأربعة (1st, Mobitz I, Mobitz II, 3rd)',
      diagramExplain:
        'مقارنة خطوة بخطوة على شبكة التخطيط تبين تطاول PR ثم السقوط في Wenckebach مقابل الانفصال التام في Complete Heart Block.',
      keywords: ['av block', 'wenckebach', 'mobitz', 'complete heart block', 'pacemaker', 'إحصار القلب'],
    },
    {
      id: 'ecg-bbb',
      titleAr: 'إحصارات الحزم (RBBB & LBBB) ومعايير سكاربوسا',
      titleEn: 'Bundle Branch Blocks & Sgarbossa Criteria',
      category: 'إحصارات الحزم',
      summarySimple:
        'عندما تتعطل الحزمة اليمنى أو اليسرى يصل تيار البطين ببطء عبر العضلة فيتسع QRS ≥ 120ms (≥ 3 مربعات صغيرة). كلمة WiLLiaM و MaRRoW تحل التمييز بين اليسار واليمين بلحظة!',
      keyPoints: [
        'RBBB (MaRRoW): V1 فيها شكل M (rSR\' - أذني أرنب) مع S عميقة وعريضة في V6 و I. قد يكون أحياناً بريئاً أو يرافق الصمة الرئوية و ASD.',
        'LBBB (WiLLiaM): V1 فيها شكل W عميق (rS أو QS) و V6 فيها شكل M (R عريضة مشقوقة بدون Q). LBBB الجديد مع ألم صدر يساوي حالة طارئة عالية الخطورة!',
        'في وجود LBBB تصبح قراءة ST صعبة؛ نطبق معايير Sgarbossa: ارتفاع ST متوافق (Concordant) ≥1 ملم، أو انخفاض ST متوافق في V1-V3 ≥1 ملم، أو ارتفاع ST متعاكس ≥5 ملم (أو نسبة ST/S ≥ 25%).',
      ],
      managementOrRules: [
        'وجود LBBB جديد أو قديم مع ألم صدر نموذجي وعدم استقرار يستدعي تفعيل مسار القسطرة القلبية والبحث عن معايير Sgarbossa المعدلة فوراً.',
      ],
      examPearls: [
        'لا تشخّص LVH بسهولة بوجود LBBB، وتذكر أن LBBB دوماً مرضي ويتطلب بحثاً عن نقص التروية أو اعتلال العضلة.',
      ],
      diagramId: 'ecg_bbb_marrow',
      diagramTitle: 'شكل أذني الأرنب RBBB (MaRRoW) مقابل LBBB (WiLLiaM) في V1 و V6',
      diagramExplain:
        'رسم مقارن لشكل QRS في القطبين V1 و V6 لكلا الإحصارين مع خطوات Sgarbossa المعدلة.',
      keywords: ['rbbb', 'lbbb', 'marrow', 'william', 'sgarbossa', 'إحصار الحزمة'],
    },
    {
      id: 'ecg-ventricular',
      titleAr: 'اضطرابات النظم البطينية والرجفان البطيني (VT, Torsades, VF)',
      titleEn: 'Ventricular Arrhythmias & Cardiac Arrest Rhythms',
      category: 'طوارئ القلب',
      summarySimple:
        'أي تسرع منتظم بمركب QRS عريض (≥120ms) يعتبر Ventricular Tachycardia (VT) حتى يثبت العكس! التأخر في التعامل معه يهدد حياة المريض.',
      keyPoints: [
        'Monomorphic VT: مركبات QRS عريضة متشابهة منتظمة سريعة؛ تظهر معها علامات الفصل بين P و QRS (AV dissociation) وضربات الاندماج (Fusion / Capture beats) التي تؤكد VT بنسبة ١٠٠٪.',
        'Torsades de Pointes: VT متعدد الأشكال (Polymorphic) تلتف فيه قمم QRS صعوداً وهبوطاً حول خط الأساس في مريض لديه إطالة QTc.',
        'Ventricular Fibrillation (VF): تموجات فوضوية غير منتظمة بدون أي QRS واضحة — توقف قلب حقيقي بدون نبض!',
      ],
      managementOrRules: [
        'تسرع بطيني بدون نبض (Pulseless VT) أو VF: إنعاش قلبي رئوي CPR فوراً + صدمة غير متزامنة (Defibrillation) + Epinephrine + Amiodarone.',
        'VT مع نبض مستقر: Amiodarone IV (أو Lidocaine/Procainamide).',
        'علاج Torsades de Pointes: حقنة Magnesium Sulfate 2g وريدياً فوراً (حتى لو المغنيسيوم طبيعي بالدم!) مع إيقاف الأدوية المطيلة للـ QT.',
      ],
      examPearls: [
        'التسمم بمضادات الاكتئاب الثلاثية (TCAs): يعطي QRS عريضة + R عالية في aVR ← ترياقه Sodium Bicarbonate وريدياً!',
      ],
      diagramId: 'ecg_ventricular_vt_vf',
      diagramTitle: 'شرائط VT أحادي الشكل، Torsades de Pointes، و VF القاتل',
      diagramExplain:
        'تخطيط واضح يفرق بين قمم VT المتشابهة والتواء النقاط المميز في Torsades والفوضى الكاملة في VF.',
      keywords: ['vt', 'vf', 'torsades', 'magnesium', 'broad complex', 'تسرع بطيني'],
    },
    {
      id: 'ecg-stemi',
      titleAr: 'الجلطة القلبية الحادة (STEMI)، تحديد الشريان، والتهاب التامور',
      titleEn: 'ACS, STEMI Localization, Wellens, De Winter & Pericarditis',
      category: 'الجلطات ونقص التروية',
      summarySimple:
        'تتغير موجة الـ ECG بتسلسل زمني أثناء الجلطة: موجة T عملاقة حادة ← ارتفاع قطعة ST (المحدب لأعلى مثل شاهد القبر) ← ظهور موجة Q مرضية وانقلاب T. لكن انتبه، ليس كل ST elevation جلطة — التهاب التامور يرفع ST بشكل مقعّر شامل!',
      keyPoints: [
        'معايير STEMI: ارتفاع ST جديد عند نقطة J في قطبين متجاورين ≥ 1 ملم (ما عدا V2-V3: ≥ 2 ملم للرجال ≥ 40 سنة، ≥ 2.5 للشباب، ≥ 1.5 ملم للنساء).',
        'المناطق والشرايين: Inferior (II, III, aVF = RCA، تحقق من V4R لجلطة البطين الأيمن حيث تمنع النيترات!)؛ Anterior (V1-V4 = LAD)؛ Lateral (I, aVL, V5-V6 = LCx)؛ Posterior (انخفاض ST في V1-V3 مع R طويلة ورفع في V7-V9).',
        'أخطر علامات مكافئة STEMI: نمط Wellens (موجة T ثنائية الطور أو عميقة في V2-V3 بعد اختفاء الألم = تضيق خطير بـ LAD) و De Winter (انخفاض ST صاعد عند J مع T طويلة متناظرة = انسداد LAD).',
        'التهاب التامور الحاد (Pericarditis): ارتفاع ST مقعر للأعلى (Saddle-shaped) في أغلب الأقطاب (غير محصور بشريان) + انخفاض قطعة PR (PR depression) بدون تغيرات مقابلة (ما عدا aVR).',
      ],
      managementOrRules: [
        'ممنوع إعطاء Nitroglycerin في جلطة البطين الأيمن (Right Ventricular MI: ارتفاع ST بـ II, III, aVF و III > II مع ارتفاع V1/V4R) لأنه يسقط الضغط فوراً! العِلاج سوائل IV.',
        'التغيرات المقابلة (Reciprocal ST depression): ارتفاع II, III, aVF مع انخفاض I, aVL يؤكد بقوة أنها جلطة سفلية وليست التهاب تامور.',
      ],
      examPearls: [
        'موجة Q المرضية (عرض ≥ 40ms أو عمق ≥ ٢٥٪ من R) تعني نخر عضلي مكتمل أو جلطة سابقة.',
      ],
      diagramId: 'ecg_stemi_territories',
      diagramTitle: 'خريطة شرايين القلب مع الـ 12 Lead ومقارنة STEMI مع التهاب التامور',
      diagramExplain:
        'رسم يربط الأقطاب الـ 12 بالشرايين (LAD, LCx, RCA) ويبين الفرق البصري بين تقوس STEMI المحدب وتقعّر Pericarditis مع PR depression.',
      keywords: ['stemi', 'acs', 'mi', 'pericarditis', 'wellens', 'de winter', 'lad', 'rca', 'الجلطة القلبية'],
    },
    {
      id: 'ecg-electrolytes-hypertrophy',
      titleAr: 'تغيرات الشوارد (K+, Ca2+)، الصمة الرئوية، وتضخم الحجرات',
      titleEn: 'Electrolytes, Digoxin, Hypothermia, PE & Chamber Hypertrophy',
      category: 'الشوارد والحجرات',
      summarySimple:
        'التخطيط مرآة فورية لمستوى البوتاسيوم والكالسيوم قبل ظهور نتيجة المختبر! ارتفاع البوتاسيوم يرفع موجة T كخيمة حادة ثم يوسع QRS نحو الموجة الجيبية القاتلة، ونقصه يسطح T ويظهر موجة U.',
      keyPoints: [
        'فرط البوتاسيوم (Hyperkalemia) بالتسلسل: موجة T مؤنفة (Peaked T) ← تطاول PR وتسطح/غياب P ← توسع QRS ← موجة جيبية (Sine wave) ← VF/توقف.',
        'نقص البوتاسيوم (Hypokalemia): تسطح أو انقلاب T + انخفاض ST + ظهور موجة U واضحة + إطالة QU.',
        'الكالسيوم: ارتفاعه يقصر QTc؛ ونقصه يطيل قطعة ST وبالتالي يطيل QTc.',
        'أثر الديجوكسين vs سمّيته: التأثير الطبيعي يعطي تقعراً في ST (Scooped ST / Salvador Dali mustache)، بينما السمّية تعطي تسرعاً أذينياً مع إحصار (PAT with block) ونبض بطيني ثنائي التوأم.',
        'الصمة الرئوية (PE): الأشيع هو Sinus Tachycardia؛ والعلامة الكلاسيكية S1Q3T3 مع انقلاب T في V1-V4.',
        'التضخم: LVH (S في V1 + R في V5/V6 ≥ 35 ملم مع Strain pattern)؛ LAE (P ذات سنامين P-mitrale بـ II)؛ RAE (P عالية مدببة > 2.5 ملم P-pulmonale).',
      ],
      managementOrRules: [
        'فرط البوتاسيوم مع تغيرات ECG: خطوات الطوارئ 1. Calcium Gluconate 10% IV فوراً لحماية عضلة القلب 2. Insulin + Dextrose + Salbutamol لإدخال البوتاسيوم للخلايا 3. طرده بالمدر أو الفرسيد/الديال.',
      ],
      examPearls: [
        'موجة أوزبورن (Osborn J-wave) في نهاية QRS علامة كلاسيكية لانخفاض حرارة الجسم الشديد (Hypothermia < 32°C).',
      ],
      diagramId: 'ecg_electrolytes',
      diagramTitle: 'تسلسل تغيرات فرط ونقص البوتاسيوم + الكالسيوم + الديجوكسين + PE',
      diagramExplain:
        'لوحة تخطيطات تقارن Peaked T و Sine wave في Hyperkalemia، وموجة U في Hypokalemia، وتقعّر Digoxin، وموجة Osborn.',
      keywords: ['hyperkalemia', 'hypokalemia', 'calcium', 'lvh', 's1q3t3', 'osborn', 'digoxin', 'البوتاسيوم'],
    },
  ],
};

export const OSCE_DISCIPLINE: CurriculumDiscipline = {
  id: 'osce',
  badgeLabel: 'الأوسكي السريري الشامل',
  titleAr: 'قسم الأوسكي السريري الشامل لجميع المناهج الطبية',
  titleEn: 'Comprehensive Clinical OSCE Stations',
  subtitle:
    'محطات أوسكي سريرية مركزة لجميع الفروع الطبية (الجراحة، الباطنية، النسائية، الأطفال) مع الفحص والاستقصاءات والتدبير وأسئلة الممتحنين.',
  curriculumSource:
    'المناهج الطبية السريرية المعتمدة (أحدث الإصدارات) — Bailey & Love 28th (الجراحة والعظام) · Davidson 24th & Macleod 15th (الباطنية والأوسكي) · Ten Teachers 21st & Williams 26th (النسائية والتوليد) · Nelson 22nd (الأطفال)',
  quickPrompts: [
    'اشرح محطة أوسكي الفتق الإربي والانسداد المعوي أو العظام حسب Bailey & Love (28th ed)',
    'فصّل محطة أوسكي الاستسقاء والفحص السريري حسب Macleod (15th ed) و Davidson (24th ed)',
    'اشرح مقاربة تسمم الحمل وفحص الـ CTG حسب Ten Teachers (21st ed) و Williams (26th ed)',
    'وضح خطة تقييم الجفاف ومنظمة الصحة العالمية حسب Nelson (22nd ed)',
  ],
  topics: [],
};
