import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';
import path from 'node:path';

export const SIZE = 512;
const FONT_PATH = path.join(process.cwd(), 'assets', 'fonts', 'LiberationSans-Bold.ttf');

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
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }

  if (line) lines.push(line);
  return lines.slice(0, 5);
}

function svgFor(text: string, revealedWords: number, opacity = 1) {
  const words = text.trim().split(/\s+/).filter(Boolean).slice(0, revealedWords);
  const lines = wrapWords(words.join(' '));
  const longest = Math.max(1, ...lines.map(line => line.length));

  // Brat-style: plain black sans-serif, bold, upright, centered.
  const fontSize = Math.max(
    34,
    Math.min(
      118,
      Math.floor(Math.min(430 / (longest * 0.62), 410 / Math.max(1, lines.length * 1.18)))
    )
  );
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

async function renderPng(text: string, revealedWords: number, opacity = 1) {
  const svg = svgFor(text, revealedWords, opacity);
  const renderer = new Resvg(svg, {
    fitTo: { mode: 'original' },
    font: {
      loadSystemFonts: false,
      fontFiles: [FONT_PATH],
      defaultFontFamily: 'Liberation Sans'
    }
  });
  return Buffer.from(renderer.render().asPng());
}

export async function staticWebp(text: string) {
  return sharp(await renderPng(text, text.trim().split(/\s+/).filter(Boolean).length))
    .webp({ quality: 90, effort: 4 })
    .toBuffer();
}

export async function animatedWebp(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const rawFrames: Buffer[] = [];
  const delays: number[] = [];

  // Initial blank frame, then each word fades in.
  rawFrames.push(
    await sharp(await renderPng('', 0)).ensureAlpha().raw().toBuffer()
  );
  delays.push(180);

  for (let count = 1; count <= words.length; count++) {
    for (const alpha of [0.25, 0.5, 0.75, 1]) {
      const png = await renderPng(words.slice(0, count).join(' '), count, alpha);
      rawFrames.push(
        await sharp(png).ensureAlpha().raw().toBuffer()
      );
      delays.push(85);
    }
  }

  const frameCount = rawFrames.length;
  const stackedFrames = Buffer.concat(rawFrames);

  // Explicit pages + raw.pageHeight are important: without a multi-page
  // input Sharp may encode only the first frame as a static WebP.
  const { data } = await sharp(stackedFrames, {
    // raw.pageHeight tells libvips that the vertically stacked raw buffer
    // contains multiple frames. Do not set the top-level `pages` option here:
    // it can make libvips query a missing `n-pages` field in serverless builds.
    raw: {
      width: SIZE,
      height: SIZE * frameCount,
      channels: 4,
      pageHeight: SIZE
    } as any
  })
    .webp({
      quality: 82,
      effort: 4,
      loop: 0,
      delay: delays
    })
    .toBuffer({ resolveWithObject: true });

  // The frame count is deterministic from the input text. Avoid a second
  // animated metadata read, which triggers vips_image_get('n-pages') on some
  // Vercel/libvips combinations.

  return data;
}

export function validateText(raw: string | null) {
  const text = (raw || '').trim().replace(/\s+/g, ' ');
  if (!text) throw new Error('Masukkan teks terlebih dahulu.');
  if (text.length > 100) throw new Error('Maksimal 100 karakter.');
  if (text.split(' ').length > 8) throw new Error('Maksimal 8 kata agar animasi tetap ringan.');
  return text;
}
