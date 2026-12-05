---
title: "出海产品发邮件：为什么你应该用Resend替代平台自带SMTP"
date: "2026-03-12"
category: "出海"
tags: ["出海", "邮件", "Resend", "SMTP", "Supabase", "基础设施"]
excerpt: "做出海产品，邮件是基础设施。平台自带SMTP送达率差，推荐使用Resend提升邮件送达率。"
coverImage: "/blog/going-global-email-sending-with-resend/cover.png"
---

做出海产品，邮件几乎是基础设施。用户注册验证、付款成功收据、密码重置、后面的 Newsletter，都离不开邮件。

但很多人一开始用平台自带的 SMTP（比如 Supabase 免费版），其实**送达率很差**，尤其是 Gmail，经常直接收不到。

## 推荐方案：Resend

最近换成了 Resend，整体体验非常简单。免费版每月 3000 封邮件，对于早期项目完全够用。

### 关键步骤

1. 注册 Resend 账号
2. 绑定自定义域名
3. 配置 DKIM/SPF 记录（大约10分钟）
4. 集成到你的项目中

配置好 DKIM 和 SPF 之后，邮件送达率会有质的提升，不会再被当作垃圾邮件。

### 社区补充

- 收件方面可以用 Cloudflare 绑定自定义域名
- 也有人用飞书的域名邮箱，支持多个域名接入
- Lark 的邮箱服务器地址很干净，几乎不会被当作垃圾邮件

---

**撰稿人**: [sitin](https://x.com/sitinme) | [原文链接](https://x.com/sitinme/status/2032057264484348047)
