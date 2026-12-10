const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);

export interface ProcessedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

export async function processUploadedImage(
  file: File,
  maxDimension: number,
  quality = 0.86
): Promise<ProcessedImageResult> {
  if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Formato não suportado. Envie uma imagem PNG, JPG ou WEBP.');
  }

  const maxBytes = 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('A imagem ultrapassa o limite de 20 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler o arquivo de imagem.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo selecionado.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('O arquivo selecionado não é uma imagem válida.'));
    element.src = rawDataUrl;
  });

  let targetWidth = img.naturalWidth;
  let targetHeight = img.naturalHeight;

  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    const ratio = Math.min(maxDimension / targetWidth, maxDimension / targetHeight);
    targetWidth = Math.max(1, Math.round(targetWidth * ratio));
    targetHeight = Math.max(1, Math.round(targetHeight * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Preserve transparency for PNG/WEBP when possible, otherwise compress as WebP/JPEG
  const outputMime =
    file.type === 'image/png' && targetWidth <= 640 ? 'image/png' : 'image/webp';
  const compressed = canvas.toDataURL(outputMime, quality);

  return {
    dataUrl: compressed.length < rawDataUrl.length ? compressed : rawDataUrl,
    width: targetWidth,
    height: targetHeight,
  };
}
