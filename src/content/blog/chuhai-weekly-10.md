---
title: "出海选品周报 · 第 10 期：新卖家回到 6,190，Gumroad 成了第二收款口"
date: "2026-12-14"
category: "出海"
tags: ["出海", "出海选品周报", "独立开发", "选品", "海外收款"]
coverImage: "/blog/chuhai-weekly-10/cover.png"
series: "chuhai-weekly"
issue: 10
excerpt: "12 月 7 日至 13 日：6,190 个新卖家，是 11 月 1 日以来最多的一周；卖软件 1,175 个，其中 AI 产品 794 个，三周连涨；Gumroad 稳在平台第二，1,251 个是 Polar 的五倍；5 个值得看的新产品；主站收订阅、Gumroad 收零卖的第二个收款口；Paddle 的 MCP server 进了官方注册表，Creem 上线 Agent Sandbox。"
---

**据 Jason Zhu（jasonzhu.ai）出海选品周报第 10 期（2026 年 12 月 7 日至 13 日）对 8 家收款平台的监测**：本周新收录 **6,190 个独立卖家**（卖软件 1,175 个，其中 AI 产品 794 个；Stripe 4,445、Gumroad 1,251、Polar 247、Lemon Squeezy 119、Dodo 90、Creem 38），是 11 月 1 日以来最多的一周；**Gumroad 稳在平台第二，1,251 个是 Polar 的五倍**，本周有 30 个站加了第二个收款平台，其中 24 个加的是 Gumroad；Paddle 的 MCP server 进了官方 MCP Registry，Creem 上线了不用注册的 Agent Sandbox。

我每周数一遍 8 家收款平台（Stripe、Gumroad、Lemon Squeezy、Polar、Creem、Dodo、Paddle、Waffo）上新挂出收款链接的网站，看看大家在卖什么、什么起量了、哪些需求还没人做。

## 本周数字

- 本周新收录 **6,190 个卖家**，是 11 月 1 日以来最多的一周。已分类 5,784 个，卖软件的 1,175 个，其中 AI 产品 794 个，接近七成。按平台：Stripe 4,445，Gumroad 1,251，Polar 247，Lemon Squeezy 119，Dodo 90，Creem 38。
- 三周连着涨：11 月 29 日那周 4,358，12 月 6 日 5,071，这周 6,190。AI 产品跟着从 489 到 620 再到 794，软件从 840 到 1,040 再到 1,175。上周那期写的时候只到了一批数据，12 月 6 日那周现在补到了 5,071 个，单周数字会这样变。
- 平台排位：Gumroad 这周 1,251 个，稳在第二，是 Polar（247）的五倍。Lemon Squeezy 只有 119 个，四家新平台里最低。
- 月度还是看 11 月：整月 19,780 个（Stripe 14,061、Gumroad 3,811、Polar 800、Lemon Squeezy 723）。上期报的是 18,840，一周里又补进了约 940 个，12 月还有两周没过完，两个完整周的合计不能和整月比。

> 单周数字波动很大：链接图是一批一批收录新链接的，见过每周 1,100 到 6,500 的区间。最近两周的数还会继续涨，比较要看月度。

## 本周值得看的 5 个新产品

1. **Marmo**（marmoui.com，Stripe 收款）：给 AI 写出来的前端收尾。Claude Code、Cursor、Codex 会把颜色写死、间距随手编、按钮一屏一个样子。Marmo 在本地跑 `npx marmoui drift` 就能扫出所有不统一的地方，按严重程度排好，再给一份 agent 能照着改的 DESIGN.md，不用注册。$290 的审计是固定价，3 个工作日交付，含一年 Pro，没有可改的就全额退。
2. **ObserveOne**（observeone.com，Stripe 收款）：贴一个网址，几分钟内在真浏览器上生成一套 Playwright 测试。选择器改了就自己找新元素补上，能定时跑、接 CI，也能顺带盯接口和定时任务，挂了发 Slack、邮件、Teams 或 webhook。免费版每月 10 次 AI 验证，付费从每月 $6 起（按年付），$24 那档是给每天都要跑的独立开发者。
3. **LLM Anatomy**（llmanatomy.com，Gumroad 收款）：把开源模型拆开算。每个模型的参数量、BF16 下的显存、每个 token 的 KV cache，全部从 config.json 推出来写在页面上；还能按「我的显卡是 24G」筛能跑的模型、看 30 种 GPU 和 Mac 上的出词速度、模拟投机解码。网站免费，$5 买一份 7 页的 PDF，12 月 8 日刚加了新模型。
4. **PerchDeck**（perchdeck.app，Dodo 收款）：Windows 的刘海工具，悬停展开 13 个小工具：剪贴板历史、一键静音麦克风、提词器、本地小 AI、文件暂存、片段、计时器、待办、日历、便签、语音备忘。全部在本地跑，无账号、无统计。$10 一次买断、免费更新，首页现在做限时 $5，Windows 10 和 11 的 64 位，7 天可退。
5. **Mint**（mint.gg，Stripe 收款）：在浏览器里生成 3D 模型，出来的东西有干净的拓扑、真实尺寸、部件分开命名，不是一团糊的网格。能导出 GLB、FBX、OBJ、STL、USDZ，直接进 Blender、Unity、Unreal。它也有 MCP 和 REST 接口，Claude、ChatGPT、Cursor 里接上就能让 agent 建模。免费能试，$5 买 5,000 credits，不用不会过期。

## 本周一个打法：主站收订阅，Gumroad 收零卖

本周有 30 个站加了第二个收款平台，24 个加的是 Gumroad，其中 18 个本来就在 Stripe 上。加 Creem 的 2 个，加 Dodo 的 4 个，Lemon Squeezy 和 Paddle 一个都没有。

这个组合很实用：主站留在 Stripe，收订阅、走定制结账；Gumroad 挂一个链接，卖电子书、字体、模板、支持包这类一次性的东西。Gumroad 是 merchant of record，增值税、退款、发票都由它处理，不用再给零散商品接一套税务流程。加一个收款口比换一个收款口省事得多，所以看到的多数是「加」，不是「迁」。

Gumroad 这周 1,251 个新卖家排到第二，也和这个有关：它是很多独立开发者第二个想到的地方，门槛低，不挑品类。不过这个判断只来自 30 个加平台的样本，样本不大，先记着。

## 收款平台动态

- **Paddle**：12 月 11 日，Paddle 的 MCP server 进了官方 MCP Registry 和 GitHub MCP Registry，可以在注册表里搜到，也能从 GitHub 一键安装。https://developer.paddle.com/changelog/2026/paddle-mcp-registries
- **Creem**：12 月 12 日上线 Agent Sandbox。一个不需要注册的 POST 请求（`test-api.creem.io/v1/sandboxes`）会返回一个 7 天的测试店铺和一个 test key，coding agent 可以先把 checkout 和 webhook 跑通，再去 creem.io/claim 认领，不用先开浏览器注册。https://www.creem.io/blog/creem-agent-sandbox

两家都在往「让 agent 自己把支付接上」这个方向走。上周的周报里，Synairo 已经在按次把接口卖给 agent；这一周，收款平台开始把开户和联调也交给 agent。

几家平台的完整对比见：《[独立开发者收款平台怎么选](/zh/blog/choose-payment-platform-2026)》；20 万卖家的全量数据见《[20 万个收款链接告诉我们什么](/zh/blog/indie-payments-report-2026)》。

---

数据来自 DataForSEO 的链接图和首页分类（Jev）。周报只发汇总数字和我自己挑过的产品，不发名单。
