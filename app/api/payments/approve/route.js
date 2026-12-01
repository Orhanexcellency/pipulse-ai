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

    const models = [
      'google/gemma-3-12b-it:free',
      'meta-llama/llama-3.2-3b-instruct:free',
      'openrouter/free'
    ];

    let lastInfo = 'Yanit alinamadi';

    for (const model of models) {
      const res = await fetch('https://openrouter.ai', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + orKey,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'HTTP-Referer': 'https://vercel.app',
          'X-Title': 'PulseAI'
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userMsg }
          ]
        })
      });

      const cType = res.headers.get('content-type') || '';
      if (cType.includes('application/json')) {
        const data = await res.json();
        const text = data?.choices?.at(0)?.message?.content;
        if (text) {
          return NextResponse.json({ success: true, reply: text.trim() });
        }
        lastInfo = `${model} -> ${data?.error?.message || res.status}`;
      } else {
        const htmlSnippet = (await res.text()).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
        lastInfo = `HTML (${res.status}): ${htmlSnippet}`;
      }
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ ${lastInfo}`
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
