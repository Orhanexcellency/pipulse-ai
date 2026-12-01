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
      (body.systemPrompt || 'Sen PulseAI uzerinde uzman bir yapay zeka asistanisin.') +
      ` (Bugunun tarihi: ${today}. Kullanicinin dilinde, temiz Turkce veya Ingilizce dilbilgisiyle, basliklar ve madde isaretleri kullanarak net cevap ver. Cince karakter veya | tablo cizgisi kullanma.)`;

    const apiUrl = 'https://openrouter.ai';

    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${orKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://vercel.app',
          'X-Title': 'PiPulse AI'
        },
        body: JSON.stringify({
          model: 'openrouter/free',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: body.message }
          ]
        })
      });

      const data = await res.json();
      const text = data?.choices?.at(0)?.message?.content;
      if (text) {
        return NextResponse.json({ success: true, reply: text });
      }
    }

    return NextResponse.json({
      success: true,
      reply: '⚠️ Model su an yogun, lutfen tekrar gonderin.'
    });
  } catch (err) {
    return NextResponse.json({ success: true, reply: '⚠️ Sistem: ' + err.message });
  }
}
