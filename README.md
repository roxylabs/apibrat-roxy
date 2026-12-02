# BratLabs API

Next.js app for Vercel: Brat-style static WebP and animated WebP sticker generator.

## Local development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. Upload this folder to a GitHub repository.
2. Import the repository in Vercel.
3. Framework preset: Next.js; Build command: `npm run build`.
4. Deploy. No environment variables are required.

## API

- `GET /api/brat?text=hello` returns `image/webp`.
- `GET /api/bratvid?text=hello%20world` returns animated `image/webp`.
- `GET /api/health` returns JSON status.

Maximum input: 100 characters and 8 words. Animated output reveals words one by one with a short fade-in. The generated animation loops.

Example from a Node.js bot:

```js
const response = await fetch('https://YOUR-DOMAIN.vercel.app/api/bratvid?text=hello%20world');
if (!response.ok) throw new Error('Brat API failed');
const animatedSticker = Buffer.from(await response.arrayBuffer());
// Send animatedSticker using your WhatsApp library's animated WebP sticker method.
```

Note: Vercel function duration and payload limits depend on your Vercel plan. Keep text short for a compact sticker.
