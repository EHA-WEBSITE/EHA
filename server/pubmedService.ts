export type ResearchSourceId =
  | 'all'
  | 'top_journals'
  | 'cochrane_guidelines'
  | 'cardiology'
  | 'internal_med'
  | 'surgery_obgyn_peds';

export interface ResearchArticle {
  id: string;
  pmid: string | null;
  pmcid: string | null;
  doi: string | null;
  title: string;
  authors: string;
  journal: string;
  pubDate: string;
  pubYear: string;
  abstract: string;
  citedByCount: number;
  isOpenAccess: boolean;
  pubType: string;
  pubmedUrl: string | null;
  doiUrl: string | null;
  pmcUrl: string | null;
  sourceLabel: string;
}

export interface ResearchSearchResult {
  query: string;
  resolvedEnglishQuery: string;
  source: ResearchSourceId;
  totalCount: number;
  articles: ResearchArticle[];
  fetchedAt: string;
}

export const RESEARCH_SOURCE_LABELS: Record<ResearchSourceId, string> = {
  all: 'كل المجلات المحكمة (PubMed & Europe PMC)',
  top_journals: 'كبرى المجلات الطبية (NEJM / Lancet / JAMA / BMJ / Nature Med)',
  cochrane_guidelines: 'مراجعات Cochrane والإرشادات السريرية (Meta-Analysis & Guidelines)',
  cardiology: 'أمراض القلب والأوعية (Circulation / EHJ / JACC)',
  internal_med: 'الباطنية والغدد والصدرية (Diabetes Care / Gut / Chest / Kidney Int)',
  surgery_obgyn_peds: 'الجراحة والنسائية والأطفال (Ann Surg / BJOG / Pediatrics)',
};

const JOURNAL_FILTER_CLAUSES: Record<ResearchSourceId, string> = {
  all: 'SRC:MED AND HAS_ABSTRACT:Y',
  top_journals:
    'SRC:MED AND HAS_ABSTRACT:Y AND (JOURNAL:"N Engl J Med" OR JOURNAL:"Lancet" OR JOURNAL:"JAMA" OR JOURNAL:"BMJ" OR JOURNAL:"Nat Med" OR JOURNAL:"Ann Intern Med")',
  cochrane_guidelines:
    'SRC:MED AND HAS_ABSTRACT:Y AND (JOURNAL:"Cochrane Database Syst Rev" OR PUB_TYPE:"Practice Guideline" OR PUB_TYPE:"Guideline" OR PUB_TYPE:"Meta-Analysis" OR PUB_TYPE:"Systematic Review")',
  cardiology:
    'SRC:MED AND HAS_ABSTRACT:Y AND (JOURNAL:"Circulation" OR JOURNAL:"Eur Heart J" OR JOURNAL:"J Am Coll Cardiol" OR JOURNAL:"Hypertension")',
  internal_med:
    'SRC:MED AND HAS_ABSTRACT:Y AND (JOURNAL:"Diabetes Care" OR JOURNAL:"Gut" OR JOURNAL:"Chest" OR JOURNAL:"Kidney Int" OR JOURNAL:"Gastroenterology")',
  surgery_obgyn_peds:
    'SRC:MED AND HAS_ABSTRACT:Y AND (JOURNAL:"Ann Surg" OR JOURNAL:"JAMA Surg" OR JOURNAL:"Obstet Gynecol" OR JOURNAL:"BJOG" OR JOURNAL:"Pediatrics")',
};

const PUBMED_JOURNAL_FILTERS: Record<ResearchSourceId, string> = {
  all: 'hasabstract[text]',
  top_journals:
    'hasabstract[text] AND ("N Engl J Med"[Journal] OR "Lancet"[Journal] OR "JAMA"[Journal] OR "BMJ"[Journal] OR "Nat Med"[Journal] OR "Ann Intern Med"[Journal])',
  cochrane_guidelines:
    'hasabstract[text] AND ("Cochrane Database Syst Rev"[Journal] OR "Practice Guideline"[Publication Type] OR "Guideline"[Publication Type] OR "Meta-Analysis"[Publication Type])',
  cardiology:
    'hasabstract[text] AND ("Circulation"[Journal] OR "Eur Heart J"[Journal] OR "J Am Coll Cardiol"[Journal])',
  internal_med:
    'hasabstract[text] AND ("Diabetes Care"[Journal] OR "Gut"[Journal] OR "Chest"[Journal] OR "Kidney Int"[Journal])',
  surgery_obgyn_peds:
    'hasabstract[text] AND ("Ann Surg"[Journal] OR "Obstet Gynecol"[Journal] OR "BJOG"[Journal] OR "Pediatrics"[Journal])',
};

