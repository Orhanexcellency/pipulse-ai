import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const body = await req.json();
    if (!body.message) {
      return NextResponse.json({ approved: true });
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (!orKey) {
      return NextResponse.json({ success: true, reply: '⚠️ OPENROUTER_API_KEY eksik.' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const sysPrompt =
      (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') +
      ` (Current Date: ${today}. Reply strictly in the exact language of the user with clean grammar, bold headings, and bullet points. Never use ASCII pipe tables or mix unrelated characters.)`;

    const orModels = [
      'meta-llama/llama-3.3-70b-instruct:free',
      'google/gemma-3-27b-it:free',
      'openrouter/free'
    ];

    let lastStatus = 'Busy';
    for (const model of orModels) {
      try {
        const res = await fetch('https://openrouter.ai', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${orKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://vercel.app',
            'X-Title': 'PiPulse AI'
          },
          body: JSON.stringify({
            model,
            temperature: 0.4,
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
          lastStatus = `${model}: ${data?.error?.message || res.status}`;
        } else {
          lastStatus = `${model}: HTML (${res.status})`;
        }
      } catch (e) {
        lastStatus = e.message;
      }
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ Lutfen tekrar deneyin (${lastStatus})`
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
