// 极简版：把浏览器里的网页换成官方 API，40 行，不需要 VPS、不需要 Chromium。
// 启动：  set GEMINI_KEY=你的key && node server.js
const express = require('express');
const app = express();

app.use(express.json({ limit: '10mb' })); // 要装得下图片的 base64
app.use(express.static('public'));

const KEY = process.env.GEMINI_KEY;
const TOKEN = process.env.RELAY_TOKEN || '1234';
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

if (!KEY) {
  console.error('缺少 GEMINI_KEY 环境变量。用 set GEMINI_KEY=... 再启动。');
  process.exit(1);
}

// 代理链路不稳，握手阶段常被掐断，重试几次基本能过去
async function postWithRetry(url, body, tries = 8) {
  let lastErr;
  for (let i = 1; i <= tries; i++) {
    try {
      return await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(180000),
      });
    } catch (e) {
      lastErr = e;
      console.error(`上游第 ${i} 次失败：${e.cause?.message || e.message}`);
      if (i < tries) await new Promise((r) => setTimeout(r, 300 * i));
    }
  }
  throw lastErr;
}

app.post('/api/chat', async (req, res) => {
  if (req.get('x-relay-token') !== TOKEN) return res.status(401).end();

  const text = (req.body.text || '').trim();
  if (!text) return res.status(400).end();
  if (text.length > 4000) return res.status(400).end();

  // 前端把之前的对话带上来。只保留最近 20 句，防止越聊越贵、越聊越慢。
  const history = Array.isArray(req.body.history) ? req.body.history.slice(-20) : [];
  const contents = history
    .map((m) => ({
      role: m && m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String((m && m.text) || '') }],
    }))
    .filter((m) => m.parts[0].text);
  // 图片走 inline_data：前端已经把图压过尺寸，这里只做体积兜底
const parts = [{ text }];
const img = req.body.image;
if (img && typeof img.data === 'string' && img.data.length < 6_000_000) {
  parts.push({
    inline_data: {
      mime_type: /^image\/(jpeg|png|webp|heic)$/.test(img.mime) ? img.mime : 'image/jpeg',
      data: img.data,
    },
  });
}
contents.push({ role: 'user', parts });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse&key=${KEY}`;
    const upstream = await postWithRetry(
      url,
      JSON.stringify({ contents })
    );

    if (!upstream.ok) {
      const hint = upstream.status === 429 ? '额度用完了（429），等一会儿再问' : `上游返回 ${upstream.status}`;
      throw new Error(hint);
    }

    const reader = upstream.body.getReader();
    const dec = new TextDecoder();
    let buf = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      // Google 用 \r\n 分隔事件，本地测试时也可能是 \n，两种都要认
      const events = buf.split(/\r?\n\r?\n/);
      buf = events.pop() || '';
      for (const ev of events) {
        const line = ev.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        let j;
        try { j = JSON.parse(payload); } catch { continue; }
        const t = (j.candidates?.[0]?.content?.parts || []).map((x) => x.text || '').join('');
        if (t) send('delta', { text: t });
      }
    }
    send('done', {});
  } catch (e) {
    send('error', { message: e.message });
  } finally {
    res.end();
  }
});

const PORT = Number(process.env.PORT) || 8787;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`已启动：本机 http://localhost:${PORT} ，手机同 WiFi 用 http://电脑IP:${PORT}`);
});