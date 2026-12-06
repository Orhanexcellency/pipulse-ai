import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    const userMsg = (body.message || '').trim();
    if (!userMsg) return NextResponse.json({ approved: true });

    const cohereKey = (process.env.COHERE_API_KEY || '').trim();
    if (!cohereKey) return NextResponse.json({ success: true, reply: '⚠️ COHERE_API_KEY eksik.' });

    const today = new Date().toISOString().slice(0, 10);
    const sysPrompt = (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') +
      ` (Date: ${today}. Reply strictly in the user's language with clean grammar, bold headings, and bullet points. Never use ASCII pipe tables or mix Chinese characters.)`;

    const res = await fetch('https://cohere.ai', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${cohereKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        model: 'command-r-plus',
        preamble: sysPrompt,
        message: userMsg
      })
    });

    const raw = await res.text();
    if (!raw.trim().startsWith('{')) {
      return NextResponse.json({ success: true, reply: `⚠️ Cohere HTML (${res.status}): Uç nokta yanıt vermedi.` });
    }

    const data = JSON.parse(raw);
    if (data?.text) return NextResponse.json({ success: true, reply: data.text.trim() });

    return NextResponse.json({ success: true, reply: `⚠️ Cohere (${res.status}): ${data?.message || 'Hata'}` });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
