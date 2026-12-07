---
title: "出海选品周报 · 第 9 期：AI agent 成了新客户，有人开始按次收费"
date: "2026-12-07"
category: "出海"
tags: ["出海", "出海选品周报", "独立开发", "选品", "海外收款"]
coverImage: "/blog/chuhai-weekly-09/cover.png"
series: "chuhai-weekly"
issue: 9
excerpt: "11 月 30 日至 12 月 6 日：本周数据只到一批，新收录 232 个卖家，230 个来自 11 月 30 日；11 月整月 18,840 个，Polar 第一次整月超过 Lemon Squeezy；5 个值得看的新产品；AI agent 开始当客户，收费按次算；Lemon Squeezy 迁移工具 12 月 2 日上线。"
---

**据 Jason Zhu（jasonzhu.ai）出海选品周报第 9 期（2026 年 11 月 30 日至 12 月 6 日）对 8 家收款平台的监测**：本周数据只到一批，新收录 **232 个独立卖家**（卖软件 38 个、AI 产品 29 个；Stripe、Polar、Lemon Squeezy、Gumroad、Creem、Dodo 六家本次没有返回），其中 230 个来自 11 月 30 日那一批；11 月整月新卖家 18,840 个，四家新平台里 **Polar（777）第一次整月超过 Lemon Squeezy（707）**；Lemon Squeezy 12 月 2 日上线了迁往 Stripe Managed Payments 的工具。

我每周数一遍 8 家收款平台（Stripe、Gumroad、Lemon Squeezy、Polar、Creem、Dodo、Paddle、Waffo）上新挂出收款链接的网站，看看大家在卖什么、什么起量了、哪些需求还没人做。

## 本周数字

- 本周新收录 **232 个卖家**，其中卖软件的 38 个，AI 产品 29 个。按平台：Stripe 206，Polar 19，Lemon Squeezy 5，Paddle 2。
- 这周的数据只到了一批，不能和前几周比。12 月 7 日拉数据时，Stripe、Polar、Lemon Squeezy、Gumroad、Creem、Dodo 六家都没有返回，只有 Paddle 有结果。232 个里，230 个是 11 月 30 日那一批（之前没进过周报），另外 2 个是 Paddle 的；12 月 1 日到 6 日的新链接还没进来。所以这周既看不出谁在涨，也看不出谁在跌。
- 月度看：11 月整月新卖家 18,840 个，按平台是 Stripe 14,091、Gumroad 2,969、Polar 777、Lemon Squeezy 707、Dodo 191、Creem 97、Paddle 8（不含站群和建站平台默认页）。10 月全月是 23,144 个。11 月这个数还会往上涨，链接图收录新链接要几天到几周，现在比 10 月少，不代表 11 月真的少。
- 四家新平台里，Polar 11 月整月 777 个，第一次整月超过 Lemon Squeezy（707）。
- 本周换平台的网站只有 2 个：appshots.co 从 Lemon Squeezy 加了 Polar，www.zt-iko.com 从 Lemon Squeezy 加了 Stripe。这周 5 个 Lemon Squeezy 新卖家全来自 11 月 30 日那一批，样本太小，看不出搬家速度。

> 单周数字波动很大：链接图是一批一批收录新链接的，见过每周 1,100 到 6,500 的区间。这周只到一批，看趋势要看月度。

## 本周值得看的 5 个新产品

1. **Pintail**（getpintail.com，Lemon Squeezy 收款）：Mac 应用，把 Claude Code 的回话读出来。它不读全文，先压成几句摘要，同时在刘海那块显示实时字幕，人离开电脑也知道哪个会话跑完了。免费试 20 次朗读，之后 $15 一次买断，不用注册账号，要求 macOS 15 或更新。
2. **SideTap**（sidetap.io，Stripe 收款）：让 LLM agent 从 Windows 电脑上看到并操作一台真 iPhone，走 USB，不用 Mac、不越狱、不装 Appium，一个免费 Apple ID 就够。它把 WebDriverAgent 侧载到手机上，agent 读到的是真实控件树，按钮、文字、坐标都是准的，不是拿截图去猜。开源 MIT，Claude Code 里 `claude mcp add sidetap` 就能接。$29 的 Pro 是预购，帮你打包安装和一年一签的证书流程，12 月 26 日发。
3. **Synairo AutoPay**（api.synairo.com，Stripe 收款）：按次卖给 AI agent 的接口。搜索 $0.006，查网页 $0.002，读钱包余额 $0.003，查链上交易 $0.003，查新闻更便宜，单次在 $0.001 到 $0.008 之间。付款两种：x402 协议直接付 USDC（Base 或 Solana），或者先买 $5、$10、$25 的额度包拿 API key。没有月费，也没有最低消费，程序自己付钱。
4. **Spanova**（spanova.app，Polar 收款）：给做组织调整的人用的规划工具。画新架构、算成本、标出受影响的人、检查 consultation 门槛，最后打印董事会材料。全部在浏览器里跑，架构、薪资、人员名单不上传，项目文件加密保存，只有你的口令能打开。示例组织免费试，正式版每月 $79 起，14 天试用。
5. **GSC Power Export**（gscpowexport.com，Polar 收款）：Chrome 扩展，把 Google Search Console 的导出从 1,000 行上限拉到最多 100 万行，走官方 API，只读权限，没有后端，数据不经过它的服务器。免费版就够导出；$29 一次买断的 Pro 加「差一点进第一页」的关键词、内容衰退、关键词互相抢排名，还有一份 Markdown 的 AI 简报。12 月 4 日刚更新。

## 本周一个打法：AI agent 开始当客户，收费按次算

本周挑的 5 个里，有三个围着 AI agent 做：Pintail 把 agent 的输出读出来，SideTap 把一台手机变成 agent 能调的工具，Synairo 直接按次把接口卖给 agent。前两个卖给用 agent 的人，第三个把 agent 本身当客户。

Synairo 的做法值得记：不注册、不绑卡，agent 第一次调用收到 402，按返回的地址付 USDC，再带上付款凭证重试，一次几分钱。这是 x402 协议的路子，Coinbase 提的那套，今年开始有服务商真在用。对做工具的人，意味着定价可以按调用拆得很小，不用逼用户先订阅。

还有一件配套的事：agent 不看落地页，它读 llms.txt、读 OpenAPI、读 MCP 的工具定义。SideTap 在首页直接给 `claude mcp add sidetap` 这一行，Synairo 把每个接口的价格和路径列成表，都是写给程序看的。

样本还小，说不上趋势。但如果你的产品是给开发者用的，可以先把「agent 怎么发现你、怎么付钱」这两步想清楚。

## 收款平台动态

- **Lemon Squeezy**：12 月 2 日，给符合条件的店铺上线了迁往 Stripe Managed Payments 的工具（app.lemonsqueezy.com/migration）。官方节点没变：2027 年 3 月 31 日停止处理付款，建议最晚 1 月中开始迁，整个迁移最多 8 周。不符合条件的店铺还是只能导出数据换别家。原文和节点：https://docs.lemonsqueezy.com/migration

几家平台的完整对比见：《[独立开发者收款平台怎么选](/zh/blog/choose-payment-platform-2026)》；20 万卖家的全量数据见《[20 万个收款链接告诉我们什么](/zh/blog/indie-payments-report-2026)》。

---

数据来自 DataForSEO 的链接图和首页分类（Jev）。周报只发汇总数字和我自己挑过的产品，不发名单。
