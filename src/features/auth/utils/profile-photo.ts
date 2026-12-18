/** Resize before sending; the server independently validates and re-encodes the photo. */
export async function prepareProfilePhoto(file: File): Promise<string> {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 5 * 1024 * 1024 ||
    !file.size
  )
    throw new Error('Gunakan foto PNG, JPG, atau WebP maksimal 5 MB.');
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Foto tidak dapat dibaca. Pilih file foto yang valid.');
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Perangkat belum mendukung pengolahan foto.');
    const size = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      256,
      256,
    );
    const result = canvas.toDataURL('image/jpeg', 0.8);
    if (result.length > 90000)
      throw new Error('Foto terlalu besar. Gunakan foto yang lebih sederhana.');
    return result;
  } finally {
    bitmap.close();
  }
}
