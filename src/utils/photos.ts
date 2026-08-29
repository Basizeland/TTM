// Downscale a photo in the browser before upload so tank snapshots from a
// phone stay a few hundred KB instead of 10+ MB.
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;

export async function preparePhotoForUpload(file: File): Promise<{ blob: Blob; contentType: string }> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas not supported');
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
    );
    if (!blob) throw new Error('Could not encode the photo');
    return { blob, contentType: 'image/jpeg' };
  } finally {
    bitmap.close();
  }
}
