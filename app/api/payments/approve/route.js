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

    const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const guardRules = `\n\nCRITICAL QUALITY RULES (Current Date: ${today}):\n1. Reply strictly in the exact language of the user's message with flawless grammar and natural phrasing.\n2. NEVER mix Chinese, Japanese, or unrelated characters into non-Chinese responses.\n3. NEVER draw ASCII/Markdown pipe tables (| col |). Use clean bold headings (###) and crisp bullet points (-) instead.\n4. Give concrete, structured, high-value answers. If real-time live web prices are needed, clearly note the latest estimated range for ${today}.`;

    const sysPrompt = (body.systemPrompt || 'You are a helpful AI specialist on PulseAI.') + guardRules;
    const apiUrl = 'https://openrouter.ai';
    const models = ['google/gemma-3-27b-it:free', 'meta-llama/llama-3.3-70b-instruct:free', 'openrouter/free'];

    let lastErr = 'Yanit alinamadi';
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

        const data = await res.json();
        const rawText = data?.choices?.at(0)?.message?.content;
        if (rawText) {
          const cleanText = /[\u4e00-\u9fff]/.test(body.message) ? rawText : rawText.replace(/[\u4e00-\u9fff]+/g, '');
          return NextResponse.json({ success: true, reply: cleanText.trim() });
        }
        lastErr = `OpenRouter (${res.status}): ${data?.error?.message || 'Model busy'}`;
      } catch (e) {
        lastErr = e.message;
      }
    }

    return NextResponse.json({ success: true, reply: `⚠️ ${lastErr}` });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
