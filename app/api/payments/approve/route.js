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

    // 1. Google Gemini API (AIza veya AQ anahtari)
    const geminiKey = (process.env.GEMINI_API_KEY || '').replace(/\s+/g, '');
    if (geminiKey) {
      try {
        const gRes = await fetch(
          'https://googleapis.com' + encodeURIComponent(geminiKey),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sysPrompt }] },
              contents: [{ role: 'user', parts: [{ text: userMsg }] }]
            })
          }
        );
        const gRaw = await gRes.text();
        if (gRaw && gRaw.trim().startsWith('{')) {
          const gData = JSON.parse(gRaw);
          const gReply = gData?.candidates?.at(0)?.content?.parts?.at(0)?.text;
          if (gReply) {
            return NextResponse.json({ success: true, reply: gReply.trim() });
          }
        }
      } catch (e) {}
    }

    // 2. OpenRouter API
    const orKey = (process.env.OPENROUTER_API_KEY || '').replace(/\s+/g, '');
    if (orKey) {
      try {
        const res = await fetch('https://openrouter.ai', {
          method: 'POST',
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

    // 3. Sifir Cloudflare Engelli Ucretsiz AI Motoru (Pollinations OpenAI Uyumlu)
    const pRes = await fetch('https://pollinations.ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai',
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: userMsg }
        ]
      })
    });

    const pRaw = await pRes.text();
    if (pRaw && pRaw.trim().startsWith('{')) {
      const pData = JSON.parse(pRaw);
      const pReply = pData?.choices?.at(0)?.message?.content;
      if (pReply) {
        return NextResponse.json({ success: true, reply: pReply.trim() });
      }
    } else if (pRaw && !pRaw.trim().startsWith('<')) {
      return NextResponse.json({ success: true, reply: pRaw.trim() });
    }

    return NextResponse.json({
      success: true,
      reply: '⚠️ AI servisi su an yogun, lutfen tekrar deneyin.'
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
