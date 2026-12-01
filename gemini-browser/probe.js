// 连上已打开的浏览器，把页面里可用的元素列出来，供挑选选择器。
// 用法：先双击 start-edge.bat 登录，再运行 node probe.js
const cfg = require('./config');
const { attach } = require('./attach');

(async () => {
  const { ctx } = await attach();

  const pages = ctx.pages();
  let page = pages.find((p) => p.url().includes('gemini.google.com'));
  if (!page) {
    page = await ctx.newPage();
    await page.goto(cfg.startUrl, { waitUntil: 'domcontentloaded', timeout: 90000 });
  }

  console.log('已连上，当前页面：', page.url());
  await page.waitForTimeout(5000);

  const info = await page.evaluate(() => {
    const desc = (el) => {
      const cls = typeof el.className === 'string' ? el.className : '';
      return {
        标签: el.tagName.toLowerCase(),
        role: el.getAttribute('role') || '',
        标签名: el.getAttribute('aria-label') || '',
        测试id: el.getAttribute('data-test-id') || '',
        class: cls.slice(0, 70),
        文字: (el.innerText || '').replace(/\s+/g, ' ').slice(0, 30),
      };
    };
    const pick = (sel, n = 10) =>
      Array.from(document.querySelectorAll(sel)).slice(0, n).map(desc);

    return {
      地址: location.href,
      标题: document.title,
      看起来是输入框的: pick('[contenteditable="true"], textarea, [role="textbox"]'),
      按钮: pick('button'),
      可能是消息区的: pick('[data-test-id], [class*="message"], [class*="turn"], [class*="conversation"]', 14),
    };
  });

  console.log(JSON.stringify(info, null, 2));
  process.exit(0);
})();