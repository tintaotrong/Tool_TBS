export interface Point {
  /** Both are fractions (0..1) of the image size. */
  x: number;
  y: number;
}

/** Reads Gemini's pointing answer: [{"point":[y,x]}] on a 0-1000 scale. */
export const parsePoints = (json: string): Point[] => {
  // Also tolerates an answer that is still streaming
  const matches = json.matchAll(/"point"\s*:\s*\[\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\]/g);
  return Array.from(matches, m => ({ y: Number(m[1]) / 1000, x: Number(m[2]) / 1000 }));
};

const MAX_SIDE = 2048;

/** Applies camera rotation and limits the size, so dots line up with what is shown. */
export const prepareImage = async (file: File, maxSide = MAX_SIDE): Promise<File> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  // Transparent pixels would otherwise turn black in JPEG
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('FILE_FAILED'))), 'image/jpeg', 0.92));
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
};

/** Saves a copy of the photo with numbered dots and the total. */
export const downloadMarkedImage = async (file: File, points: Point[]) => {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const unit = Math.max(canvas.width, canvas.height) / 100;
  ctx.lineJoin = 'round';
  const label = (text: string, x: number, y: number, size: number) => {
    ctx.font = `bold ${size}px Roboto, Arial, sans-serif`;
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = '#fff';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#dc2626';
    ctx.fillText(text, x, y);
  };
  points.forEach((p, i) => {
    const x = p.x * canvas.width;
    const y = p.y * canvas.height;
    ctx.beginPath();
    ctx.arc(x, y, unit * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    label(String(i + 1), x + unit * 0.5, y - unit * 0.5, unit * 1.8);
  });
  label(`Total: ${points.length}`, unit, unit * 5, unit * 4.5);

  const link = document.createElement('a');
  const url = URL.createObjectURL(await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!), 'image/jpeg', 0.92)));
  link.href = url;
  link.download = `${file.name.replace(/\.[^.]+$/, '')}-dem-${points.length}.jpg`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};
