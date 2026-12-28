/**
 * Resizes and compresses an image File, Blob, or URL into a lightweight JPEG data URL
 * so uploads stay fast and localStorage can comfortably hold recent session thumbnails.
 */
export async function compressImageToDataUrl(
  source: File | Blob | string,
  maxEdge = 1280,
  quality = 0.82,
): Promise<{ dataUrl: string; mimeType: string }> {
  let blobUrl: string | null = null;
  let imgSrc: string;

  if (typeof source === 'string') {
    if (source.startsWith('data:')) {
      imgSrc = source;
    } else {
      const res = await fetch(source);
      if (!res.ok) {
        throw new Error('Could not load image file.');
      }
      const blob = await res.blob();
      blobUrl = URL.createObjectURL(blob);
      imgSrc = blobUrl;
    }
  } else {
    blobUrl = URL.createObjectURL(source);
    imgSrc = blobUrl;
  }

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('This image could not be decoded. Please try a JPG or PNG.'));
      el.src = imgSrc;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    const scale = Math.min(1, maxEdge / Math.max(natW, natH));
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas is unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl, mimeType: 'image/jpeg' };
  } finally {
    if (blobUrl) {
      URL.revokeObjectURL(blobUrl);
    }
  }
}

export async function createThumbnailDataUrl(
  sourceDataUrl: string,
  maxEdge = 720,
  quality = 0.72,
): Promise<string> {
  try {
    const { dataUrl } = await compressImageToDataUrl(sourceDataUrl, maxEdge, quality);
    return dataUrl;
  } catch {
    return sourceDataUrl;
  }
}
