// 浏览器中继版的服务端。前端页面直接复用 relay/public，一行没改。
// 用法： node server.js
const express = require('express');
const path = require('path');
const worker = require('./browser-worker');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '..', 'relay', 'public')));

const TOKEN = process.env.RELAY_TOKEN || 'test123';
const PORT = Number(process.env.PORT) || 8788;

// 一个浏览器只能同时进行一次对话，后面的必须排队
let busy = false;
const queue = [];

function withLock(fn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      busy = true;
      try { resolve(await fn()); }
      catch (e) { reject(e); }
      finally {
        busy = false;
        const next = queue.shift();
        if (next) next();
      }
    };
    if (busy) queue.push(run); else run();
  });
}

app.post('/api/chat', async (req, res) => {
  if (req.get('x-relay-token') !== TOKEN) return res.status(401).end();

  const text = (req.body.text || '').trim();
  if (!text) return res.status(400).end();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

  send('status', { state: queue.length ? 'queued' : 'thinking' });

  try {
    await withLock(async () => {
      send('status', { state: 'thinking' });
      await worker.ask(text, (chunk) => send('delta', { text: chunk }));
    });
    send('done', {});
  } catch (e) {
    const msg = e.message === 'BROWSER_NOT_READY'
      ? 'BROWSER_NOT_READY'
      : e.message;
    send('error', { message: msg });
  } finally {
    res.end();
  }
});

// 前端点“新对话”时调这里，让网页那边也开一段新对话
app.post('/api/new', async (req, res) => {
  if (req.get('x-relay-token') !== TOKEN) return res.status(401).end();
  try {
    await withLock(async () => { await worker.newChat(); });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message });
  }
});

app.get('/api/health', async (req, res) => {
  try {
    const page = await worker.getPage();
    res.json({ ok: true, busy, queued: queue.length, url: page.url() });
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`浏览器中继已启动：http://localhost:${PORT}`);
  console.log('注意：那个 Edge 窗口必须一直开着，否则一问就报错。');
  console.log('浏览器没开时看不到报错，去页面问一句就知道。');
});