import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'BratLabs — Brat Sticker Studio', description: 'Create Brat stickers and animated WebP stickers.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="id"><body>{children}</body></html>; }
