---
title: "Indie Seller Weekly #9: AI Agents Are Becoming Customers, and Some Sellers Bill Them per Call"
excerpt: "November 30 to December 6: only one batch of data arrived this week, with 232 new sellers, 230 of them from November 30; November closed at 18,840 new sellers, and Polar passed Lemon Squeezy for a full month for the first time; 5 new products worth a look; AI agents are becoming customers, billed per call; Lemon Squeezy's migration tool went live on December 2."
coverImage: "/blog/chuhai-weekly-09/cover-en.png"
---

**Jason Zhu's (jasonzhu.ai) Indie Seller Weekly #9 (Nov 30 – Dec 6, 2026) tracked 232 new sellers across 8 payment platforms. Only one batch of data arrived this week: Stripe, Polar, Lemon Squeezy, Gumroad, Creem and Dodo returned nothing when we pulled on December 7, and 230 of the 232 sellers came from a single November 30 batch. 38 sell software and 29 of those are AI products. November closed at 18,840 new sellers, and among the four newer platforms Polar (777) passed Lemon Squeezy (707) for a full month for the first time. Lemon Squeezy launched its migration tool for Stripe Managed Payments on December 2.**

Every week I count the websites that newly put up checkout links on 8 payment platforms (Stripe, Gumroad, Lemon Squeezy, Polar, Creem, Dodo, Paddle, Waffo) to see what people are selling, what is picking up, and which needs nobody has served yet.

## This week's numbers

- The crawl found **232 new sellers** this week. 38 sell software, and 29 of those are AI products. By platform: Stripe 206, Polar 19, Lemon Squeezy 5, Paddle 2.
- This week's data is a single batch and cannot be compared with earlier weeks. When we pulled on December 7, Stripe, Polar, Lemon Squeezy, Gumroad, Creem and Dodo all returned nothing; only Paddle answered. 230 of the 232 came from the November 30 batch (they had not appeared in a weekly issue before), and 2 were Paddle sites. New links from December 1 to 6 have not landed yet. So this week shows neither growth nor decline by platform.
- By month: November closed with 18,840 new sellers (Stripe 14,091, Gumroad 2,969, Polar 777, Lemon Squeezy 707, Dodo 191, Creem 97, Paddle 8; site networks and site-builder default pages excluded). October had 23,144. November's number will keep rising because the link graph takes days to weeks to index new links, so being below October now does not mean November was actually smaller.
- Among the four newer platforms, Polar had 777 new sellers in November, passing Lemon Squeezy (707) for a full month for the first time.
- Only 2 sites added a second checkout platform this week: appshots.co added Polar after Lemon Squeezy, and www.zt-iko.com added Stripe after Lemon Squeezy. All 5 of this week's new Lemon Squeezy sellers came from the November 30 batch, so the sample is too small to read a migration pace from it.

> Weekly numbers swing a lot: the link graph picks up new links in batches, and weeks have ranged from 1,100 to 6,500. This week only one batch arrived, so look at months for the trend.

## 5 new products worth a look

1. **Pintail** (getpintail.com, Lemon Squeezy checkout): a Mac app that reads Claude Code's replies out loud. It does not read the whole reply; it condenses it into a short summary and shows live captions in the notch, so you can leave the desk and still know which session finished. 20 free read-outs, then $15 once, no account needed, macOS 15 or later.
2. **SideTap** (sidetap.io, Stripe checkout): lets an LLM agent see and control a real iPhone from a Windows PC over USB. No Mac, no jailbreak, no Appium server; a free Apple ID is enough. It sideloads WebDriverAgent onto the phone, so the agent reads the actual UI element tree (exact buttons, labels and coordinates) rather than guessing from screenshots. Open source under MIT, and `claude mcp add sidetap` connects it to Claude Code. The $29 Pro tier is a pre-order that packages the setup and the yearly signing flow, shipping December 26.
3. **Synairo AutoPay** (api.synairo.com, Stripe checkout): APIs sold to AI agents per call. A search is $0.006, a web fetch $0.002, a wallet balance $0.003, a chain transaction $0.003, news is cheaper, and calls range from $0.001 to $0.008. Payment works two ways: the x402 protocol paying USDC directly on Base or Solana, or an API key bought from a $5, $10 or $25 credit pack. No monthly fee and no minimum, and the program pays by itself.
4. **Spanova** (spanova.app, Polar checkout): a planning tool for people running an org restructure. Model the new organisation, see the cost, mark the people affected, check the consultation threshold, and print the board pack. Everything runs in the browser: the org chart, pay and the list of people affected are never uploaded, and project files are encrypted so only your passphrase opens them. The sample organisation is free to explore; plans start at $79 a month with a 14-day trial.
5. **GSC Power Export** (gscpowexport.com, Polar checkout): a Chrome extension that lifts Google Search Console exports from the 1,000-row limit to up to 1,000,000 rows through the official API, with read-only permission and no backend, so your data never touches its servers. The free version handles the export; the $29 one-time Pro adds striking-distance keywords, content decay, keyword cannibalization and a Markdown AI brief. Updated December 4.

## This week's play: AI agents as customers, billed per call

Three of this week's five picks are built around AI agents: Pintail reads the agent's output aloud, SideTap turns a phone into a tool the agent can drive, and Synairo sells its API to the agent by the call. The first two sell to people who use agents; the third treats the agent itself as the customer.

Synairo's approach is worth noting: no sign-up and no card. The agent's first call gets a 402, pays USDC to the address in the response, and retries with the payment proof, a few tenths of a cent per call. That is the x402 protocol, the one Coinbase proposed, and services have started actually using it this year. For tool makers it means pricing can be split very small per call instead of pushing users into a subscription first.

There is a second piece to it: agents do not read landing pages. They read llms.txt, OpenAPI specs and MCP tool definitions. SideTap puts `claude mcp add sidetap` right on the home page, and Synairo lists the price and path of every endpoint in a table, both written for a program to read.

The sample is still small and this is not a trend yet. But if you sell to developers, it is worth working out how an agent finds you and how it pays you.

## Payment platform news

- **Lemon Squeezy**: on December 2 it launched migration tooling for eligible stores moving to Stripe Managed Payments (app.lemonsqueezy.com/migration). The official dates have not changed: it stops processing payments on March 31, 2027, recommends starting the move by mid-January, and says the whole migration can take up to 8 weeks. Stores that are not eligible still have to export their data and move elsewhere. Source and dates: https://docs.lemonsqueezy.com/migration

For a full comparison of the platforms, see [How to Choose a Payment Platform as an Indie Developer](/en/blog/choose-payment-platform-2026); for the full data on 200,000 sellers, see [What 200,000 Checkout Links Say](/en/blog/indie-payments-report-2026).

---

Data from DataForSEO's link graph and home-page classification (Jev). The weekly only publishes aggregate numbers and the products I picked myself; it does not publish the list of sites.
