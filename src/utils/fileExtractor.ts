import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

class BrowserFileRangeTransport extends pdfjsLib.PDFDataRangeTransport {
  private file: File;

  constructor(file: File, initialData: Uint8Array) {
    super(file.size, initialData, false, file.name);
    this.file = file;
  }

  override requestDataRange(begin: number, end: number): void {
    this.file
      .slice(begin, end)
      .arrayBuffer()
      .then((buffer) => {
        this.onDataRange(begin, new Uint8Array(buffer));
      })
      .catch(() => {
        this.onDataRange(begin, new Uint8Array(0));
      });
  }
}

export interface ExtractionResult {
  text: string;
  pageOrSlideCount: number;
  fileSizeMb: number;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream not supported');
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy.buffer])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

interface ZipEntryMeta {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  localHeaderOffset: number;
}

/**
 * Reads only the ZIP Central Directory and extracts target slide/note XML entries
 * via file.slice(), avoiding loading embedded 1GB+ ppt/media videos/images into RAM.
 */
async function extractPptxStreaming(
  file: File,
  onProgress?: (current: number, total: number, statusLabel: string) => void
): Promise<ExtractionResult | null> {
  if (typeof DecompressionStream === 'undefined') {
    return null;
  }

  const tailSize = Math.min(file.size, 262144);
  const tailOffset = file.size - tailSize;
  const tailBuf = new Uint8Array(await file.slice(tailOffset, file.size).arrayBuffer());
  const tailView = new DataView(tailBuf.buffer);

  // Locate End of Central Directory (0x06054b50) scanning backwards
  let eocdPos = -1;
  for (let i = tailBuf.length - 22; i >= 0; i--) {
    if (
      tailBuf[i] === 0x50 &&
      tailBuf[i + 1] === 0x4b &&
      tailBuf[i + 2] === 0x05 &&
      tailBuf[i + 3] === 0x06
    ) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) return null;

  let cdSize = tailView.getUint32(eocdPos + 12, true);
  let cdOffset = tailView.getUint32(eocdPos + 16, true);

  // Handle Zip64 EOCD Locator (0x07064b50) right before EOCD if present
  if (
    (cdOffset === 0xffffffff || cdSize === 0xffffffff) &&
    eocdPos >= 20 &&
    tailView.getUint32(eocdPos - 20, true) === 0x07064b50
  ) {
    const zip64EocdAbsOffset = Number(tailView.getBigUint64(eocdPos - 12, true));
    const z64Buf = await file
      .slice(zip64EocdAbsOffset, zip64EocdAbsOffset + 56)
      .arrayBuffer();
    const z64View = new DataView(z64Buf);
    if (z64View.getUint32(0, true) !== 0x06064b50) {
      return null;
    }
    cdSize = Number(z64View.getBigUint64(40, true));
    cdOffset = Number(z64View.getBigUint64(48, true));
  }

  if (cdSize <= 0 || cdSize > 64 * 1024 * 1024 || cdOffset + cdSize > file.size) {
    return null;
  }

  const cdBuf = new Uint8Array(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const cdView = new DataView(cdBuf.buffer);
  const decoder = new TextDecoder('utf-8');

  const entries = new Map<string, ZipEntryMeta>();
  let pos = 0;

  while (pos + 46 <= cdBuf.length) {
    if (cdView.getUint32(pos, true) !== 0x02014b50) break;

    const compressionMethod = cdView.getUint16(pos + 10, true);
    let compressedSize = cdView.getUint32(pos + 20, true);
    const fnLen = cdView.getUint16(pos + 28, true);
    const exLen = cdView.getUint16(pos + 30, true);
    const cmLen = cdView.getUint16(pos + 32, true);
    let localHeaderOffset = cdView.getUint32(pos + 42, true);

    const name = decoder.decode(cdBuf.subarray(pos + 46, pos + 46 + fnLen));

    // Check Zip64 extra field if needed
    if (compressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      const uncompressedSize32 = cdView.getUint32(pos + 24, true);
      let exPos = pos + 46 + fnLen;
      const exEnd = exPos + exLen;
      while (exPos + 4 <= exEnd) {
        const headerId = cdView.getUint16(exPos, true);
        const dataSize = cdView.getUint16(exPos + 2, true);
        if (headerId === 0x0001) {
          let inner = exPos + 4;
          if (uncompressedSize32 === 0xffffffff && inner + 8 <= exPos + 4 + dataSize) {
            inner += 8;
          }
          if (compressedSize === 0xffffffff && inner + 8 <= exPos + 4 + dataSize) {
            compressedSize = Number(cdView.getBigUint64(inner, true));
            inner += 8;
          }
          if (localHeaderOffset === 0xffffffff && inner + 8 <= exPos + 4 + dataSize) {
            localHeaderOffset = Number(cdView.getBigUint64(inner, true));
          }
          break;
        }
        exPos += 4 + dataSize;
      }
    }

    if (
      /^ppt\/slides\/slide\d+\.xml$/i.test(name) ||
      /^ppt\/notesSlides\/notesSlide\d+\.xml$/i.test(name)
    ) {
      entries.set(name, {
        name,
        compressionMethod,
        compressedSize,
        localHeaderOffset,
      });
    }

    pos += 46 + fnLen + exLen + cmLen;
  }

  const slideKeys = Array.from(entries.keys())
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
      const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
      return na - nb;
    });

  if (slideKeys.length === 0) return null;

  const readEntryString = async (meta: ZipEntryMeta): Promise<string> => {
    const lhHead = new DataView(
      await file
        .slice(meta.localHeaderOffset, meta.localHeaderOffset + 30)
        .arrayBuffer()
    );
    if (lhHead.getUint32(0, true) !== 0x04034b50) {
      throw new Error('Invalid local file header');
    }
    const fnLen = lhHead.getUint16(26, true);
    const exLen = lhHead.getUint16(28, true);
    const dataStart = meta.localHeaderOffset + 30 + fnLen + exLen;
    const compBytes = new Uint8Array(
      await file.slice(dataStart, dataStart + meta.compressedSize).arrayBuffer()
    );

    if (meta.compressionMethod === 0) {
      return decoder.decode(compBytes);
    }
    if (meta.compressionMethod === 8) {
      const raw = await inflateRawBytes(compBytes);
      return decoder.decode(raw);
    }
    throw new Error(`Unsupported compression method ${meta.compressionMethod}`);
  };

  const parser = new DOMParser();
  const slideTexts: string[] = [];
  const fileSizeMb = Number((file.size / (1024 * 1024)).toFixed(1));

  for (let i = 0; i < slideKeys.length; i++) {
    const slidePath = slideKeys[i];
    const slideMeta = entries.get(slidePath)!;
    const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || String(i + 1);
    const xmlStr = await readEntryString(slideMeta);
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const textNodes = Array.from(xmlDoc.getElementsByTagName('a:t'));
    const lines = textNodes.map((n) => n.textContent?.trim() || '').filter(Boolean);

    const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
    let notesText = '';
    const notesMeta = entries.get(notesPath);
    if (notesMeta) {
      const notesXml = await readEntryString(notesMeta);
      const notesDoc = parser.parseFromString(notesXml, 'application/xml');
      const noteParts = Array.from(notesDoc.getElementsByTagName('a:t'))
        .map((n) => n.textContent?.trim() || '')
        .filter((t) => t && t !== slideNum);
      if (noteParts.length > 0) {
        notesText = `\nملاحظات: ${noteParts.join(' ')}`;
      }
    }

    if (lines.length > 0 || notesText) {
      slideTexts.push(`[شريحة ${slideNum}]\n${lines.join(' — ')}${notesText}`);
    }

    if (onProgress && (i % 5 === 0 || i === slideKeys.length - 1)) {
      onProgress(
        i + 1,
        slideKeys.length,
        `جاري استخراج شريحة ${i + 1} من ${slideKeys.length} (${fileSizeMb} MB)...`
      );
    }
  }

  return {
    text: slideTexts.join('\n\n').trim(),
    pageOrSlideCount: slideKeys.length,
    fileSizeMb,
  };
}

