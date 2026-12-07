export interface EhaInstitution {
  id: string;
  name: string;
  code: string;
  category: 'royal' | 'cabinet' | 'shura' | 'ministry';
  badgeUrl?: string;
}

export const EHA_INSTITUTIONS: EhaInstitution[] = [
  // 1. Top: Royal Court (No numeric prefix)
  {
    id: 'royal-court',
    name: 'الديوان الملكي',
    code: '',
    category: 'royal',
  },
  // 2. Right: Cabinet | Left: Shura Council (No numeric prefix)
  {
    id: 'cabinet',
    name: 'مجلس الوزراء',
    code: '',
    category: 'cabinet',
  },
  {
    id: 'shura-council',
    name: 'مجلس الشورى',
    code: '',
    category: 'shura',
  },
  // 3. Ministries ONLY numbered cleanly 01 to 16
  {id: 'public-affairs', name: 'وزارة الامور العامة', code: '01', category: 'ministry'},
  {id: 'health-env', name: 'وزارة الصحة والبيئة', code: '02', category: 'ministry'},
  {id: 'education', name: 'وزارة التربية والتعليم', code: '03', category: 'ministry'},
  {id: 'higher-ed', name: 'وزارة التعليم العالي والبحث العلمي', code: '04', category: 'ministry'},
  {id: 'transport', name: 'وزارة النقل والمواصلات', code: '05', category: 'ministry'},
  {id: 'defense-intel', name: 'وزارة الدفاع والاستخبارات', code: '06', category: 'ministry'},
  {id: 'interior', name: 'وزارة الداخلية', code: '07', category: 'ministry'},
  {id: 'religious-affairs', name: 'وزارة الشؤون الدينية', code: '08', category: 'ministry'},
  {id: 'media-comms', name: 'وزارة الاعلام والاتصالات', code: '09', category: 'ministry'},
  {id: 'emergency', name: 'وزارة الطوارئ', code: '10', category: 'ministry'},
  {id: 'finance', name: 'وزارة المالية', code: '11', category: 'ministry'},
  {id: 'foreign-affairs', name: 'وزارة الخارجية', code: '12', category: 'ministry'},
  {id: 'energy', name: 'وزارة الطاقة', code: '13', category: 'ministry'},
  {id: 'youth-sports', name: 'وزارة الشباب والرياضة', code: '14', category: 'ministry'},
  {id: 'services', name: 'وزارة الخدمات', code: '15', category: 'ministry'},
  {id: 'industry', name: 'وزارة الصناعة', code: '16', category: 'ministry'},
];

export const EHA_INSTITUTION_IDS = new Set(EHA_INSTITUTIONS.map((i) => i.id));
