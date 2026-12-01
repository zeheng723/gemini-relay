# 03 · 路线一：API 中继

先走这条，因为它最短：一个 key、两个文件、一百来行。

## 数据流

```
手机浏览器
   │  POST /api/chat   { text, history }
   ▼
Node 服务（server.js）
   │  POST .../models/gemini-3.6-flash:streamGenerateContent?alt=sse
   ▼
Google API
   │  一段一段的 event-stream 回来
   ▼
Node 每收到一段 → 往前端推一个 delta
   ▼
前端把 delta 追加到气泡里，字就一个个冒出来
```

关键在于**全链路是流式的**：Google 是流式返回的，Node 是流式转发的，前端是流式追加的。中间任何一环改成「等全部收完再发」，老人看到的就是十几秒的空白，会以为坏了。

## 三个坑，都是致命的

### 1. SSE 的分隔符是 `\r\n\r\n`，不是 `\n\n`

阶段一最容易翻车的地方。按 `\n\n` 切分，切出来是 0 个事件，`send('delta')` 一次都不发，前端显示「（这次没有回答）」。

代码里的写法：

```js
const events = buf.split(/\r?\n\r?\n/);
```

**现象是"接口返回 200、有 4KB 数据、但一个字都没显示"**，非常容易误判成模型没出话。

### 2. Node 不读系统代理

Windows 上系统代理开着，浏览器能上 Google，但 `node server.js` 里的 `fetch` 直连，必然失败。必须显式：

```powershell
$env:HTTPS_PROXY="http://127.0.0.1:7890"
$env:HTTP_PROXY="http://127.0.0.1:7890"
$env:NODE_USE_ENV_PROXY="1"     # 第三个是让 Node 的 fetch 认这两个变量
```

### 3. 代理规则把 `*.googleapis.com` 放成了直连

这是排查最久的一个。症状很迷惑：

- 走代理访问 `google.com` → 200
- 走代理访问 `baidu.com` → 200
- 走代理访问 `generativelanguage.googleapis.com` → TLS 握手被重置

因为很多规则集里把 `googleapis.com` 整段标了直连（国内有翻译、字体服务用这个域名），而 Gemini 的接口正好在它底下。改法只有两个：切全局模式验证，或者在规则最前面加一条 `DOMAIN-SUFFIX,googleapis.com,你的代理组`。

## 代码里的几个取舍

**重试 8 次。** 代理链路握手会随机失败，实测偶尔要第 7 次才通。只重试握手阶段，且一旦已经吐出内容就不再重试，否则前端会看到重复的两段。

**历史只带 20 句。** 前端维护 `history` 数组，每次请求一起发上来。百来句之后每次都要重发上下文，越聊越慢也越贵。

**队列。** 虽然 API 本身支持并发，但一个人用还是一条一条来最省心，也避免并发打到免费额度上限。

**口令。** 一个 `RELAY_TOKEN`，前端第一次打开时输入并存在 localStorage。不上会话、不上账号体系——这个项目只有一个使用者。

## 实测

| 项目 | 结果 |
| --- | --- |
| 首字延迟 | 1.6 – 3.3 秒（`gemini-3.6-flash`） |
| 模型 | `gemini-3.6-flash` 稳定；`gemini-3.8-flash` 当时常报 503 高负载 |
| 免费层 | 不需要绑卡；每日请求数在太平洋时间午夜重置（冬令时对应北京时间 16:00） |
| 免费层不含 | Nano Banana 图片、Veo 视频、Lyria 音乐、3.1 Pro Preview |

## 自检脚本

拿不准是代理、key 还是代码的问题时，先跑 `node check.js`：

- `通了。可用模型 N 个` → 链路和 key 都没问题
- `连不上` → 代理或节点的问题，跟 key 无关
- `HTTP 401 / 403` → key 的问题

这个脚本省下的时间比它本身的代码量值钱得多。
