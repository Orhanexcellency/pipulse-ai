import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const body = await req.json();
    if (!body.message) {
      return NextResponse.json({ approved: true });
    }

    const today = new Date().toISOString().slice(0, 10);
    const sysPrompt =
      (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') +
      ` (Current Date: ${today}. Reply strictly in the exact language of the user with clean grammar, bold headings, and bullet points. Never use ASCII pipe tables or mix unrelated characters.)`;

    const groqKey = (process.env.GROQ_API_KEY || '').trim();
    if (groqKey) {
      try {
        const gRes = await fetch('https://groq.com', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.3-70b-versatile',
            temperature: 0.4,
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: body.message }
            ]
          })
        });
        const gTextRaw = await gRes.text();
        if (gTextRaw && !gTextRaw.trim().startsWith('<')) {
          const gData = JSON.parse(gTextRaw);
          const gReply = gData?.choices?.at(0)?.message?.content;
          if (gReply) {
            return NextResponse.json({ success: true, reply: gReply });
          }
        }
      } catch (e) {}
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (orKey) {
      const res = await fetch('https://openrouter.ai', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${orKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://vercel.app',
          'X-Title': 'PiPulse AI'
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: body.message }
          ]
        })
      });
      const raw = await res.text();
      if (raw && !raw.trim().startsWith('<')) {
        const data = JSON.parse(raw);
        const text = data?.choices?.at(0)?.message?.content;
        if (text) {
          return NextResponse.json({ success: true, reply: text });
        }
      }
    }

    return NextResponse.json({
      success: true,
      reply: '⚠️ AI servisi su an yogun, lutfen 3 saniye sonra tekrar deneyin.'
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