export async function extractTextFromLargeFile(
  file: File,
  onProgress?: (current: number, total: number, statusLabel: string) => void
): Promise<ExtractionResult> {
  const nameLower = file.name.toLowerCase();
  const fileSizeMb = Number((file.size / (1024 * 1024)).toFixed(1));
  const maxBytes = 1200 * 1024 * 1024; // ~1.2 GB

  if (file.size > maxBytes) {
    throw new Error('الحد الأقصى لحجم الملزمة هو 1.2 جيجابايت.');
  }

  if (nameLower.endsWith('.pdf')) {
    const initialSize = Math.min(file.size, 65536);
    const initialBuffer = await file.slice(0, initialSize).arrayBuffer();
    const initialBytes = new Uint8Array(initialBuffer);

    const rangeTransport = new BrowserFileRangeTransport(file, initialBytes);
    const loadingTask = pdfjsLib.getDocument({
      range: rangeTransport,
      rangeChunkSize: 65536,
      disableStream: true,
      disableAutoFetch: true,
    });

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .filter(Boolean);
      const joined = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        pageTexts.push(`[صفحة ${pageNum}]\n${joined}`);
      }
      page.cleanup();

      if (onProgress && (pageNum % 5 === 0 || pageNum === totalPages)) {
        onProgress(
          pageNum,
          totalPages,
          `جاري قراءة صفحة ${pageNum} من ${totalPages} (${fileSizeMb} MB)...`
        );
      }
    }

    await loadingTask.destroy();

    const fullText = pageTexts.join('\n\n').trim();
    if (!fullText) {
      throw new Error(
        'هذا الملف عبارة عن صور ممسوحة ضوئياً لا تحتوي على نص قابل للاستخراج. جرّب ملف PDF نصي أو الصق النص يدوياً.'
      );
    }

    return {
      text: fullText,
      pageOrSlideCount: totalPages,
      fileSizeMb,
    };
  }

  if (nameLower.endsWith('.pptx')) {
    onProgress?.(0, 1, `جاري فتح ملف PowerPoint (${fileSizeMb} MB)...`);

    // Always try zero-RAM streaming extractor first for large files (or any PPTX)
    try {
      const streamed = await extractPptxStreaming(file, onProgress);
      if (streamed && streamed.text) {
        return streamed;
      }
    } catch {
      // Fall back to JSZip for small files if streaming parser hit an edge case
    }

    if (file.size > 450 * 1024 * 1024) {
      throw new Error(
        'تعذر فك ضغط هذا الملف الكبير بهذه البنية؛ جرّب تصديره كملف PDF أو إعادة حفظه كـ PPTX قياسي.'
      );
    }

    const zip = await JSZip.loadAsync(file);

    const slideEntries = Object.keys(zip.files)
      .filter((key) => /^ppt\/slides\/slide\d+\.xml$/i.test(key))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });

    if (slideEntries.length === 0) {
      throw new Error('لم يُعثر على شرائح نصية داخل ملف PowerPoint.');
    }

    const parser = new DOMParser();
    const slideTexts: string[] = [];

    for (let i = 0; i < slideEntries.length; i++) {
      const slidePath = slideEntries[i];
      const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || String(i + 1);
      const xmlStr = await zip.files[slidePath].async('string');
      const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
      const textNodes = Array.from(xmlDoc.getElementsByTagName('a:t'));
      const lines = textNodes.map((n) => n.textContent?.trim() || '').filter(Boolean);

      const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      let notesText = '';
      if (zip.files[notesPath]) {
        const notesXml = await zip.files[notesPath].async('string');
        const notesDoc = parser.parseFromString(notesXml, 'application/xml');
        const noteParts = Array.from(notesDoc.getElementsByTagName('a:t'))
          .map((n) => n.textContent?.trim() || '')
          .filter((t) => t && t !== slideNum);
        if (noteParts.length > 0) {
          notesText = `\nملاحظات: ${noteParts.join(' ')}`;
        }
      }

      if (lines.length > 0 || notesText) {
        slideTexts.push(`[شريحة ${slideNum}]\n${lines.join(' — ')}${notesText}`);
      }

      if (onProgress && (i % 5 === 0 || i === slideEntries.length - 1)) {
        onProgress(
          i + 1,
          slideEntries.length,
          `جاري قراءة شريحة ${i + 1} من ${slideEntries.length}...`
        );
      }
    }

    const fullText = slideTexts.join('\n\n').trim();
    if (!fullText) {
      throw new Error('الشرائح لا تحتوي على نصوص مقروءة.');
    }

    return {
      text: fullText,
      pageOrSlideCount: slideEntries.length,
      fileSizeMb,
    };
  }

  if (nameLower.endsWith('.ppt')) {
    throw new Error(
      'صيغة .ppt القديمة غير مدعومة مباشرة في المتصفح؛ يرجى حفظ الملف بصيغة .pptx أو .pdf ثم رفعه هنا.'
    );
  }

  if (nameLower.endsWith('.txt') || nameLower.endsWith('.md')) {
    const text = (await file.text()).trim();
    return {
      text,
      pageOrSlideCount: 1,
      fileSizeMb,
    };
  }

  throw new Error('صيغة الملف غير مدعومة؛ يرجى رفع ملف PDF أو PPTX أو TXT.');
}
