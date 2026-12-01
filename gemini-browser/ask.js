// 第一步的最終目标：让脚本往网页里发一句话，并把回复一个字一个字读回来。
// 用法： node ask.js "你的问题"
//       不给参数就用默认问题。
const { attach } = require('./attach');

const INPUT = 'div[role="textbox"][contenteditable="true"]';
const STOP = 'button[aria-label="停止回答"]';   // 只在生成中存在
const REPLY = 'model-response';                  // 每一轮的回复容器

const QUESTION = process.argv.slice(2).join(' ') || '用一句话介绍你自己';

(async () => {
  const { ctx } = await attach();
  const page = ctx.pages().find((p) => p.url().includes('gemini.google.com'));
  if (!page) {
    console.log('没找到 Gemini 页面，先把那个 Edge 窗口打开。');
    process.exit(1);
  }

  console.log('问题：' + QUESTION);
  console.log('---------------- 网页上的回答 ----------------');

  const t0 = Date.now();
  const input = page.locator(INPUT).first();
  await input.waitFor({ timeout: 15000 });
  await input.click();
  await input.type(QUESTION, { delay: 20 });
  await page.keyboard.press('Enter');

  let sent = '';
  let lastChange = Date.now();
  let firstAt = 0;
  let sawReplyBox = false;

  while (true) {
    const text = await page.evaluate((sel) => {
      const els = document.querySelectorAll(sel);
      if (!els.length) return null;
      return els[els.length - 1].innerText || '';
    }, REPLY);

    if (text !== null) sawReplyBox = true;

    if (text !== null && text !== sent) {
      if (!firstAt && text.trim()) firstAt = Date.now() - t0;
      if (text.startsWith(sent)) process.stdout.write(text.slice(sent.length));
      else process.stdout.write('\n[整段替换]' + text);
      sent = text;
      lastChange = Date.now();
    }

    const generating = (await page.locator(STOP).count()) > 0;
    if (!generating && sent && Date.now() - lastChange > 1500) break;
    if (Date.now() - t0 > 120000) {
      console.log('\n[超时，中止]');
      break;
    }
    await page.waitForTimeout(250);
  }

  console.log('\n-------------------------------------------');
  console.log(`首字 ${firstAt || '—'}ms，总计 ${Date.now() - t0}ms，共 ${sent.length} 字`);

  if (!sawReplyBox) {
    console.log('\n没找到 model-response，怀疑回复容器换了名字。下面是当前对话区结构，用来修正选择器：');
    const dump = await page.evaluate(() => {
      const c = document.querySelector('[data-test-id="chat-history-container"]');
      if (!c) return '连 chat-history-container 都没有';
      return Array.from(c.children).map((el) => {
        const inner = Array.from(el.querySelectorAll('*'))
          .slice(0, 8)
          .map((x) => x.tagName.toLowerCase());
        return el.tagName.toLowerCase() + ' > ' + inner.join(',');
      });
    });
    console.log(dump);
  }

  process.exit(0);
})();