import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    const userMsg = (body.message || '').trim();
    if (!userMsg) {
      return NextResponse.json({ approved: true });
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').replace(/\s+/g, '');
    if (!orKey) {
      return NextResponse.json({
        success: true,
        reply: '⚠️ Vercel ayarlarinda OPENROUTER_API_KEY eksik.'
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const roleInfo = (body.systemPrompt || 'PulseAI Verified Specialist').trim();
    const sysPrompt =
      roleInfo +
      ` (Date: ${today}. Reply strictly in the user's language with clean grammar, bold headings, and bullet points. Never use ASCII pipe tables or mix Chinese characters.)`;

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
    const firstBrace = raw.indexOf('{');
    const lastBrace = raw.lastIndexOf('}');

    if (firstBrace !== -1 && lastBrace !== -1) {
      const jsonStr = raw.slice(firstBrace, lastBrace + 1);
      const data = JSON.parse(jsonStr);
      const text = data?.choices?.at(0)?.message?.content;
      if (text) {
        return NextResponse.json({ success: true, reply: text.trim() });
      }
      if (data?.error?.message) {
        return NextResponse.json({ success: true, reply: '⚠️ OpenRouter: ' + data.error.message });
      }
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ Ham Yanit (${res.status}): ` + raw.slice(0, 120)
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
