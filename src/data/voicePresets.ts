export type PrebuiltVoiceName = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';
export type LanguageId = 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'de';
export type DialectId = 'iraqi' | 'egyptian' | 'msa';
export type GenderId = 'male' | 'female' | 'child' | 'elder_male' | 'elder_female';

export interface LanguageOption {
  id: LanguageId;
  label: string;
  nativeName: string;
}

export interface VoicePersona {
  id: string;
  gender: GenderId;
  title: string;
  subtitle: string;
  voiceName: PrebuiltVoiceName;
  stylePrompt: string;
  recommendedFor: string;
}

export interface DeliveryStyle {
  id: string;
  label: string;
  promptDetail: string;
  rewriteTone: string;
}

export interface ScriptTemplate {
  id: string;
  label: string;
  language: LanguageId;
  dialect: DialectId;
  gender: GenderId;
  recommendedVoiceId: string;
  recommendedStyleId: string;
  text: string;
}

export const LANGUAGES: LanguageOption[] = [
  {id: 'ar', label: 'العربية', nativeName: ''},
  {id: 'en', label: 'الإنجليزية', nativeName: 'English'},
  {id: 'fr', label: 'الفرنسية', nativeName: 'Français'},
  {id: 'es', label: 'الإسبانية', nativeName: 'Español'},
  {id: 'tr', label: 'التركية', nativeName: 'Türkçe'},
  {id: 'de', label: 'الألمانية', nativeName: 'Deutsch'},
];

export const DIALECTS: {id: DialectId; label: string; subtitle: string}[] = [
  {
    id: 'iraqi',
    label: 'اللهجة العراقية',
    subtitle: 'نبرة بغدادية دافئة وأصيلة',
  },
  {
    id: 'egyptian',
    label: 'اللهجة المصرية',
    subtitle: 'نطق قاهري أصيل وطبيعي',
  },
  {
    id: 'msa',
    label: 'العربية الفصحى',
    subtitle: 'فصحى واضحة للتعليم والوثائقيات',
  },
];

export const GENDERS: {id: GenderId; label: string}[] = [
  {id: 'male', label: 'صوت رجالي (ولد)'},
  {id: 'female', label: 'صوت نسائي (بنية)'},
  {id: 'child', label: 'صوت طفل صغير'},
  {id: 'elder_male', label: 'صوت رجل كبير في السن (عجوز)'},
  {id: 'elder_female', label: 'صوت امرأة كبيرة في السن (عجوز)'},
];

