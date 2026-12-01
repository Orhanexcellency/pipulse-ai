import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const body = await req.json();
    if (!body.message) {
      return NextResponse.json({ approved: true });
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (!orKey) {
      return NextResponse.json({ success: true, reply: 'OPENROUTER_API_KEY missing.' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const basePrompt = body.systemPrompt || 'You are a helpful AI specialist on PulseAI.';
    const finalPrompt = basePrompt + ' [Date: ' + today + '. Reply in the exact language of the user with clean formatting, bold headings, and bullet points. Do not use ASCII pipe tables or mix other languages.]';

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
          { role: 'system', content: finalPrompt },
          { role: 'user', content: body.message }
        ]
      })
    });

    const raw = await res.text();
    if (!raw || raw.trim().startsWith('<')) {
      return NextResponse.json({
        success: true,
        reply: 'AI engine is currently refreshing high-demand free capacity. Please tap Send again in 3 seconds.'
      });
    }

    const data = JSON.parse(raw);
    const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (text) {
      return NextResponse.json({ success: true, reply: text });
    }

    return NextResponse.json({
      success: true,
      reply: 'OpenRouter (' + res.status + '): ' + ((data && data.error && data.error.message) || 'Please try again')
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: 'Notice: ' + err.message });
  }
}
