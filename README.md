# 把 Gemini 接到自己网页上：两条路线的手工实现记录

一个纯练手项目。起点是论坛里的一条提问——**怎么让家里不折腾的老人，在手机上用一个干净的对话框问 AI**。下面是从那条帖子到一个能跑的系统，全过程。

两份代码都能跑，共用同一套前端。区别只在「背后怎么拿到答案」。

---

## 先说结论

这件事有三条路，词很像，性质完全不同：

| 路线 | 中继的是什么 | 稳定性 | 成本 | 本项目 |
| --- | --- | --- | --- | --- |
| 反向代理 | 整个网站的 HTTP 流量 | 中 | 维护成本高 | 没走 |
| **API 中继** | 只有 API 调用 | 高 | 按量计费 / 免费额度 | `relay/` |
| **浏览器中继** | 浏览器的操作本身 | 低 | 免费（吃订阅额度） | `gemini-browser/` |

同样一句话，API 中继是「你在窗口收单，直接打总店的订货电话」，浏览器中继是「总店不接电话只许堂食，你派个机器人进店装成真人去吃，再把碗里的东西抄回来」。

两条都实现了，都能跑。**要省心走 API，要省钱走浏览器，代价是维护。**

---

## 目录结构

```
relay/                   路线一：API 中继
  server.js              转发 Gemini API，SSE 推给前端（含 8 次重试）
  check.js               连通性 + key 自检
  public/index.html      聊天页面（两条路线共用这一份）
  public/manifest.json   加到手机主屏幕用
  start.bat              一键启动（自己填 key）

gemini-browser/          路线二：浏览器中继
  start-edge.bat         启动带调试端口的 Edge
  attach.js              连到那个 Edge 上
  probe.js / probe2.js   探测页面结构，用来找选择器
  ask.js                 命令行版：发一句、把回复读回来
  browser-worker.js      把上面那套包成函数
  server.js              HTTP + SSE + 串行队列，前端复用 relay/public

docs/                    过程记录，见文末
```

---

## 跑起来

### 路线一：API 中继

需要一个 Gemini API key（[AI Studio](https://aistudio.google.com/apikey)，免费层不用绑卡）。

```powershell
cd relay
npm install
$env:GEMINI_KEY="你的key"
$env:RELAY_TOKEN="换个长口令"
node server.js
```

浏览器开 `http://localhost:8787`。

> 中国大陆网络下，Node 默认不读系统代理，必须显式设置：
> `$env:HTTPS_PROXY` / `$env:HTTP_PROXY` / `$env:NODE_USE_ENV_PROXY=1`。
> 另外注意 `*.googleapis.com` 在不少代理规则集里被整段放成直连，Gemini 的接口正好躺在这个域名下。

### 路线二：浏览器中继

需要 Edge + 一个已登录的 Google 账号。

```powershell
# 1. 启动一个带调试端口的 Edge（双击或用 cmd /c 调）
gemini-browser\start-edge.bat
#    在这个窗口里登录 Google，登录后别关

# 2. 起服务
cd gemini-browser
npm install
node server.js
```

浏览器开 `http://localhost:8788`（前端页面复用 `relay/public`）。

命令行版可以直接单跑：

```powershell
cd gemini-browser
node ask.js "帮我写三句话介绍杭州"
```

---

## 实测数据

- API 中继首字延迟：**1.6–3.3 秒**（`gemini-3.6-flash`）
- 浏览器中继：从回车到第一段文字约 **2–4 秒**，之后逐字流出
- 浏览器中继单次点击到崩溃的典型原因：网页改版、掉登录、同一账号并发

---

## 几个踩过的坑（详见 docs）

1. AI Studio 建 key 报「ToS 未接受」→ 先去 Cloud Console 接受条款。
2. 代理把 `*.googleapis.com` 放成直连 → Gemini 接口连不上。
3. Google 返回的 SSE 用 `\r\n\r\n` 分隔，按 `\n\n` 切分会导致**答案永远是空的**。
4. Playwright 直接启动的浏览器，Google 登录会报「此浏览器或应用可能不安全」→ 改成本人启动浏览器、脚本用 CDP 附着上去。
5. `8080` 端口被别的程序占用 → 换 `8787`。

---

## 文档

- [01 · 问题从哪来](docs/01-问题从哪来.md)
- [02 · 三个容易混淆的词](docs/02-三个容易混淆的词.md)
- [03 · 路线一：API 中继](docs/03-路线一-API中继.md)
- [04 · 路线二：浏览器中继](docs/04-路线二-浏览器中继.md)
- [05 · 踩坑记录](docs/05-踩坑记录.md)
- [06 · 拓展：让局域网外也能访问](docs/06-拓展-公网访问.md)

---

## 免责与提醒

- 浏览器中继本质是**把网页版当 API 用**，违反服务条款，封号是它的正常后果。
- 一个浏览器 = 一个登录用户。多个使用者会共用同一段对话上下文。
- 公网暴露时口令是唯一的门；浏览器中继不要直接放公网。
- 仓库里所有 key 都是占位符，**别把自己的 key 提交上来**。免费层的对话内容会被 Google 用于改进产品。
