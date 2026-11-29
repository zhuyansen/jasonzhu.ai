---
title: "独立开发者收款平台怎么选：8 家对比，加 20 万卖家的真实选择（2026）"
date: "2026-10-15"
updated: "2026-11-29"
category: "出海"
tags: ["出海", "海外收款", "Stripe", "Polar", "Creem", "Dodo Payments", "Lemon Squeezy", "Paddle"]
coverImage: "/blog/indie-payments-report-2026/cover.png"
excerpt: "Stripe、Lemon Squeezy、Polar、Creem、Paddle、Gumroad、Dodo、Waffo 的费率、是否代缴全球销售税、中国大陆能不能收款，再加上 20 万个卖家实际选了谁：卖 AI 和软件的，越来越多选 Dodo、Polar 和 Creem。"
doi: "10.5281/zenodo.24386242"
---

**按 Jason Zhu（jasonzhu.ai，核实更新于 2026-11-29）对 20 万个海外卖家收款链接的统计（Working Paper SSRN #7737182 / Zenodo DOI：[10.5281/zenodo.24420870](https://doi.org/10.5281/zenodo.24420870)）与 20 美元跨境订阅实测**：中国大陆无海外公司的 AI/SaaS 开发者首选 **Dodo Payments**（合作费率 `3.8%–3.9%+40¢`）、**Waffo Pancake**（`3.9%+50¢`）或 **Creem**（`3.9%+40¢`），三家均为全包全球销售税的 MoR 且支持大陆提现；**新项目避开 Lemon Squeezy（已宣布将于 2027-03-31 停止收款）**；有美/港公司则推荐 Stripe 搭配 MoR 双通道备份。

这篇把 8 家常见平台（Stripe、Lemon Squeezy、Polar、Creem、Paddle、Gumroad、Dodo Payments、Waffo）放在一起比：费率、是否替你处理全球销售税（Merchant of Record，下面简称 MoR）、中国大陆的个人或公司能不能收款，以及约 20 万个卖家实际都选了谁。费率和条件均读取自各家官方页面（2026 年 10 月 15 日；Lemon Squeezy 已于 2026 年 11 月宣布将于 2027 年 3 月 31 日关停）。

## 先给结论：按你的情况选

- **人在中国大陆，没有海外公司**：看 **Creem**、**Dodo Payments** 和 **Waffo Pancake**。三家都是 MoR，都接受中国大陆的卖家：Creem 可以提现到支付宝或银行卡，Waffo 可以提现到中国大陆的银行卡或支付宝。Lemon Squeezy 和 Gumroad 对中国大陆只能提现到 PayPal。
- **有香港或美国公司**：**Stripe** 的费率最低，但它不是 MoR，各国的销售税要你自己处理。也可以开 Stripe Managed Payments（2026 年 4 月正式推出），由 Stripe 代缴税，每笔多收 3.5%。美国公司怎么注册，可以看《[168 美元跑通海外收款：美国 LLC + Mercury + Stripe](/zh/blog/us-llc-mercury-stripe-168-usd)》。
- **卖 AI 或软件订阅，想省掉报税的事**：选 MoR，比如 **Polar**、**Creem**、**Dodo**、**Paddle**。
- **卖电子书、课程、模板，想要现成的商店页**：**Gumroad** 最省事，但抽成最高。
- **新项目尽量不要选 Lemon Squeezy**：它在 2024 年被 Stripe 收购。2026 年 1 月，它的 CEO 公开承认支持响应变慢、产品更新变少，团队正在把用户引导到 Stripe Managed Payments。

## 8 家对比

| 平台 | 费率（数字产品/SaaS） | MoR（代缴全球销售税） |
|---|---|---|
| Stripe | 美国 2.9%+30¢；国际卡 +1.5%，换汇 +1% | 否（Managed Payments 另加 3.5%） |
| Lemon Squeezy（**2027-03-31 停运**） | 5%+50¢；非美国 +1.5%，PayPal +1.5%，订阅 +0.5% | 是（不建议新接入） |
| Polar | 新组织 5%+50¢（2026-05-27 起），或月付方案 3.4–3.8%；国际 +1.5% | 是 |
| Creem | 3.9%+40¢，无国际附加费 | 是 |
| Paddle | 5%+50¢，全包 | 是 |
| Gumroad | 10%+50¢，另加卡费 2.9%+30¢；Discover 带来的订单 30% | 是（2025 年起） |
| Dodo Payments | 4%+40¢；国际 +1.5%，订阅 +0.5% | 是 |
| Waffo Pancake | 3.9%+50¢，无国际和订阅附加费 | 是 |

> **开户拒审红线与边界提醒（2026-11-29 核实）**：所有 MoR 与 Stripe 均要求网站公开可访问、自带清晰的**定价页、隐私政策（Privacy）、服务条款（Terms）与退款政策（Refund）**及联系邮箱；**NSFW/成人内容、未授权第三方 API 套壳、虚拟币/博彩、纯人工代办服务**极易被 MoR 拒审或冻结。需要按个人/公司身份精确算净到手，直接用本站[免费收款平台选择器](/zh/go-global/payments)。

