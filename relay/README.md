# 问一问 · 极简版

给家里老人用的问答页面。一个后端转发 Gemini API，一个前端页面。没有浏览器、没有 VPS、没有选择器。

## 启动（三条环境变量 + 一条命令）

```powershell
cd C:\Users\62669\.dsh\bot\workspace\relay
$env:GEMINI_KEY="你的key"
$env:RELAY_TOKEN="换成一个只有你家知道的口令"
$env:HTTPS_PROXY="http://127.0.0.1:7890"
$env:HTTP_PROXY="http://127.0.0.1:7890"
$env:NODE_USE_ENV_PROXY="1"
node server.js
```

然后浏览器开 `http://localhost:8787`。

- **端口 8787**：8080 被本机另一个程序占用，用不了。
- **那三行代理变量不能省**：Node 默认不读系统代理。端口按你代理软件实际的改。
- `npm install` 只需要跑一次，已经装好了。

## 自检

拿不准是代理、key 还是代码的问题时，先跑：

```powershell
node check.js
```

- 打印 `通了。可用模型 N 个`：链路和 key 都没问题。
- 打印 `连不上`：代理或节点的问题，跟 key 无关。
- 打印 `HTTP 401/403/400`：key 的问题。

## 手机怎么连

1. 手机和电脑连**同一个 WiFi**。
2. 电脑跑 `ipconfig`，找 `IPv4 地址`，形如 `192.168.1.7`。
3. 手机浏览器打开 `http://192.168.1.7:8787`。
4. 防火墙提示时点「允许访问」。

## 已知限制

- **麦克风按钮在 http 下不出现**，浏览器要求 HTTPS。让老人用输入法键盘上的语音键更可靠。
- 只在家里 WiFi 能用。出门要用得加公网地址（cloudflared 隧道或小服务器）。
- 免费层对话内容会被 Google 用于改进产品，别输入身份证、银行卡这类信息。
- 模型默认 `gemini-3.6-flash`（实测可用）。3.8-flash 目前常报 503 高负载。改模型：`$env:GEMINI_MODEL="gemini-3.5-flash"`。

## 排障

| 现象 | 原因 | 怎么办 |
| --- | --- | --- |
| 首字要等十几二十秒 | 代理握手失败，靠重试才通 | 换一个能稳定连通的节点，别用自动测速组 |
| `EADDRINUSE` | 端口被占 | 改 `$env:PORT="8788"` |
| 回答空白、没有内容 | 已经修过的流式解析问题 | 拉最新代码 |
| `FAILED_PRECONDITION: User location is not supported` | 出口节点落在中国大陆/香港 | 换节点 |
| `429` | 免费额度用完 | 等太平洋时间午夜（北京时间 16:00）重置 |

## 文件说明

| 文件 | 作用 |
| --- | --- |
| `server.js` | 转发 API，SSE 推流，握手失败自动重试 8 次 |
| `check.js` | 连通性和 key 自检 |
| `public/index.html` | 大字、大按钮的聊天页 |
| `public/manifest.json` | 能加到手机主屏幕 |