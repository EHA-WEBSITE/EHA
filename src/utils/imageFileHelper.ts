export interface EncodedImagePayload {
  name: string;
  base64: string;
  mimeType: string;
  dataUrl: string;
}

export async function readImageFileAsPayload(
  file: File
): Promise<EncodedImagePayload> {
  const mimeType = file.type || 'image/png';
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة المرفوعة.'));
    reader.readAsDataURL(file);
  });

  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  return {
    name: file.name,
    base64,
    mimeType,
    dataUrl,
  };
}