export const VOICE_PERSONAS: VoicePersona[] = [
  {
    id: 'male-storyteller',
    gender: 'male',
    title: 'راوي دافئ وحكيم',
    subtitle: 'نبرة رجالية عميقة تليق بالقصص والريلز والتعليم',
    voiceName: 'Charon',
    stylePrompt:
      'Warm, mature, deeply empathetic male storyteller with rich chest resonance and heartfelt presence',
    recommendedFor: 'القصص والشرح',
  },
  {
    id: 'male-announcer',
    gender: 'male',
    title: 'مُذيع إعلانات حماسي',
    subtitle: 'صوت رجالي قوي ومباشر يلفت الانتباه من الثانية الأولى',
    voiceName: 'Fenrir',
    stylePrompt:
      'Confident, bold, energetic male commercial voiceover artist with crisp diction and persuasive broadcast presence',
    recommendedFor: 'الإعلانات التجارية',
  },
  {
    id: 'male-creator',
    gender: 'male',
    title: 'صانع محتوى قريب',
    subtitle: 'أسلوب شبابي طبيعي كأنه يتحدث مع صديق',
    voiceName: 'Puck',
    stylePrompt:
      'Friendly, natural, conversational young male creator speaking effortlessly with warm everyday charm',
    recommendedFor: 'البودكاست ويوتيوب',
  },
  {
    id: 'male-doc',
    gender: 'male',
    title: 'مُعلّق وثائقي رصين',
    subtitle: 'إيقاع متزن ووقور للأفلام الوثائقية والتقارير',
    voiceName: 'Charon',
    stylePrompt:
      'Measured, calm, authoritative male documentary narrator with steady pacing and dignified broadcast clarity',
    recommendedFor: 'الوثائقيات والتقارير',
  },
  {
    id: 'female-storyteller',
    gender: 'female',
    title: 'راوية دافئة وحنونة',
    subtitle: 'صوت نسائي رقيق ومعبّر للقصص والخواطر والدروس',
    voiceName: 'Kore',
    stylePrompt:
      'Warm, compassionate, deeply expressive female storyteller with gentle emotional resonance and natural grace',
    recommendedFor: 'القصص والخواطر',
  },
  {
    id: 'female-announcer',
    gender: 'female',
    title: 'مُذيعة إعلانات مشرقة',
    subtitle: 'نبرة نسائية حيوية وجذابة للإعلانات والريلز',
    voiceName: 'Zephyr',
    stylePrompt:
      'Bright, confident, lively female commercial voiceover artist with clear engaging energy and modern broadcast polish',
    recommendedFor: 'الإعلانات والريلز',
  },
  {
    id: 'female-creator',
    gender: 'female',
    title: 'صانعة محتوى ودودة',
    subtitle: 'أسلوب عفوي وقريب للقلب للبودكاست والمحتوى اليومي',
    voiceName: 'Zephyr',
    stylePrompt:
      'Friendly, warm, conversational young female host speaking naturally with relatable charm',
    recommendedFor: 'البودكاست ويوتيوب',
  },
  {
    id: 'female-doc',
    gender: 'female',
    title: 'مُعلّقة وثائقية هادئة',
    subtitle: 'صوت نسائي رصين وواضح للتقارير والأفلام الوثائقية',
    voiceName: 'Kore',
    stylePrompt:
      'Calm, articulate, poised female documentary narrator with steady balanced pacing and crystal-clear pronunciation',
    recommendedFor: 'الوثائقيات والتقارير',
  },
  {
    id: 'child-boy',
    gender: 'child',
    title: 'طفل صغير مرح وفضولي',
    subtitle: 'صوت طفل بعمر ٧ سنوات مليء بالبراءة والحماس للقصص والكارتون',
    voiceName: 'Puck',
    stylePrompt:
      'Young 7-year-old little boy voice actor, authentic high-pitched innocent childhood vocal timbre, playful, curious, energetic and cheerful',
    recommendedFor: 'قصص الأطفال والكارتون',
  },
  {
    id: 'child-girl',
    gender: 'child',
    title: 'طفلة صغيرة لطيفة',
    subtitle: 'صوت طفلة صغيرة عذب وبريء للدروس المبسطة والرسوم المتحركة',
    voiceName: 'Zephyr',
    stylePrompt:
      'Young 7-year-old little girl voice actor, sweet gentle high-pitched innocent youthful voice, bright, warm and expressive',
    recommendedFor: 'الحكايات التعليمية',
  },
  {
    id: 'elder-male-wise',
    gender: 'elder_male',
    title: 'رجل كبير في السن حكيم',
    subtitle: 'نبرة جد وقور بصوت متهدّج دافئ وخبرة السنين',
    voiceName: 'Charon',
    stylePrompt:
      'Elderly 75-year-old grandfather voice actor, seasoned slightly raspy aged vocal texture, slow dignified wise cadence, warm patriarchal gravitas',
    recommendedFor: 'الحكم والقصص التراثية',
  },
  {
    id: 'elder-male-story',
    gender: 'elder_male',
    title: 'جد حنون راوي حكايات',
    subtitle: 'صوت رجل مسن دافئ يحكي الذكريات والخواطر العاطفية',
    voiceName: 'Charon',
    stylePrompt:
      'Kind elderly 72-year-old grandfather storyteller, deep soft aged timbre, gentle unhurried nostalgic pauses and emotional warmth',
    recommendedFor: 'الذكريات والخواطر',
  },
  {
    id: 'elder-female-warm',
    gender: 'elder_female',
    title: 'امرأة كبيرة في السن حنونة',
    subtitle: 'صوت جدة طيبة دافئة النبرة تبعث الطمأنينة والمحبة',
    voiceName: 'Kore',
    stylePrompt:
      'Elderly 72-year-old grandmother voice actor, soft seasoned aged vocal timbre, tender maternal warmth, unhurried caring rhythm',
    recommendedFor: 'القصص العائلية والأدعية',
  },
  {
    id: 'elder-female-wise',
    gender: 'elder_female',
    title: 'سيدة مسنّة وقورة',
    subtitle: 'أسلوب رصين وحكيم بصوت امرأة كبيرة ذات خبرة ووقار',
    voiceName: 'Kore',
    stylePrompt:
      'Dignified 75-year-old elderly matriarch voice, calm measured experienced cadence, gentle aged softness and clear emotional depth',
    recommendedFor: 'المواعظ والوثائقيات',
  },
];

