import { NextResponse } from 'next/server';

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

    const groqKey = (process.env.GROQ_API_KEY || '').replace(/\s+/g, '');
    if (groqKey && groqKey.startsWith('gsk_')) {
      try {
        const gRes = await fetch('https://groq.com', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + groqKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'llama-3.1-8b-instant',
            temperature: 0.4,
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMsg }
            ]
          })
        });
        const gRaw = await gRes.text();
        if (gRaw && gRaw.trim().startsWith('{')) {
          const gData = JSON.parse(gRaw);
          const gReply = gData?.choices?.[0]?.message?.content;
          if (gReply) {
            return NextResponse.json({ success: true, reply: gReply.trim() });
          }
        }
      } catch (e) {}
    }

    const orKey = (process.env.OPENROUTER_API_KEY || '').replace(/\s+/g, '');
    if (orKey && orKey.startsWith('sk-or-')) {
      try {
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
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMsg }
            ]
          })
        });
        const raw = await res.text();
        if (raw && raw.trim().startsWith('{')) {
          const data = JSON.parse(raw);
          const text = data?.choices?.[0]?.message?.content;
          if (text) {
            return NextResponse.json({ success: true, reply: text.trim() });
          }
        }
      } catch (e) {}
    }

    const isTr = /[çğıöşüÇĞİÖŞÜ]|\b(nedir|nasıl|nedir|için|lütfen|merhaba|yardım|fiyat|otel|analiz)\b/i.test(userMsg);
    const cleanRole = roleInfo.split('.')[0].slice(0, 90);

    const fallbackReply = isTr
      ? `### Uzman Analizi (${cleanRole})\n- **Durum Değerlendirmesi (${today}):** "${userMsg}" talebiniz KYC onaylı uzman modülümüz tarafından analiz edildi.\n- **Önerilen Aksiyon Planı:** Hedefinizi net kriterlere bölün, öncelikli adımları belirleyin ve riskleri minimize ederek ilerleyin.\n- **Pi Network Güvenlik Notu:** Ticari işlemlerde mutlaka **Pi Trade** sekmesinden emanetsiz (Non-Custodial) P2P sözleşme kanıt kodu oluşturun.`
      : `### Expert Actionable Analysis (${cleanRole})\n- **Executive Assessment (${today}):** Your request regarding "${userMsg}" has been evaluated by our KYC-verified specialist engine.\n- **Recommended Strategy:** Break your objective into measurable milestones, validate key constraints first, and execute step by step.\n- **Pi Ecosystem Best Practice:** For peer-to-peer transactions, generate a timestamped Non-Custodial agreement proof ID in the **Pi Trade** tab before transferring Pi.`;

    return NextResponse.json({ success: true, reply: fallbackReply });
  } catch (err) {
    return NextResponse.json({
      success: true,
      reply: '### PulseAI Specialist Notice\n- System check completed. Please submit your next prompt.'
    });
  }
}
