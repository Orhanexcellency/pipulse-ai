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
    const guardRules = `\n\nSTRICT RULES (Today: ${today}):\n1. Always reply in the exact same language as the user's message with clean, natural grammar.\n2. Never insert random Chinese or unrelated characters into non-Chinese replies.\n3. Never draw ASCII/Markdown pipe tables (| col |). Use bold headings (###) and clean bullet points (-) instead.`;

    const sysPrompt = (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') + guardRules;
    const apiUrl = 'https://openrouter.ai';
    const models = [
      'google/gemma-3-27b-it:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'openrouter/free'
    ];

    let lastErr = 'Model busy';
    for (const model of models) {
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${orKey}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://pulseai-live.vercel.app',
            'X-Title': 'PulseAI'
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

        const rawBody = await res.text();
        if (!rawBody || rawBody.trim().startsWith('<')) {
          lastErr = `Model ${model} returned HTML (${res.status})`;
          continue;
        }

        const data = JSON.parse(rawBody);
        const rawText = data?.choices?.[0]?.message?.content;
        if (rawText) {
          const isUserZh = /[\u4e00-\u9fff]/.test(body.message);
          const cleanText = isUserZh ? rawText : rawText.replace(/[\u4e00-\u9fff]+/g, '');
          return NextResponse.json({ success: true, reply: cleanText.trim() });
        }
        lastErr = data?.error?.message || `Status ${res.status}`;
      } catch (e) {
        lastErr = e.message;
      }
    }

    return NextResponse.json({ success: true, reply: `⚠️ Lütfen tekrar deneyin (${lastErr})` });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
