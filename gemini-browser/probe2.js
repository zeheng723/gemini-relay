// 真的发一句话进去，边发边抓结构：发送按钮、停止按钮、回复区长什么样。
// 用法： node probe2.js   （一个 Edge 窗口开着且已登录）
const { attach } = require('./attach');

const INPUT = 'div[role="textbox"][contenteditable="true"]';
const QUESTION = '1 加 1 等于几？只回答数字';

(async () => {
  const { ctx } = await attach();
  const page = ctx.pages().find((p) => p.url().includes('gemini.google.com'));
  if (!page) {
    console.log('没找到 Gemini 页面，先把那个 Edge 窗口打开。');
    process.exit(1);
  }

  // 1. 找输入框并打字
  const input = page.locator(INPUT).first();
  await input.waitFor({ timeout: 15000 });
  await input.click();
  await input.type(QUESTION, { delay: 25 });
  console.log('已输入，准备发送');

  // 2. 回车发送
  await page.keyboard.press('Enter');
  const t0 = Date.now();

  // 3. 趁着生成中，把此刻的按钮全抓下来（“停止”按钮只在这时候存在）
  await page.waitForTimeout(1200);
  const buttonsDuring = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .map((b) => ({
        aria: b.getAttribute('aria-label') || '',
        testid: b.getAttribute('data-test-id') || '',
        cls: (typeof b.className === 'string' ? b.className : '').slice(0, 40),
      }))
      .filter((b) => b.aria || b.testid)
  );

  // 4. 等内容不再增长
  let lastLen = -1;
  let stable = 0;
  for (let i = 0; i < 90; i++) {
    const len = await page.evaluate(() => {
      const c = document.querySelector('[data-test-id="chat-history-container"]');
      return c ? c.innerText.length : 0;
    });
    if (len === lastLen) stable++;
    else { stable = 0; lastLen = len; }
    if (stable >= 5 && len > 0) break;
    await page.waitForTimeout(400);
  }

  // 5. 抓对话区结构
  const dump = await page.evaluate(() => {
    const box = (el, textLen) => ({
      标签: el.tagName.toLowerCase(),
      testid: el.getAttribute('data-test-id') || '',
      标签名: el.getAttribute('aria-label') || '',
      class: (typeof el.className === 'string' ? el.className : '').slice(0, 60),
      文字: (el.innerText || '').replace(/\s+/g, ' ').slice(0, textLen),
    });

    const container = document.querySelector('[data-test-id="chat-history-container"]');
    if (!container) return { 错误: '找不到 chat-history-container' };

    const direct = Array.from(container.children).map((el) => box(el, 120));

    // 往深一层看，找出真正的每一轮对话
    const deeper = [];
    container.querySelectorAll('*').forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const id = el.getAttribute('data-test-id') || '';
      if (/^(user-query|model-response|message|chat-turn)/.test(tag) || /query|response|turn|message/i.test(id)) {
        if (deeper.length < 12) deeper.push(box(el, 150));
      }
    });

    return {
      对话区纯文本: (container.innerText || '').replace(/\s+/g, ' ').slice(0, 400),
      直接子元素: direct,
      疑似每一轮: deeper,
    };
  });

  // 6. 生成结束后再看按钮（发送按钮这时候应该在）
  const buttonsAfter = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button'))
      .map((b) => b.getAttribute('aria-label') || '')
      .filter(Boolean)
  );

  console.log('\n===== 结果 =====\n');
  console.log('耗时：' + (Date.now() - t0) + 'ms');
  console.log('\n--- 生成中出现过、带标签的按钮 ---');
  console.log(JSON.stringify(buttonsDuring, null, 1));
  console.log('\n--- 对话区结构 ---');
  console.log(JSON.stringify(dump, null, 1));
  console.log('\n--- 结束后所有按钮的标签 ---');
  console.log(JSON.stringify([...new Set(buttonsAfter)], null, 1));

  process.exit(0);
})();