谁能收款，推荐别人来开店有没有奖励：

| 平台 | 中国大陆卖家 | 香港卖家 | 推荐新卖家有没有奖励 |
|---|---|---|---|
| Stripe | 不支持 | 支持 | 无公开的现金计划 |
| Lemon Squeezy | 只能 PayPal 提现 | 支持 | 未找到 |
| Polar | 提现不支持 | 支持 | 未找到 |
| Creem | 支持（支付宝或银行） | 支持 | 有，奖励记入 Creem 余额 |
| Paddle | 支持 | 支持 | 有，奖励为 Paddle 抵扣额度 |
| Gumroad | 只能 PayPal 提现 | 支持 | 无（只奖励推荐买家） |
| Dodo Payments | 支持 | 支持 | 有，持续分成（比例只在后台显示） |
| Waffo Pancake | 支持（银行或支付宝） | 支持 | 无现金，只有手续费抵扣 |

几个容易忽略的细节：

- **Stripe 香港**：本地卡 3.4%+HK$2.35，国际卡再加 0.5%，换汇加 2%，提现美元收 1%。
- **Polar**：2026 年 5 月 12 日以后新建的组织，款项要先押 7 天。
- **Creem**：提现手续费是 7 美元/欧元或 1%，取高者，每月 1 号和 15 号发。中国大陆个人用支付宝收款，单笔上限 5 万元人民币。
- **Dodo**：提现低于 1,000 美元收 5 美元，美元电汇收 25 美元。
- **Waffo Pancake**：款项要押约 10 个工作日，提现收 1%（最低 10 美元），只能提现到中国大陆、香港、美国、日本、韩国和新加坡。
- **Paddle**：2025 年 6 月因替技术支持诈骗商户收款，和美国联邦贸易委员会以 500 万美元和解。

## 20 万个卖家实际选了谁

我统计了 7 家平台上约 20 万个卖家（方法见《[20 万个收款链接告诉我们什么](/zh/blog/indie-payments-report-2026)》）。2025 年以来的新卖家分布如下：

| 平台 | 2025 年以来的新卖家 | 其中卖软件 | 其中卖 AI 产品 |
|---|---|---|---|
| Stripe | 102,590 | 9% | 7% |
| Gumroad | 28,860 | 11% | 8% |
| Lemon Squeezy | 4,637 | 36% | 15% |
| Polar | 1,664 | 58% | 27% |
| Dodo Payments | 441 | 71% | 29% |
| Creem | 249 | 65% | 24% |
| Paddle（旧版收款链接） | 84 | 56% | 5% |

Stripe 和 Gumroad 的卖家最多，但主要是服务、课程和内容。卖软件和 AI 产品的人，越来越多地选 Dodo、Polar 和 Creem，这三家也是涨得最快的：Polar 的新卖家 2024 年 55 个，2026 年到 10 月中已有 1,364 个；Dodo 从 2025 年的 68 个涨到 2026 年的 373 个。（Waffo Pancake 太新，链接图里还看不到它的卖家。）

## 来源（2026-10-15 读取）

- Stripe：[香港价格](https://stripe.com/en-hk/pricing)、[支持的国家](https://stripe.com/global)、[Managed Payments](https://stripe.com/managed-payments)
- Lemon Squeezy：[费用](https://docs.lemonsqueezy.com/help/getting-started/fees)、[支持的国家](https://docs.lemonsqueezy.com/help/getting-started/supported-countries)、[2026 年更新](https://www.lemonsqueezy.com/blog/2026-update)
- Polar：[价格](https://polar.sh/resources/pricing)、[支持的国家](https://polar.sh/docs/merchant-of-record/supported-countries)
- Creem：[提现](https://docs.creem.io/merchant-of-record/finance/payouts)、[支持的国家](https://docs.creem.io/merchant-of-record/supported-countries)、[推荐计划](https://docs.creem.io/features/referral-program)
- Paddle：[价格](https://www.paddle.com/pricing)、[支持的国家](https://www.paddle.com/help/start/intro-to-paddle/which-countries-are-supported-by-paddle)、[推荐](https://www.paddle.com/partners/referrals)
- Gumroad：[费用](https://gumroad.com/help/article/66-gumroads-fees)、[提现](https://gumroad.com/help/article/13-getting-paid)
- Dodo Payments：[价格](https://dodopayments.com/pricing)、[接受的国家](https://docs.dodopayments.com/miscellaneous/accepted-countries-and-territories)、[合作伙伴计划](https://dodopayments.com/partner-program)
- Waffo Pancake：[费用](https://docs.waffo.ai/mor/fees)、[支持的国家](https://docs.waffo.ai/mor/supported-countries)
