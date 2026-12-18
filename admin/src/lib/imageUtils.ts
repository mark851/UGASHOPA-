import { Product } from '../types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image.'));
    img.src = src;
  });
}

function renderCompressedCanvas(
  img: HTMLImageElement,
  maxWidth: number,
  initialQuality: number,
  maxChars: number,
): string {
  let width = img.width > maxWidth ? maxWidth : img.width;
  let height = Math.max(1, Math.round((img.height * width) / Math.max(1, img.width)));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  for (let pass = 0; pass < 4; pass++) {
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const qualities = [
      initialQuality,
      Math.max(0.45, initialQuality - 0.14),
      Math.max(0.38, initialQuality - 0.28),
    ];
    for (const q of qualities) {
      const out = canvas.toDataURL('image/jpeg', q);
      if (out.length <= maxChars) return out;
    }

    width = Math.max(240, Math.round(width * 0.72));
    height = Math.max(180, Math.round((img.height * width) / Math.max(1, img.width)));
  }

  return canvas.toDataURL('image/jpeg', 0.42);
}

export async function compressImageFile(
  file: File,
  maxWidth = 1080,
  quality = 0.8,
  maxChars = 240000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      try {
        const img = await loadImage(dataUrl);
        const out = renderCompressedCanvas(img, maxWidth, quality, maxChars);
        resolve(out || dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  });
}

export async function recompressDataUrl(
  dataUrl: string,
  maxWidth = 760,
  quality = 0.68,
  maxChars = 130000,
): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || dataUrl.length <= maxChars) {
    return dataUrl;
  }
  try {
    const img = await loadImage(dataUrl);
    return renderCompressedCanvas(img, maxWidth, quality, maxChars) || dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function fitProductDocUnderLimit(
  product: Product,
  maxBytes = 860000,
): Promise<Product> {
  if (JSON.stringify(product).length <= maxBytes) {
    return product;
  }

  let current = { ...product };
  const stages = [
    { maxWidth: 800, quality: 0.68, maxChars: 150000 },
    { maxWidth: 640, quality: 0.56, maxChars: 85000 },
    { maxWidth: 480, quality: 0.46, maxChars: 48000 },
  ];

  for (const stage of stages) {
    const nextImages = await Promise.all(
      (current.images || []).map((url) =>
        recompressDataUrl(url, stage.maxWidth, stage.quality, stage.maxChars),
      ),
    );
    const nextPrimary = current.image
      ? nextImages[0] ||
        (await recompressDataUrl(current.image, stage.maxWidth, stage.quality, stage.maxChars))
      : '';
    current = {
      ...current,
      image: nextPrimary,
      ...(current.images ? { images: nextImages } : {}),
    };
    if (JSON.stringify(current).length <= maxBytes) {
      return current;
    }
  }

  return current;
}
