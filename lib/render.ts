import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import path from 'node:path';

export const SIZE = 512;
const FONT_PATH = path.join(process.cwd(), 'assets', 'fonts', 'LiberationSans-Bold.ttf');

type WebPChunk = { fourcc: string; data: Buffer };

function escapeXml(value: string) {
  return value.replace(/[<>&"']/g, c => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;'
  }[c]!));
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

function svgFor(text: string, opacity = 1) {
  const lines = wrapWords(text);
  const longest = Math.max(1, ...lines.map(line => line.length));
  const fontSize = Math.max(34, Math.min(118, Math.floor(Math.min(
    430 / (longest * 0.62), 410 / Math.max(1, lines.length * 1.18)
  ))));
  const lineHeight = fontSize * 1.08;
  const startY = SIZE / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.34;
  const tspans = lines.map((line, i) =>
    `<text x="256" y="${startY + i * lineHeight}" text-anchor="middle">${escapeXml(line)}</text>`
  ).join('');
  return `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" fill="#fff"/>
    <g fill="#000" opacity="${opacity}" font-family="Liberation Sans" font-size="${fontSize}" font-weight="700" font-style="normal" letter-spacing="0">${tspans}</g>
  </svg>`;
}

async function renderPng(text: string, opacity = 1) {
  const renderer = new Resvg(svgFor(text, opacity), {
    fitTo: { mode: 'original' },
    font: { loadSystemFonts: false, fontFiles: [FONT_PATH], defaultFontFamily: 'Liberation Sans' }
  });
  return Buffer.from(renderer.render().asPng());
}

/**
 * Keep the final layout fixed while revealing one word at a time.
 * Invisible future words reserve their space so previous words never shift.
 */
function svgForProgressiveWords(words: string[], visibleCount: number, activeColor: string) {
  const lines: Array<Array<{ word: string; index: number }>> = [];
  let line: Array<{ word: string; index: number }> = [];
  let lineLength = 0;

  // Calculate the complete layout once so existing words never move.
  words.forEach((word, index) => {
    const nextLength = lineLength ? lineLength + 1 + word.length : word.length;
    if (nextLength > 13 && line.length) {
      lines.push(line);
      line = [];
      lineLength = 0;
    }
    line.push({ word, index });
    lineLength = lineLength ? lineLength + 1 + word.length : word.length;
  });
  if (line.length) lines.push(line);

  const longest = Math.max(1, ...lines.map(items =>
    items.reduce((sum, item) => sum + item.word.length, 0) + items.length - 1
  ));
  const fontSize = Math.max(34, Math.min(118, Math.floor(Math.min(
    430 / (longest * 0.62), 410 / Math.max(1, lines.length * 1.18)
  ))));
  const lineHeight = fontSize * 1.08;
  const startY = SIZE / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize * 0.34;

  const textLines = lines.map((items, lineIndex) => {
    const spans = items.map((item, itemIndex) => {
      const fill = item.index < visibleCount - 1
        ? '#000000'
        : item.index === visibleCount - 1
          ? activeColor
          : '#ffffff';
      return `${itemIndex ? ' ' : ''}<tspan fill="${fill}">${escapeXml(item.word)}</tspan>`;
    }).join('');
    return `<text x="256" y="${startY + lineIndex * lineHeight}" text-anchor="middle">${spans}</text>`;
  }).join('');

  return `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" fill="#fff"/>
    <g font-family="Liberation Sans" font-size="${fontSize}" font-weight="700" font-style="normal" letter-spacing="0">${textLines}</g>
  </svg>`;
}

async function renderProgressivePng(words: string[], visibleCount: number, activeColor: string) {
  const renderer = new Resvg(svgForProgressiveWords(words, visibleCount, activeColor), {
    fitTo: { mode: 'original' },
    font: { loadSystemFonts: false, fontFiles: [FONT_PATH], defaultFontFamily: 'Liberation Sans' }
  });
  return Buffer.from(renderer.render().asPng());
}

export async function staticWebp(text: string) {
  return sharp(await renderPng(text)).webp({ quality: 90, effort: 4 }).toBuffer();
}

function readWebPChunks(webp: Buffer): WebPChunk[] {
  if (webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('Frame encoder did not return a valid WebP image.');
  }
  const chunks: WebPChunk[] = [];
  let offset = 12;
  while (offset + 8 <= webp.length) {
    const fourcc = webp.toString('ascii', offset, offset + 4);
    const size = webp.readUInt32LE(offset + 4);
    const start = offset + 8;
    const end = start + size;
    if (end > webp.length) throw new Error('Invalid WebP chunk length.');
    chunks.push({ fourcc, data: webp.subarray(start, end) });
    offset = end + (size & 1);
  }
  if (offset !== webp.length) throw new Error('Invalid WebP RIFF padding.');
  return chunks;
}