export const DELIVERY_STYLES: DeliveryStyle[] = [
  {
    id: 'emotional',
    label: 'عاطفي ومؤثر',
    promptDetail:
      'Emotional, poignant, unhurried delivery with meaningful pauses between sentences and genuine warmth',
    rewriteTone: 'عاطفي ومؤثر قريب للقلب',
  },
  {
    id: 'balanced',
    label: 'طبيعي ومتزن',
    promptDetail:
      'Natural, well-paced conversational delivery with clean breath pauses and clear articulation',
    rewriteTone: 'طبيعي وسلس ومفهوم',
  },
  {
    id: 'energetic',
    label: 'حماسي وسريع',
    promptDetail:
      'Upbeat, dynamic, energetic commercial pacing with punchy emphasis on key words',
    rewriteTone: 'حماسي وجذاب للإعلانات',
  },
  {
    id: 'intimate',
    label: 'هادئ وتأملي',
    promptDetail:
      'Soft, intimate, calm close-mic narration with gentle pacing and reflective warmth',
    rewriteTone: 'هادئ وتأملي ودافئ',
  },
];

export const SCRIPT_TEMPLATES: ScriptTemplate[] = [
  {
    id: 'story-iraqi',
    label: 'خاطرة (عراقي)',
    language: 'ar',
    dialect: 'iraqi',
    gender: 'male',
    recommendedVoiceId: 'male-storyteller',
    recommendedStyleId: 'emotional',
    text: `أكو ناس بحياتنا يمرّون بهدوء، بس أثرهم يبقى سنين طويلة بالگلب...
لا تنسى تسأل على أهلك وجيرانك وأحبابك قبل لا يفوت الوكت، ترى كلمة طيبة ومكالمة دقيقتين باليوم تفرح گلب إنسان چان منتظر يسمع صوتك، وتحسسه إنه مو وحده بهالدنيا.`,
  },
  {
    id: 'story-khal-eg',
    label: 'قصة الخال (مصري)',
    language: 'ar',
    dialect: 'egyptian',
    gender: 'male',
    recommendedVoiceId: 'male-storyteller',
    recommendedStyleId: 'emotional',
    text: `خالي مات... كان عنده سبعة وسبعين سنة. عمره ما اتجوز، وما خلفش. كنا بنفتكره عايش لوحده، وما بنفتكروش غير في الأعياد.
لحد ما لقيت نوتة صغيرة بين حاجته، كاتب فيها أسماء الناس ومين تعبان ومين محتاج مساعدة... وآخر سطر فيها كان كاتب: «ولاد أختي... العيد فاضل عليه تلات أسابيع، جهّز القهوة».`,
  },
  {
    id: 'child-story',
    label: 'حكاية طفل',
    language: 'ar',
    dialect: 'iraqi',
    gender: 'child',
    recommendedVoiceId: 'child-boy',
    recommendedStyleId: 'energetic',
    text: `بابا شوف! اليوم تعلمت بالمدرسة شلون قلب الإنسان يشتغل مثل المضخة الصغيرة اللي ما تتعب أبد، ويضخ الدم لكل جسمنا حتى نكدر نركض ونلعب!`,
  },
  {
    id: 'elder-wisdom',
    label: 'حكمة جد (عجوز)',
    language: 'ar',
    dialect: 'iraqi',
    gender: 'elder_male',
    recommendedVoiceId: 'elder-male-wise',
    recommendedStyleId: 'emotional',
    text: `يا وليدي، العمر يمشي سريع مثل الماي، بس العلم النافع والكلمة الطيبة ورضا الوالدين هي اللي تبقى للإنسان ذخر بهالدنيا وبالآخرة.`,
  },
  {
    id: 'edu-msa',
    label: 'شرح علمي (فصحى)',
    language: 'ar',
    dialect: 'msa',
    gender: 'female',
    recommendedVoiceId: 'female-doc',
    recommendedStyleId: 'balanced',
    text: `يعمل القلب كمضخة مزدوجة تحافظ على تدفق الدم في دورتين متكاملتين؛ الدورة الصغرى لتنقية الدم بالأكسجين داخل الرئتين، والدورة الكبرى لتوزيع الدم المؤكسج إلى جميع خلايا الجسم.`,
  },
  {
    id: 'en-sample',
    label: 'إعلان / شرح (English)',
    language: 'en',
    dialect: 'msa',
    gender: 'male',
    recommendedVoiceId: 'male-doc',
    recommendedStyleId: 'balanced',
    text: `Welcome to today's clinical overview. In the next two minutes, we will break down the key diagnostic criteria, first-line management, and high-yield clinical pearls you need to remember.`,
  },
];
