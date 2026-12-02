import sharp from 'sharp';
import { encodeAnimation } from 'wasm-webp';

export const SIZE = 512;
function escapeXml(value: string) { return value.replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!)); }
function wrapWords(text: string, maxChars = 13) {
  const words = text.trim().split(/\s+/).filter(Boolean); const lines: string[] = []; let line = '';
  for (const word of words) { const next = line ? `${line} ${word}` : word; if (next.length > maxChars && line) { lines.push(line); line = word; } else line = next; }
  if (line) lines.push(line); return lines.slice(0, 5);
}
function svgFor(text: string, revealedWords: number, opacity = 1) {
  const words = text.trim().split(/\s+/).filter(Boolean); const lines = wrapWords(words.slice(0, revealedWords).join(' '));
  const longest = Math.max(1, ...lines.map(x => x.length)); const fontSize = Math.max(25, Math.min(100, 420 / (longest * 0.56)));
  const lineHeight = fontSize * 0.94; const startY = SIZE / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.34;
  const tspans = lines.map((line, i) => `<text x="256" y="${startY + i * lineHeight}" text-anchor="middle">${escapeXml(line)}</text>`).join('');
  return Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="white"/><g fill="#111" opacity="${opacity}" font-family="Arial,Helvetica,sans-serif" font-size="${fontSize}" font-weight="900" font-style="italic" letter-spacing="-2">${tspans}</g></svg>`);
}
export async function staticWebp(text: string) { return sharp(svgFor(text, text.split(' ').length)).webp({ quality: 90 }).toBuffer(); }
export async function animatedWebp(text: string) {
  const words = text.split(' '); const frames: { data: Uint8Array; duration: number; config?: { quality: number } }[] = [];
  frames.push({ data: await sharp(svgFor('', 0)).ensureAlpha().raw().toBuffer(), duration: 180 });
  for (let count = 1; count <= words.length; count++) {
    for (const alpha of [0.28, 0.55, 0.8, 1]) {
      const rgba = await sharp(svgFor(words.slice(0, count).join(' '), count, alpha)).ensureAlpha().raw().toBuffer();
      frames.push({ data: new Uint8Array(rgba), duration: 75, config: { quality: 82 } });
    }
  }
  const encoded = await encodeAnimation(SIZE, SIZE, false, frames);
  if (!encoded) throw new Error('Animated WebP encoding failed');
  return Buffer.from(encoded);
}
export function validateText(raw: string | null) {
  const text = (raw || '').trim().replace(/\s+/g, ' ');
  if (!text) throw new Error('Masukkan teks terlebih dahulu.');
  if (text.length > 100) throw new Error('Maksimal 100 karakter.');
  if (text.split(' ').length > 8) throw new Error('Maksimal 8 kata agar animasi tetap ringan.');
  return text;
}
