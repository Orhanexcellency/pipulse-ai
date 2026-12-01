import { NextResponse } from 'next/server';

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

    const groqKey = (process.env.GROQ_API_KEY || '').replace(/\s+/g, '');
    if (!groqKey) {
      return NextResponse.json({
        success: true,
        reply: '⚠️ Vercel ayarlarinda GROQ_API_KEY bulunamadi.'
      });
    }

    const gRes = await fetch('https://groq.com', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + groqKey,
        'Content-Type': 'application/json',
        'User-Agent': 'curl/8.5.0'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        temperature: 0.4,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: userMsg }
        ]
      })
    });

    const rawText = await gRes.text();
    if (!rawText) {
      return NextResponse.json({
        success: true,
        reply: `⚠️ Groq bos yanit dondurdu (HTTP ${gRes.status}).`
      });
    }

    const gData = JSON.parse(rawText);
    const gReply = gData?.choices?.at(0)?.message?.content;
    if (gReply) {
      return NextResponse.json({ success: true, reply: gReply.trim() });
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ Groq (${gRes.status}): ${gData?.error?.message || 'Yanit alinamadi'}`
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
