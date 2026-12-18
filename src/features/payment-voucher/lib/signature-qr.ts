import QRCode from 'qrcode';

const scale = 8;
const margin = 4;

export async function signatureQR(verificationUrl: string): Promise<string> {
  const canvas = await QRCode.toCanvas(verificationUrl, {
    errorCorrectionLevel: 'H',
    margin,
    scale,
  });
  const logo = new Image();
  logo.src = '/branding/intgrte-logogram.png';
  // Keep the original QR usable if the branding asset is unavailable.
  try {
    await logo.decode();
  } catch {
    return canvas.toDataURL();
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.toDataURL();

  // Center an odd number of whole modules, covering at most 24% of the symbol width.
  const modules = canvas.width / scale - 2 * margin;
  const size = (2 * Math.floor((modules * 0.24 - 1) / 2) + 1) * scale;
  const start = (canvas.width - size) / 2;
  ctx.fillStyle = '#fff';
  ctx.fillRect(start, start, size, size);
  const inset = scale / 2;
  ctx.drawImage(logo, start + inset, start + inset, size - 2 * inset, size - 2 * inset);
  return canvas.toDataURL();
}
