// 连接到 start-edge.bat 启动的那个浏览器（端口 9222）
const { chromium } = require('playwright-core');

async function attach() {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0] || (await browser.newContext());
  return { browser, ctx };
}

module.exports = { attach };