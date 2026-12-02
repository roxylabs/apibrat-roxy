import { NextRequest, NextResponse } from 'next/server';
import { staticWebp, validateText } from '../../../lib/render';
export const runtime = 'nodejs';
export async function GET(req: NextRequest) {
  try {
    const text = validateText(req.nextUrl.searchParams.get('text'));
    const image = await staticWebp(text);
    return new NextResponse(new Uint8Array(image), { headers: { 'Content-Type':'image/webp', 'Content-Disposition':'inline; filename="brat.webp"', 'Cache-Control':'public, max-age=60' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Gagal membuat gambar.' }, { status: 400 });
  }
}
