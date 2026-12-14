---
title: "出海选品周报 · 第 10 期：数据断了两周，买断制小工具还在稳稳地卖"
date: "2026-12-14"
category: "出海"
tags: ["出海", "出海选品周报", "独立开发", "选品", "海外收款"]
coverImage: "/blog/chuhai-weekly-10/cover.png"
series: "chuhai-weekly"
issue: 10
excerpt: "12 月 7 日至 13 日：六家收款平台连续第二周没有返回数据，本周新收录 0 个卖家；月度数字一分没动，11 月仍是 18,840 个；补挑 5 个值得看的产品；推理留在用户机器上，价格就能压成一次买断；Polar 上线定价即代码，Creem 给 agent 开了免注册沙箱。"
---

**据 Jason Zhu（jasonzhu.ai）出海选品周报第 10 期（2026 年 12 月 7 日至 13 日）对 8 家收款平台的监测**：Stripe、Polar、Lemon Squeezy、Gumroad、Creem、Dodo 六家连续第二周没有返回数据，本周新收录 **0 个卖家**；月度数字两周没有任何变化，11 月整月仍是 **18,840 个**（Stripe 14,091、Gumroad 2,969、Polar 777、Lemon Squeezy 707、Dodo 191、Creem 97、Paddle 8），10 月仍是 23,144 个；12 月到现在只有 2 个，都是 Paddle 的。

我每周数一遍 8 家收款平台（Stripe、Gumroad、Lemon Squeezy、Polar、Creem、Dodo、Paddle、Waffo）上新挂出收款链接的网站，看看大家在卖什么、什么起量了、哪些需求还没人做。

## 本周数字

- 本周新收录 **0 个卖家**。8 家平台里，Stripe、Polar、Lemon Squeezy、Gumroad、Creem、Dodo 六家连续第二周没有返回数据，Paddle 回了 291 条、里面只有 1 个新链接，Waffo 没有新的。
- 这是数据的问题，不是市场的问题。拉数据这一步报的是「没有响应」，六家一起挂掉，不像同时没人上新。管线已经连着两周这样，我先把数字空着，不拿它当趋势。
- 月度数字一分没动。11 月整月还是 **18,840 个**（Stripe 14,091、Gumroad 2,969、Polar 777、Lemon Squeezy 707、Dodo 191、Creem 97、Paddle 8），和上期写的一字不差；10 月还是 23,144 个。链接图补历史链接的时候，上个月的数一般会慢慢往上走，这两周一点没变，说明确实没有新数据进来。
- 12 月到现在只有 2 个新卖家，都是 Paddle 的。等六家恢复，11 月和 12 月的数都会涨，到时候再算。

> 单周数字波动很大：链接图是一批一批收录新链接的，见过每周 1,100 到 6,500 的区间。这两周的数据本来就缺，看趋势要看月度，而且月度也要等链接读完。

## 本周值得看的 5 个新产品

这周没有新数据，所以从 11 月 30 日那一批里补挑 5 个上期没写到的。上期从那批里挑过 Pintail、SideTap、Synairo、Spanova、GSC Power Export。

1. **Cenno**（cennoapp.com，Stripe 收款）：用摄像头识手，控制 Mac 和 Windows。掌心移动光标，捏手指算点击，左右划换桌面，握拳暂停播放。免费版永久可用，Pro 一次买断 $29，Pro 可以免费试 14 天。摄像头画面只在本机处理，不上传。页面列的使用场景挺具体：做饭时翻菜谱、讲课时翻页、牙医和技师手上有活的时候、以及行动不便的人。

2. **Glyphcall**（glyphcall.com，Stripe 收款）：浏览器里的配音工作室，不用注册。54 个声音、9 种语言，文字转语音、把 PDF 或 EPUB 做成有声书、按剧本生成播客对话、转写和加字幕、清理录音都在一个界面里。免费工具在设备上跑；长篇和导出收费，$1 一次性包或 $3 一个月，字幕导出从 $1 起。

3. **intl-ai**（intl-ai.illo.fyi，Polar 收款）：开发者的多语言工具。在构建时调模型把界面文案翻成别的语言，产出一个二进制，支持 Vite、Webpack、Rollup、esbuild、Rspack、Rolldown、Farm、Next.js，模型可以接 OpenAI、Anthropic、Ollama 或任何 OpenAI 兼容接口。所有翻译在构建时做完，线上不留 SDK、没有运行时依赖，也就不按调用量收钱。Apache-2.0 开源，Homebrew 或 mise 装，官网有个 WebAssembly 的在线演示，丢一个语言文件进去就能看它一条条填。它靠 Polar 上的月度「维护支持」档收钱，功能本身不收费。