function makeChunk(fourcc: string, data: Buffer) {
  const header = Buffer.alloc(8);
  header.write(fourcc, 0, 4, 'ascii');
  header.writeUInt32LE(data.length, 4);
  return data.length & 1 ? Buffer.concat([header, data, Buffer.from([0])]) : Buffer.concat([header, data]);
}

function write24(value: number) {
  const b = Buffer.alloc(3);
  b[0] = value & 255; b[1] = (value >>> 8) & 255; b[2] = (value >>> 16) & 255;
  return b;
}

function makeAnimatedWebP(frameWebps: Buffer[], delays: number[]) {
  if (!frameWebps.length || frameWebps.length !== delays.length) throw new Error('Animation frames are incomplete.');
  const vp8x = Buffer.alloc(10);
  vp8x[0] = 0x02; // VP8X animation flag.
  write24(SIZE - 1).copy(vp8x, 4);
  write24(SIZE - 1).copy(vp8x, 7);

  const anim = Buffer.alloc(6);
  anim.set([255, 255, 255, 255], 0); // BGRA background; infinite loop.
  anim.writeUInt16LE(0, 4);

  const outputChunks: Buffer[] = [makeChunk('VP8X', vp8x), makeChunk('ANIM', anim)];
  for (let i = 0; i < frameWebps.length; i++) {
    const chunks = readWebPChunks(frameWebps[i]);
    const imageChunks = chunks.filter(c => c.fourcc === 'ALPH' || c.fourcc === 'VP8 ' || c.fourcc === 'VP8L');
    if (!imageChunks.some(c => c.fourcc === 'VP8 ' || c.fourcc === 'VP8L')) {
      throw new Error(`Frame ${i + 1} has no VP8/VP8L image data.`);
    }
    const frameHeader = Buffer.concat([
      write24(0), write24(0), write24(SIZE - 1), write24(SIZE - 1),
      write24(Math.max(20, Math.min(0xffffff, Math.round(delays[i])))), Buffer.from([0])
    ]);
    const framePayload = Buffer.concat([frameHeader, ...imageChunks.map(c => makeChunk(c.fourcc, c.data))]);
    outputChunks.push(makeChunk('ANMF', framePayload));
  }

  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...outputChunks]);
  const riffHeader = Buffer.alloc(8);
  riffHeader.write('RIFF', 0, 4, 'ascii');
  riffHeader.writeUInt32LE(body.length, 4);
  return Buffer.concat([riffHeader, body]);
}

export async function animatedWebp(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const frames: Buffer[] = [];
  const delays: number[] = [];

  // The new word transitions from light grey to black. Earlier words stay
  // black, and future words stay white (invisible), so no word blinks.
  const revealShades = [
    { color: '#b8b8b8', delay: 120 },
    { color: '#666666', delay: 120 },
    { color: '#000000', delay: 420 }
  ];

  const blank = await renderPng('');
  frames.push(await sharp(blank).webp({ quality: 86, effort: 4 }).toBuffer());
  delays.push(180);

  for (let count = 1; count <= words.length; count++) {
    for (const shade of revealShades) {
      const png = await renderProgressivePng(words, count, shade.color);
      frames.push(await sharp(png).webp({ quality: 86, effort: 4 }).toBuffer());
      delays.push(shade.delay);
    }
  }

  const data = makeAnimatedWebP(frames, delays);
  const ids = readWebPChunks(data).map(chunk => chunk.fourcc);
  const actualFrames = ids.filter(id => id === 'ANMF').length;
  if (!ids.includes('VP8X') || !ids.includes('ANIM') || actualFrames !== frames.length) {
    throw new Error(`Animated WebP validation failed (ANIM=${ids.includes('ANIM')}, frames=${actualFrames}/${frames.length}).`);
  }
  return { data, frameCount: actualFrames };
}

export function validateText(raw: string | null) {
  const text = (raw || '').trim().replace(/\s+/g, ' ');
  if (!text) throw new Error('Masukkan teks terlebih dahulu.');
  if (text.length > 100) throw new Error('Maksimal 100 karakter.');
  if (text.split(' ').length > 8) throw new Error('Maksimal 8 kata agar animasi tetap ringan.');
  return text;
}