const AR_MEDICAL_GLOSSARY: Array<[RegExp, string]> = [
  [/ارتفاع ضغط الدم|ضغط الدم|الضغط/g, 'hypertension blood pressure'],
  [/السكري النوع الثاني|داء السكري|السكري|السكر/g, 'diabetes mellitus'],
  [/قصور القلب|فشل القلب|عجز القلب/g, 'heart failure'],
  [/احتشاء عضلة القلب|الجلطة القلبية|الذبحة/g, 'myocardial infarction acute coronary syndrome'],
  [/السكتة الدماغية|الجلطة الدماغية/g, 'stroke ischemic stroke'],
  [/الرجفان الأذيني|الرجفان الاذيني|اضطراب النظم/g, 'atrial fibrillation arrhythmia'],
  [/الربو القصبي|الربو/g, 'bronchial asthma'],
  [/الانسداد الرئوي المزمن|التهاب القصبات/g, 'COPD chronic obstructive pulmonary disease'],
  [/الانصمام الرئوي|الجلطة الرئوية|تجلط الدم/g, 'pulmonary embolism venous thromboembolism'],
  [/ذات الرئة|الالتهاب الرئوي/g, 'pneumonia'],
  [/تسمم الحمل|مقدمات الارتعاج/g, 'preeclampsia'],
  [/نزيف ما بعد الولادة|نزف الولادة/g, 'postpartum hemorrhage'],
  [/التهاب الزائدة/g, 'appendicitis'],
  [/التهاب المرارة|حصى المرارة/g, 'cholecystitis gallstones'],
  [/انسداد الامعاء|انسداد الأمعاء/g, 'intestinal obstruction'],
  [/التهاب السحايا/g, 'meningitis'],
  [/فقر الدم بعوز الحديد|فقر الدم|الأنيميا/g, 'iron deficiency anemia'],
  [/يرقان حديثي الولادة|ابو صفار|أبو صفار/g, 'neonatal hyperbilirubinemia jaundice'],
  [/القصور الكلوي|الفشل الكلوي|امراض الكلى|أمراض الكلى|الكلى|الكلية/g, 'chronic kidney disease acute kidney injury renal'],
  [/تشمع الكبد|تليف الكبد|التهاب الكبد|الكبد/g, 'liver cirrhosis hepatitis hepatic'],
  [/الغدة الدرقية|فرط نشاط الدرق|قصور الدرق/g, 'thyroid hypothyroidism hyperthyroidism'],
  [/الصرع|نوبات الصرع|الاعصاب|الأعصاب/g, 'epilepsy seizures neurology'],
  [/التهاب المفاصل|الروماتيزم|العظام|الكسور/g, 'arthritis rheumatoid osteoporosis orthopedic'],
  [/المعدة|القرحة|القولون|الجهاز الهضمي/g, 'gastric peptic ulcer inflammatory bowel disease'],
  [/الأمراض الجلدية|الجلدية|الاكزيما|الصدفية/g, 'dermatology eczema psoriasis'],
  [/تخطيط القلب/g, 'electrocardiogram ECG arrhythmia'],
  [/مضادات حيوية|المضادات الحيوية|العدوى|تسمم الدم|الانتان/g, 'antibiotics antimicrobial sepsis'],
  [/أورام|السرطان|سرطان/g, 'cancer oncology'],
  [/طب الأطفال|الأطفال|حديثي الولادة/g, 'pediatrics neonatal children'],
  [/النسائية والتوليد|النسائية|الحمل|الولادة/g, 'obstetrics pregnancy gynecology'],
  [/الجراحة العامة|الجراحة/g, 'surgery surgical'],
  [/الباطنية|الطب الباطني/g, 'internal medicine'],
  [/الطوارئ|الحالات الحرجة|العناية المركزة/g, 'emergency critical care ICU'],
  [/الكوليسترول|الدهون|السمنة/g, 'dyslipidemia hyperlipidemia obesity'],
  [/اللقاح|التطعيم|المناعة/g, 'vaccine immunization immunology'],
  [/إرشادات|علاج|بروتوكول|توصيات|تشخيص/g, 'guideline management treatment diagnosis'],
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const researchCache = new Map<string, {expiresAt: number; data: ResearchSearchResult}>();

export function containsArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function quickTranslateArabicQuery(rawQuery: string): string {
  let out = rawQuery.trim();
  if (!out) return '';
  for (const [pattern, replacement] of AR_MEDICAL_GLOSSARY) {
    if (pattern.test(out)) {
      out = out.replace(pattern, ` ${replacement} `);
    }
  }
  // Keep ASCII/English words & spaces cleanly
  const asciiOnly = out
    .replace(/[\u0600-\u06FF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return asciiOnly;
}

function cleanScientificText(input: string | undefined | null): string {
  if (!input) return '';
  return input
    .replace(/<\/?(?:jats:)?(?:p|sec|title|italic|i|b|bold|sup|sub|br|h\d|li|ul|ol)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function formatEuropePmcAuthor(raw: string | undefined): string {
  if (!raw) return 'Authors unavailable';
  const cleaned = raw.trim();
  return cleaned.length > 120 ? `${cleaned.slice(0, 117)}...` : cleaned;
}

async function fetchFromEuropePmc(
  query: string,
  source: ResearchSourceId,
  sort: 'date' | 'citations',
  limit: number
): Promise<{totalCount: number; articles: ResearchArticle[]}> {
  const filterClause = JOURNAL_FILTER_CLAUSES[source] || JOURNAL_FILTER_CLAUSES.all;
  const trimmedQ = query.trim();
  const fullQuery =
    trimmedQ && trimmedQ.toLowerCase() !== 'latest'
      ? `(${trimmedQ}) AND ${filterClause}`
      : filterClause;

  const sortParam = sort === 'citations' ? 'CITED desc' : 'P_PDATE_D desc';
  const url =
    `https://www.ebi.ac.uk/europepmc/webservices/rest/search` +
    `?query=${encodeURIComponent(fullQuery)}` +
    `&resultType=core` +
    `&pageSize=${Math.min(25, Math.max(4, limit))}` +
    `&sort=${encodeURIComponent(sortParam)}` +
    `&format=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {Accept: 'application/json', 'User-Agent': 'EHA-Medical-Research/1.0'},
    });
    if (!res.ok) {
      throw new Error(`Europe PMC HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      hitCount?: number;
      resultList?: {
        result?: Array<{
          id?: string;
          pmid?: string;
          pmcid?: string;
          doi?: string;
          title?: string;
          authorString?: string;
          journalTitle?: string;
          journalInfo?: {journal?: {title?: string; medlineAbbreviation?: string}};
          pubYear?: string;
          firstPublicationDate?: string;
          abstractText?: string;
          citedByCount?: number;
          isOpenAccess?: string;
          pubTypeList?: {pubType?: string[]};
        }>;
      };
    };

    const rawList = json.resultList?.result || [];
    const articles: ResearchArticle[] = rawList
      .filter((item) => item.title && item.abstractText)
      .map((item) => {
        const pmid = item.pmid ? String(item.pmid) : null;
        const pmcid = item.pmcid ? String(item.pmcid) : null;
        const doi = item.doi ? String(item.doi) : null;
        const journal =
          item.journalTitle ||
          item.journalInfo?.journal?.title ||
          item.journalInfo?.journal?.medlineAbbreviation ||
          'PubMed Indexed Journal';
        const pubDate = item.firstPublicationDate || item.pubYear || '';
        const pubYear = item.pubYear || pubDate.slice(0, 4) || '';
        const pubTypes = item.pubTypeList?.pubType || [];
        const pubType =
          pubTypes.find((t) => /guideline|meta-analysis|systematic|randomized/i.test(t)) ||
          pubTypes[0] ||
          'Journal Article';
        return {
          id: pmid ? `pmid-${pmid}` : doi ? `doi-${doi}` : `epmc-${item.id || Math.random()}`,
          pmid,
          pmcid,
          doi,
          title: cleanScientificText(item.title),
          authors: formatEuropePmcAuthor(item.authorString),
          journal: cleanScientificText(journal),
          pubDate,
          pubYear,
          abstract: cleanScientificText(item.abstractText),
          citedByCount: Number(item.citedByCount || 0),
          isOpenAccess: item.isOpenAccess === 'Y' || Boolean(pmcid),
          pubType,
          pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null,
          doiUrl: doi ? `https://doi.org/${doi}` : null,
          pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : null,
          sourceLabel: pmid ? 'PubMed / Europe PMC' : 'Europe PMC',
        };
      });

    return {
      totalCount: Number(json.hitCount || articles.length),
      articles,
    };
  } finally {
    clearTimeout(timer);
  }
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? cleanScientificText(decodeXmlEntities(match[1])) : '';
}

async function fetchFromNcbiPubMed(
  query: string,
  source: ResearchSourceId,
  limit: number
): Promise<{totalCount: number; articles: ResearchArticle[]}> {
  const filterClause = PUBMED_JOURNAL_FILTERS[source] || PUBMED_JOURNAL_FILTERS.all;
  const trimmedQ = query.trim();
  const term =
    trimmedQ && trimmedQ.toLowerCase() !== 'latest'
      ? `(${trimmedQ}) AND ${filterClause}`
      : filterClause;

  const searchUrl =
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi` +
    `?db=pubmed&term=${encodeURIComponent(term)}` +
    `&retmax=${Math.min(20, Math.max(4, limit))}` +
    `&sort=pub+date&retmode=json`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const searchRes = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {'User-Agent': 'EHA-Medical-Research/1.0'},
    });
    if (!searchRes.ok) {
      throw new Error(`PubMed esearch HTTP ${searchRes.status}`);
    }
    const searchJson = (await searchRes.json()) as {
      esearchresult?: {count?: string; idlist?: string[]};
    };
    const ids = searchJson.esearchresult?.idlist || [];
    const totalCount = Number(searchJson.esearchresult?.count || ids.length);
    if (ids.length === 0) {
      return {totalCount: 0, articles: []};
    }

    const fetchUrl =
      `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi` +
      `?db=pubmed&id=${encodeURIComponent(ids.join(','))}&retmode=xml`;
    const fetchRes = await fetch(fetchUrl, {
      signal: controller.signal,
      headers: {'User-Agent': 'EHA-Medical-Research/1.0'},
    });
    if (!fetchRes.ok) {
      throw new Error(`PubMed efetch HTTP ${fetchRes.status}`);
    }
    const xml = await fetchRes.text();
    const articleBlocks = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || [];
    const articles: ResearchArticle[] = [];

    for (const block of articleBlocks) {
      const pmid = extractXmlTag(block, 'PMID');
      const title = extractXmlTag(block, 'ArticleTitle');
      const abstractParts = [...block.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/gi)].map(
        (m) => {
          const labelMatch = m[1].match(/Label="([^"]+)"/i);
          const body = cleanScientificText(decodeXmlEntities(m[2]));
          return labelMatch ? `${labelMatch[1]}: ${body}` : body;
        }
      );
      const abstract = abstractParts.join(' ').trim();
      if (!title || !abstract) continue;

      const journal =
        extractXmlTag(block, 'ISOAbbreviation') ||
        extractXmlTag(block, 'Title') ||
        'PubMed Journal';
      const year =
        extractXmlTag(block, 'Year') || new Date().getFullYear().toString();
      const month = extractXmlTag(block, 'Month') || '';
      const day = extractXmlTag(block, 'Day') || '';
      const pubDate = [year, month, day].filter(Boolean).join(' ');

      const doiMatch = block.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/i);
      const pmcMatch = block.match(/<ArticleId IdType="pmc">([^<]+)<\/ArticleId>/i);
      const doi = doiMatch ? doiMatch[1].trim() : null;
      const pmcid = pmcMatch ? pmcMatch[1].trim() : null;

      const authorMatches = [...block.matchAll(/<Author[^>]*>[\s\S]*?<LastName>([\s\S]*?)<\/LastName>[\s\S]*?<Initials>([\s\S]*?)<\/Initials>[\s\S]*?<\/Author>/gi)];
      const authors =
        authorMatches.length > 0
          ? authorMatches
              .slice(0, 4)
              .map((m) => `${cleanScientificText(m[1])} ${cleanScientificText(m[2])}`)
              .join(', ') + (authorMatches.length > 4 ? ' et al.' : '')
          : 'PubMed Authors';

      articles.push({
        id: `pmid-${pmid}`,
        pmid: pmid || null,
        pmcid,
        doi,
        title,
        authors,
        journal,
        pubDate,
        pubYear: year,
        abstract,
        citedByCount: 0,
        isOpenAccess: Boolean(pmcid),
        pubType: extractXmlTag(block, 'PublicationType') || 'Journal Article',
        pubmedUrl: pmid ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/` : null,
        doiUrl: doi ? `https://doi.org/${doi}` : null,
        pmcUrl: pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/` : null,
        sourceLabel: 'PubMed (NIH/NLM)',
      });
    }

    return {totalCount, articles};
  } finally {
    clearTimeout(timer);
  }
}

export async function searchScientificLiterature(options: {
  query?: string;
  source?: ResearchSourceId;
  sort?: 'date' | 'citations';
  limit?: number;
  translateArabicQuery?: (arabicQuery: string) => Promise<string>;
}): Promise<ResearchSearchResult> {
  const rawQuery = (options.query || '').trim();
  const source: ResearchSourceId =
    options.source && options.source in JOURNAL_FILTER_CLAUSES
      ? options.source
      : 'all';
  const sort = options.sort === 'citations' ? 'citations' : 'date';
  const limit = Math.min(20, Math.max(4, options.limit || 10));

  let resolvedEnglishQuery = rawQuery;
  if (rawQuery && containsArabicText(rawQuery)) {
    const quick = quickTranslateArabicQuery(rawQuery);
    if (quick.length >= 3) {
      resolvedEnglishQuery = quick;
    } else if (options.translateArabicQuery) {
      try {
        const translated = await options.translateArabicQuery(rawQuery);
        if (translated.trim().length >= 2) {
          resolvedEnglishQuery = translated.trim();
        }
      } catch {
        resolvedEnglishQuery = quick || 'clinical medicine guideline';
      }
    }
  }

  const cacheKey = `${resolvedEnglishQuery.toLowerCase()}|${source}|${sort}|${limit}`;
  const cached = researchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.data,
      query: rawQuery,
    };
  }

  let totalCount = 0;
  let articles: ResearchArticle[] = [];

  try {
    const epmc = await fetchFromEuropePmc(resolvedEnglishQuery, source, sort, limit);
    totalCount = epmc.totalCount;
    articles = epmc.articles;
  } catch (err) {
    console.warn('Europe PMC query fallback to NCBI PubMed:', err instanceof Error ? err.message : err);
  }

  // Fallback or supplement via direct NCBI PubMed if Europe PMC returned 0 or failed
  if (articles.length === 0) {
    try {
      const pm = await fetchFromNcbiPubMed(resolvedEnglishQuery, source, limit);
      totalCount = pm.totalCount;
      articles = pm.articles;
    } catch (err) {
      console.warn('NCBI PubMed fallback error:', err instanceof Error ? err.message : err);
    }
  }

  const result: ResearchSearchResult = {
    query: rawQuery,
    resolvedEnglishQuery,
    source,
    totalCount,
    articles,
    fetchedAt: new Date().toISOString(),
  };

  if (articles.length > 0) {
    researchCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: result,
    });
  }

  return result;
}
