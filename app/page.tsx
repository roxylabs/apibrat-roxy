'use client';
import { useEffect, useRef, useState } from 'react';

export default function Home() {
  const [text, setText] = useState('hello world');
  const [mode, setMode] = useState<'static'|'animated'>('animated');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0, canvas.width, canvas.height);
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = []; let line = '';
    for (const word of words) { const next = line ? `${line} ${word}` : word; if (next.length > 13 && line) { lines.push(line); line = word; } else line = next; }
    if (line) lines.push(line);
    const size = Math.min(92, 520 / Math.max(1, ...lines.map(x => x.length * .52)));
    ctx.fillStyle = '#111'; ctx.font = `400 ${size}px Arial, Helvetica, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lineH = size * .92; const startY = canvas.height/2 - ((lines.length-1)*lineH)/2;
    lines.forEach((v,i) => ctx.fillText(v, canvas.width/2, startY+i*lineH));
  }, [text]);

  async function generate() {
    setBusy(true); setError(''); setPreview('');
    try {
      const endpoint = mode === 'animated' ? '/api/bratvid' : '/api/brat';
      const res = await fetch(`${endpoint}?text=${encodeURIComponent(text)}`);
      if (!res.ok) { const data = await res.json().catch(()=>({})); throw new Error(data.error || 'Gagal membuat sticker.'); }
      const blob = await res.blob(); const url = URL.createObjectURL(blob); setPreview(url);
      const a = document.createElement('a'); a.href = url; a.download = mode === 'animated' ? 'brat-animated.webp' : 'brat.webp'; a.click();
    } catch (e) { setError(e instanceof Error ? e.message : 'Terjadi kesalahan.'); }
    finally { setBusy(false); }
  }

  return <main className="shell">
    <nav className="nav"><a className="brand" href="#top"><span className="brand-mark">B</span> brat<span>labs</span></a><a className="nav-link" href="#api">API Docs ↗</a></nav>
    <section className="hero" id="top"><div className="eyebrow"><i/> STICKER STUDIO & API</div><h1>Make it <em>brat.</em></h1><p className="sub">Bikin stiker Brat simpel atau animasi kata demi kata. Tulis teks, preview, lalu generate.</p></section>
    <section className="studio">
      <div className="panel controls"><div className="panel-head"><div><span className="step">01 / CREATE</span><h2>Atur sticker</h2></div><span className="live"><i/> LIVE</span></div>
        <label htmlFor="brat-text">YOUR TEXT</label><textarea id="brat-text" maxLength={100} value={text} onChange={e=>setText(e.target.value)} placeholder="ketik sesuatu..." />
        <div className="count">{text.length}/100 karakter</div>
        <label>OUTPUT FORMAT</label><div className="segmented"><button className={mode==='static'?'active':''} onClick={()=>setMode('static')}>◻ Static WEBP</button><button className={mode==='animated'?'active':''} onClick={()=>setMode('animated')}>✳ BratVid WEBP</button></div>
        <div className="hint">{mode==='animated'?'Kata muncul berurutan dengan efek fade-in.':'Gambar Brat statis dengan background putih.'}</div>
        <button className="generate" onClick={generate} disabled={busy || !text.trim()}>{busy?'Generating...':`Generate ${mode==='animated'?'Animated':'Sticker'} ↗`}</button>
        {error && <p className="error">{error}</p>}
      </div>
      <div className="panel preview-panel"><div className="panel-head"><div><span className="step">02 / PREVIEW</span><h2>Canvas preview</h2></div><span className="canvas-tag">500 × 500</span></div>
        <div className="canvas-wrap">{preview ? <img src={preview} alt="Generated sticker preview" className="result"/> : <canvas ref={canvasRef} width={500} height={500}/>}</div>
        <div className="preview-foot"><span><i/> {preview?'GENERATED OUTPUT':'INSTANT PREVIEW'}</span><span>WHITE / BLACK</span></div>
      </div>
    </section>
    <section className="api-section" id="api"><span className="step">03 / FOR DEVELOPERS</span><h2>Ready for your bot.</h2><p>Endpoint API bisa dipanggil langsung dari plugin WhatsApp bot.</p>
      <div className="endpoint"><span className="method">GET</span><code>/api/brat?text=hello</code><span className="type">image/webp</span></div>
      <div className="endpoint"><span className="method">GET</span><code>/api/bratvid?text=hello%20world</code><span className="type">image/webp · animated</span></div>
      <pre><code>{`const response = await fetch(\n  'https://YOUR-DOMAIN.vercel.app/api/bratvid?text=hello%20world'\n);\nconst sticker = Buffer.from(await response.arrayBuffer());\n// Kirim sticker sebagai animated WebP dari bot kamu`}</code></pre>
    </section>
    <footer><span>BRATLABS © 2026</span><span>MADE FOR STICKER CREATORS</span></footer>
  </main>;
}
