import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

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

    const hfToken = (process.env.HF_TOKEN || '').replace(/\s+/g, '');
    if (!hfToken) {
      return NextResponse.json({
        success: true,
        reply: '⚠️ Vercel ayarlarinda HF_TOKEN bulunamadi.'
      });
    }

    const hfModels = [
      'meta-llama/Llama-3.1-8B-Instruct',
      'Qwen/Qwen2.5-7B-Instruct',
      'HuggingFaceH4/zephyr-7b-beta'
    ];

    let lastStatus = 'Busy';

    for (const model of hfModels) {
      const hfRes = await fetch('https://huggingface.co', {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + hfToken,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          temperature: 0.4,
          max_tokens: 700,
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userMsg }
          ]
        })
      });

      const raw = await hfRes.text();
      if (raw && raw.trim().startsWith('{')) {
        const hfData = JSON.parse(raw);
        const hfReply = hfData?.choices?.at(0)?.message?.content;
        if (hfReply) {
          return NextResponse.json({ success: true, reply: hfReply.trim() });
        }
        lastStatus = `${model}: ${hfData?.error?.message || hfData?.error || hfRes.status}`;
      } else {
        lastStatus = `${model}: HTTP ${hfRes.status}`;
      }
    }

    return NextResponse.json({
      success: true,
      reply: `⚠️ HuggingFace: ${lastStatus}`
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
