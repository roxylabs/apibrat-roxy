import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import path from 'node:path';

export const SIZE = 512;
const FONT_PATH = path.join(process.cwd(), 'assets', 'fonts', 'Lato-Regular.ttf');

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]!));
}

function wrapWords(text: string, maxChars = 13) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) { lines.push(line); line = word; }
    else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}

function svgFor(text: string, revealedWords: number, opacity = 1) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines = wrapWords(words.slice(0, revealedWords).join(' '));
  const longest = Math.max(1, ...lines.map(x => x.length));
  const fontSize = Math.max(25, Math.min(100, 420 / (longest * 0.56)));
  const lineHeight = fontSize * 0.94;
  const startY = SIZE / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.34;
  const tspans = lines.map((line, i) =>
    `<text x="256" y="${startY + i * lineHeight}" text-anchor="middle">${escapeXml(line)}</text>`
  ).join('');
  return `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg"><rect width="512" height="512" fill="#fff"/><g fill="#111" opacity="${opacity}" font-family="Lato" font-size="${fontSize}" font-weight="400" font-style="normal" letter-spacing="0">${tspans}</g></svg>`;
}

async function renderPng(text: string, revealedWords: number, opacity = 1) {
  const svg = svgFor(text, revealedWords, opacity);
  const renderer = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: {
      loadSystemFonts: false,
      fontFiles: [FONT_PATH],
      defaultFontFamily: 'Lato'
    }
  });
  return Buffer.from(renderer.render().asPng());
}

export async function staticWebp(text: string) {
  return sharp(await renderPng(text, text.trim().split(/\s+/).filter(Boolean).length))
    .webp({ quality: 90 })
    .toBuffer();
}

export async function animatedWebp(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const rawFrames: Buffer[] = [];
  const delays: number[] = [];

  rawFrames.push(await sharp(await renderPng('', 0)).ensureAlpha().raw().toBuffer());
  delays.push(180);

  for (let count = 1; count <= words.length; count++) {
    for (const alpha of [0.28, 0.55, 0.8, 1]) {
      const png = await renderPng(words.slice(0, count).join(' '), count, alpha);
      rawFrames.push(await sharp(png).ensureAlpha().raw().toBuffer());
      delays.push(75);
    }
  }

  const stackedFrames = Buffer.concat(rawFrames);
  return sharp(stackedFrames, {
    raw: { width: SIZE, height: SIZE * rawFrames.length, channels: 4, pageHeight: SIZE } as any
  }).webp({ quality: 82, loop: 0, delay: delays }).toBuffer();
}

export function validateText(raw: string | null) {
  const text = (raw || '').trim().replace(/\s+/g, ' ');
  if (!text) throw new Error('Masukkan teks terlebih dahulu.');
  if (text.length > 100) throw new Error('Maksimal 100 karakter.');
  if (text.split(' ').length > 8) throw new Error('Maksimal 8 kata agar animasi tetap ringan.');
  return text;
}
