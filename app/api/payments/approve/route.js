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
    const guardRules = `\n\nSTRICT RULES (Today: ${today}):\n1. Reply in the exact same language as the user's message with clean, natural grammar.\n2. Never insert random Chinese or unrelated characters into non-Chinese replies.\n3. Never draw ASCII/Markdown pipe tables (| col |). Use bold headings (###) and clean bullet points (-) instead.`;

    const sysPrompt = (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') + guardRules;
    const apiUrl = 'https://openrouter.ai';

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${orKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'PulseAI-PiApp/1.0',
        'HTTP-Referer': 'https://vercel.app',
        'X-Title': 'PiPulse AI'
      },
      body: JSON.stringify({
        model: 'openrouter/free',
        temperature: 0.4,
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: body.message }
        ]
      })
    });

    const data = await res.json();
    const rawText = data?.choices?.at(0)?.message?.content;
    if (rawText) {
      const isUserZh = /[\u4e00-\u9fff]/.test(body.message);
      const cleanText = isUserZh ? rawText : rawText.replace(/[\u4e00-\u9fff]+/g, '');
      return NextResponse.json({ success: true, reply: cleanText.trim() });
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ OpenRouter (${res.status}): ` + (data?.error?.message || 'Yanit alinamadi')
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