4. **BeatBridge Studio**（beatbridge.net，Polar 收款）：给电子音乐人做的音频插件，macOS 13 以上（Apple 芯片）和 Windows 10/11，独立运行或 VST3，macOS 另有 AU。主力是一个 AI 编曲助手，能在 DAW 里搭段落、安排轨道，$39；低音处理 SIDECHAIN $12；A/B 对比监听 $29；峰值削波器和响度表免费。全是一次买断、终身授权，一台机器上装两台。年内还有 20% 折扣码 HOLIDAY20，到 12 月 31 日。

5. **BetriebsPass**（betriebs-pass.de，Stripe 收款）：卖给德国中小企业的 AI 合规包。欧盟 AI 法案第 4 条要求企业从第一次使用 AI 起就得让员工具备相应能力，它把这个义务做成一套在线材料：公司自己的 AI 清单、一份有约束力的使用规定、8 个场景的员工培训、每人一份可导出 PDF 的培训证明，加审计记录。€149 一次性，团队人数不限。页面上拿律师或模板方案对比，说那类做法要 €1,500 到 €3,500。全德语，客户就是德国本地的诊所、手工作坊和小公司。

## 本周一个打法：推理留在用户机器上，价格就能压成一次买断

这期 5 个里，4 个不收月费：Cenno $29 买断，BetriebsPass €149 买断，BeatBridge 全部一次性授权，Glyphcall 也有 $1 的一次性包。上期挑的 Pintail（$15 买断）、Spanova 也是这个路子，连着两周都是这样。

共同点不在「买断」这个形式，在成本落在哪。这几个产品都把模型推理放在了不花卖家钱的地方：

- **Cenno** 的摄像头画面只在本机处理，没有云端识别。
- **Glyphcall** 的免费工具用浏览器的本地能力跑，只有长录音和音频处理才走服务器。
- **intl-ai** 在构建时调模型，而且用的是你自己的 key 和你自己选的模型，它的服务器不参与。
- **BeatBridge** 的插件本身就在本地跑。

不背 token 账单，就不用按月收钱兜底，价格能压到一顿饭的钱，用户也不用再多开一个订阅。对做工具的人，这是一条现在就能走的退路：当模型厂商把能力直接做进订阅里，靠转卖额度的产品最先被挤掉，靠本地处理和一次性买断的还在。

代价也要说清楚。intl-ai 是开源项目，功能免费，只在 Polar 上卖一个月度的「维护支持」档，这就是纯开发者工具的处境：口碑能起来，收入很薄。Glyphcall 的收费点放在音频素材和长录音上，不在朗读本身。买断的钱收一次就没了，后面靠新版和加购，不靠续费。

## 收款平台动态

- **Polar**：12 月 8 日上线「定价即代码」（Pricing as Code & Versioning）。事件、计量、权益、产品和价格都可以写进一个 `polar.config.ts`，用 `@polar-sh/config` 包给出类型，配错了在构建时就报，而不是在客户的账单上才发现。每次发布留一个版本，改动走 PR，可以审计。它也明说是给 agent 用的：让 agent 直接改定价配置，比让它一串串调 MCP、CLI、API 更省事。原文：https://polar.sh/blog/pricing-as-code
- **Creem**：12 月 12 日上线 Agent Sandbox。一个不用认证的 POST 打过去，就得到一个 7 天的测试店和一个 `creem_test_` 开头的 key，够把结账和 webhook 在仓库里跑通，跑通了再去 creem.io/claim 认领正式账号。它自己写的原因是：agent 在接支付时总卡在「让人去开浏览器注册、验证邮箱、复制 key」这一步。原文：https://www.creem.io/blog/creem-agent-sandbox

几家平台的完整对比见：《[独立开发者收款平台怎么选](/zh/blog/choose-payment-platform-2026)》；20 万卖家的全量数据见《[20 万个收款链接告诉我们什么](/zh/blog/indie-payments-report-2026)》。

---

数据来自 DataForSEO 的链接图和首页分类（Jev）。周报只发汇总数字和我自己挑过的产品，不发名单。
