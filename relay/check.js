// 连通性 + key 自检。用法：
//   $env:GEMINI_KEY="你的key"
//   $env:HTTPS_PROXY="http://127.0.0.1:7890"
//   $env:NODE_USE_ENV_PROXY="1"
//   node check.js
const KEY = process.env.GEMINI_KEY;
const BASE = (process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');

(async () => {
  console.log('1. 代理环境变量：', process.env.HTTPS_PROXY || '(未设置)');
  console.log('2. key：', KEY ? `已设置（${KEY.slice(0, 6)}…，共 ${KEY.length} 位）` : '未设置');

  if (!KEY) {
    console.log('\n先设置 GEMINI_KEY 再跑。');
    return;
  }

  try {
    const r = await fetch(`${BASE}/v1beta/models?key=${KEY}`, { signal: AbortSignal.timeout(20000) });
    const j = await r.json();

    if (j.error) {
      console.log('\nHTTP', r.status, '—— key 或权限有问题：', j.error.message);
      return;
    }

    const list = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => m.name.replace('models/', ''));

    console.log(`\n通了。可用模型 ${list.length} 个：`);
    console.log(list.slice(-12).join(', '));
    console.log('\n下一步可以 node server.js 了。');
  } catch (e) {
    console.log('\n连不上：', e.cause?.message || e.message);
    console.log('代理没生效，或者 googleapis.com 仍然走了直连。');
  }
})();