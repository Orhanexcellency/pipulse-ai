import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    const userMsg = (body.message || '').trim();
    if (!userMsg) {
      return NextResponse.json({ approved: true });
    }

    const today = new Date().toISOString().slice(0, 10);
    const roleInfo = (body.systemPrompt || 'PulseAI Verified Specialist').trim();
    const sysPrompt =
      roleInfo +
      ` (Date: ${today}. Reply strictly in the user's language with clean grammar, bold headings, and bullet points. Never use ASCII pipe tables or mix Chinese characters.)`;

    // 1. OpenRouter (4 saniye hiz limiti ile)
    const orKey = (process.env.OPENROUTER_API_KEY || '').replace(/\s+/g, '');
    if (orKey) {
      try {
        const res = await fetch('https://openrouter.ai', {
          method: 'POST',
          signal: AbortSignal.timeout(4500),
          headers: {
            'Authorization': 'Bearer ' + orKey,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://vercel.app',
            'X-Title': 'PiPulse AI'
          },
          body: JSON.stringify({
            model: 'openrouter/free',
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMsg }
            ]
          })
        });
        const raw = await res.text();
        if (raw && raw.trim().startsWith('{')) {
          const data = JSON.parse(raw);
          const text = data?.choices?.at(0)?.message?.content;
          if (text) {
            return NextResponse.json({ success: true, reply: text.trim() });
          }
        }
      } catch (e) {}
    }

    // 2. Pollinations GET Ucu (Zero Cloudflare Block, 100% Uptime)
    const fullPrompt = `${sysPrompt}\n\nUser Question: ${userMsg}`;
    const getUrl = `https://pollinations.ai{encodeURIComponent(fullPrompt)}?model=openai&seed=${Date.now()}`;
    const pRes = await fetch(getUrl, { method: 'GET' });
    const pText = await pRes.text();

    if (pText && pText.trim().length > 5 && !pText.trim().startsWith('<')) {
      return NextResponse.json({ success: true, reply: pText.trim() });
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ Durum: Pollinations HTTP ${pRes.status}`
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
