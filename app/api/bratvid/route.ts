import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { animatedWebp, validateText } from '../../../lib/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const text = validateText(req.nextUrl.searchParams.get('text'));
    const image = await animatedWebp(text);
    const metadata = await sharp(image, { animated: true }).metadata();

    if (!metadata.pages || metadata.pages < 2) {
      throw new Error('Hasil encoder bukan Animated WEBP.');
    }

    return new NextResponse(new Uint8Array(image), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Disposition': 'inline; filename="brat-animated.webp"',
        'Cache-Control': 'no-store',
        'X-Animation-Frames': String(metadata.pages)
      }
    });
  } catch (error) {
    console.error('[BRATVID API]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal membuat animasi.' },
      { status: 500 }
    );
  }
}
