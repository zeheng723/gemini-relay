// 全部可调的东西集中在这里
module.exports = {
  startUrl: 'https://gemini.google.com/app',

  // 登录态存放目录。第一次跑 login.js 之后，cookie 就存在这里。
  profileDir: './data/profile',

  // 用你机器上现成的 Edge，省掉 150MB 的 Chromium 下载
  channel: 'msedge',

  // 浏览器自己也要走代理，否则打不开 Google
  proxy: 'http://127.0.0.1:7890',
  // 打不开 Google 时把它改成 false：浏览器改用 Windows 系统代理，和你平时上网同一条路
  useProxy: true,

  // 选择器：跑完 probe.js 之后，把找到的填到这里
  selectors: {
    input: 'div[role="textbox"][contenteditable="true"]',   // 输入框（已确认）
    send: '',            // 发送按钮
    stop: '',            // 生成中才出现的“停止”按钮
    reply: '',           // 回复正文容器
    loggedIn: '',        // 只有登录后才有、且常驻的元素
  },
};