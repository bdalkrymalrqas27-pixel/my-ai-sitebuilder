import 'dotenv/config';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt, currentSite } = req.body || {};
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'الوصف مطلوب' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'أضف GEMINI_API_KEY داخل ملف .env (ومحلياً/سحابياً في Environment Variables).'
    });
  }

  const systemInstruction = `
أنت مهندس مواقع ويب متكامل. أعد JSON فقط بدون markdown.
الصيغة:
{
  "name": "اسم الموقع",
  "accent": "#2563eb",
  "summary": "ملخص واضح لما تم بناؤه أو تعديله",
  "pages": [
    { "id": "home", "title": "الرئيسية", "html": "<section>...</section>" }
  ],
  "interactiveScript": "// كود JS تفاعلي يعمل داخل الموقع (دخول/خروج، سلة، حجز، لوحة...)"
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `الطلب: ${prompt}\nالموقع الحالي: ${JSON.stringify(currentSite || null)}`
                }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.65
          }
        })
      }
    );

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!response.ok || !rawText) {
      return res.status(502).json({ error: data?.error?.message || 'فشل التوليد' });
    }

    const parsed = JSON.parse(rawText);
    if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      return res.status(502).json({ error: 'صيغة الصفحات غير مكتملة' });
    }

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: 'خطأ في الخادم', details: err.message });
  }
}
