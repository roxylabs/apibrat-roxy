import { NextRequest, NextResponse } from 'next/server';
import { animatedWebp, validateText } from '../../../lib/render';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const text = validateText(req.nextUrl.searchParams.get('text'));
    const { data, frameCount } = await animatedWebp(text);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(data.length),
        'Content-Disposition': 'inline; filename="brat-animated.webp"',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Animation-Frames': String(frameCount),
        'X-Animation-Format': 'ANIM/ANMF'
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
