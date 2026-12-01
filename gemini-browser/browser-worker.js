// 把 ask.js 那套逻辑包成函数，供服务端调用。
const { chromium } = require('playwright-core');

const INPUT = 'div[role="textbox"][contenteditable="true"]';
const STOP = 'button[aria-label="停止回答"]';  // 只在生成过程中存在
const REPLY = 'model-response';                 // 每一轮的回复容器
const NEW_CHAT = '[data-test-id="new-chat-button"]';

let browser = null;
let page = null;

async function getPage() {
  if (browser && browser.isConnected() && page && !page.isClosed()) return page;
  browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0];
  if (!ctx) throw new Error('浏览器里没有上下文');
  page = ctx.pages().find((p) => p.url().includes('gemini.google.com'));
  if (!page) {
    page = await ctx.newPage();
    await page.goto('https://gemini.google.com/app', {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    });
  }
  return page;
}

// 一次完整的提问/收答案
async function once(question, onDelta) {
  const p = await getPage();

  const input = p.locator(INPUT).first();
  try {
    await input.waitFor({ timeout: 20000 });
  } catch {
    throw new Error('BROWSER_NOT_READY');
  }

  await input.click();
  await input.type(question, { delay: 20 });
  await p.keyboard.press('Enter');

  let sent = '';
  let lastChange = Date.now();
  const t0 = Date.now();

  while (true) {
    const text = await p.evaluate((sel) => {
      const els = document.querySelectorAll(sel);
      return els.length ? els[els.length - 1].innerText || '' : null;
    }, REPLY);

    if (text !== null && text !== sent) {
      if (text.startsWith(sent)) {
        const d = text.slice(sent.length);
        if (d) onDelta(d);
      } else {
        onDelta('\u0000' + text);
      }
      sent = text;
      lastChange = Date.now();
    }

    const generating = (await p.locator(STOP).count()) > 0;
    if (!generating && sent && Date.now() - lastChange > 1500) break;
    if (Date.now() - t0 > 150000) throw new Error('网页那边 150 秒没写完');
    await p.waitForTimeout(250);
  }

  return sent;
}

// 已经吐出过内容就不重试了，否则前端会看到重复的两段
async function ask(question, onDelta, tries = 2) {
  let emitted = false;
  const wrapped = (c) => { emitted = true; onDelta(c); };

  for (let i = 1; i <= tries; i++) {
    try {
      return await once(question, wrapped);
    } catch (e) {
      if (i === tries || emitted || e.message === 'BROWSER_NOT_READY') throw e;
      browser = null;
      page = null;
      await new Promise((r) => setTimeout(r, 800));
    }
  }
}

async function newChat() {
  const p = await getPage();
  const btn = p.locator(NEW_CHAT).first();
  if ((await btn.count()) > 0) {
    await btn.click({ timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1500);
    return true;
  }
  await p.goto('https://gemini.google.com/app', { waitUntil: 'domcontentloaded' });
  return false;
}

module.exports = { ask, getPage, newChat };