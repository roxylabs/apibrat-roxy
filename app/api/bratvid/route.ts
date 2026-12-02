import { NextRequest, NextResponse } from 'next/server';
import { animatedWebp, validateText } from '../../../lib/render';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;
export async function GET(req: NextRequest) {
  try {
    const text = validateText(req.nextUrl.searchParams.get('text'));
    const image = await animatedWebp(text);
    return new NextResponse(new Uint8Array(image), { headers: { 'Content-Type':'image/webp', 'Content-Disposition':'inline; filename="brat-animated.webp"', 'Cache-Control':'public, max-age=60' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal membuat animasi.' }, { status: 400 });
  }
}
