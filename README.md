# BratLabs API

Next.js app for Vercel: Brat-style static WebP and animated WebP sticker generator.

## Local development

```bash
npm install
npm run dev
```

## Deploy to Vercel

Import this project as a Next.js app and deploy. No environment variables are required.

## API

- `GET /api/brat?text=hello` returns static `image/webp`.
- `GET /api/bratvid?text=hello%20world` returns animated `image/webp`.
- `GET /api/health` returns API status.

Maximum input: 100 characters and 8 words. BratVid reveals words one by one with a short fade-in and loops continuously.

The BratVid route verifies the output frame count and returns `X-Animation-Frames` so a static WebP cannot be silently returned as a successful animation.
