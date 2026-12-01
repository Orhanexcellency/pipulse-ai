import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const body = await req.json();
    if (!body.message) {
      return NextResponse.json({ approved: true });
    }

    const today = new Date().toISOString().slice(0, 10);
    const basePrompt = body.systemPrompt || 'You are a helpful AI specialist on PulseAI.';
    const finalPrompt = basePrompt + ' [Date: ' + today + '. Reply strictly in the exact language of the user with flawless grammar, bold headings (###), and clean bullet points (-). Never use ASCII pipe tables or mix other languages.]';

    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (geminiKey) {
      try {
        const gRes = await fetch(
          'https://googleapis.com' + geminiKey,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: finalPrompt }] },
              contents: [{ role: 'user', parts: [{ text: body.message }] }],
              generationConfig: { temperature: 0.4 }
            })
          }
        );
        const gData = await gRes.json();
        const gText = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (gText) {
          return NextResponse.json({ success: true, reply: gText.trim() });
        }
      } catch (e) {}
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').trim();
    if (orKey) {
      const res = await fetch('https://openrouter.ai', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + orKey,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://vercel.app',
          'X-Title': 'PulseAI'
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
      if (raw && !raw.trim().startsWith('<')) {
        const data = JSON.parse(raw);
        const text = data?.choices?.[0]?.message?.content;
        if (text) {
          return NextResponse.json({ success: true, reply: text.trim() });
        }
      }
    }

    return NextResponse.json({
      success: true,
      reply: 'AI engine is currently refreshing capacity. Please tap Send again in 3 seconds.'
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: 'Notice: ' + err.message });
  }
}
