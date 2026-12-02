import { NextRequest, NextResponse } from 'next/server';
import { animatedWebp, validateText } from '../../../lib/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: NextRequest) {
  try {
    const text = validateText(req.nextUrl.searchParams.get('text'));
    const image = await animatedWebp(text);
    // Jangan meminta metadata dengan animated:true. Pada beberapa build libvips
    // (termasuk runtime serverless) properti internal n-pages tidak tersedia.
    // Jumlah frame sudah diketahui dari proses pembentukan animasi.
    const frameCount = 1 + validateText(text).split(/\s+/).length * 4;

    return new NextResponse(new Uint8Array(image), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Disposition': 'inline; filename="brat-animated.webp"',
        'Cache-Control': 'no-store',
        'X-Animation-Frames': String(frameCount)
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
