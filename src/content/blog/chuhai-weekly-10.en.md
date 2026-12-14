---
title: "Indie Seller Weekly #10: New Sellers Back to 6,190, and Gumroad Moves Into Second Place"
excerpt: "December 7 to 13: 6,190 new sellers, the most since November 1; 1,175 of them sell software, 794 of those AI products, rising for a third straight week; Gumroad holds second place at 1,251, five times Polar; 5 new products worth a look; why sellers keep Stripe for subscriptions and add Gumroad for one-off digital goods; Paddle's MCP server joins the official registries and Creem ships an agent sandbox."
coverImage: "/blog/chuhai-weekly-10/cover-en.png"
---

**Jason Zhu's (jasonzhu.ai) Indie Seller Weekly #10 (December 7 to 13, 2026) tracked 6,190 new sellers across 8 payment platforms. 1,175 of the 5,784 classified sellers sell software, and 794 of those are AI products. By platform: Stripe 4,445, Gumroad 1,251, Polar 247, Lemon Squeezy 119, Dodo 90, Creem 38. It is the biggest week since November 1. Gumroad held second place with 1,251 new sellers, five times Polar's 247, and 24 of the 30 sites that added a second checkout platform this week added Gumroad. Paddle's MCP server joined the official MCP registries, and Creem launched an agent sandbox that needs no sign-up.**

Every week I count the websites that newly put up checkout links on 8 payment platforms (Stripe, Gumroad, Lemon Squeezy, Polar, Creem, Dodo, Paddle, Waffo) to see what people are selling, what is picking up, and which needs nobody has served yet.

## This week's numbers

- The crawl found **6,190 new sellers** this week, the most since November 1. 5,784 are classified, 1,175 sell software, and 794 of those are AI products, close to seven in ten. By platform: Stripe 4,445, Gumroad 1,251, Polar 247, Lemon Squeezy 119, Dodo 90, Creem 38.
- Three weeks of growth: 4,358 in the week ending November 29, 5,071 in the week ending December 6, and 6,190 now. AI products went from 489 to 620 to 794, and software from 840 to 1,040 to 1,175. Last week's issue was written when only one batch of data had arrived; the December 6 week has since filled in to 5,071, which is how weekly numbers move.
- On the platform ranking, Gumroad held second place with 1,251 new sellers, five times Polar's 247. Lemon Squeezy had only 119, the lowest of the four newer platforms.
- For the monthly picture, look at November: 19,780 for the full month (Stripe 14,061, Gumroad 3,811, Polar 800, Lemon Squeezy 723), up about 940 from the 18,840 reported last week as more links were indexed. December still has two weeks to go, and two full weeks cannot be compared with a whole month.

> Weekly numbers swing a lot: the link graph picks up new links in batches, and weeks have ranged from 1,100 to 6,500. The last two weeks will keep rising, so look at months for the trend.

## 5 new products worth a look

1. **Marmo** (marmoui.com, Stripe checkout): cleanup for frontends built by AI. Claude Code, Cursor and Codex hardcode colors, invent spacing and restyle buttons screen by screen. Run `npx marmoui drift` locally and Marmo lists every inconsistency, ranks it by severity, and writes a DESIGN.md your agent can follow. No account needed. The audit is a fixed $290, delivered in 3 business days, includes a year of Pro, and is fully refunded if there is nothing to act on.
2. **ObserveOne** (observeone.com, Stripe checkout): paste a URL and get a Playwright suite running on real browsers in minutes. When a selector changes, the healer agent finds the new element and patches the test. It runs on a schedule or in CI, and can also watch API endpoints and cron jobs, alerting Slack, email, Teams or webhooks when something is down. The free plan includes 10 AI verifications a month; paid plans start at $6 a month billed annually, and the $24 tier is for solo developers who run checks every day.
3. **LLM Anatomy** (llmanatomy.com, Gumroad checkout): open-weight models taken apart. Parameter counts, memory in BF16 and KV cache per token are all derived from each model's config.json and shown on the page. You can filter models by "my GPU has 24 GB", see tokens a second on 30 GPUs and Macs, and simulate speculative decoding. The site is free, and $5 buys a 7-page PDF reference. It added new models on December 8.
4. **PerchDeck** (perchdeck.app, Dodo checkout): a notch app for Windows that opens 13 small tools on hover: clipboard history, a mic mute, a teleprompter, a small local AI, a file shelf, snippets, timers, to-dos, a calendar, notes and voice memos. Everything runs locally, with no account and no analytics. $10 once with free updates, currently a $5 limited-time price, for 64-bit Windows 10 and 11, with a 7-day refund.
5. **Mint** (mint.gg, Stripe checkout): 3D models generated in the browser, with clean topology, real scale and separate named parts instead of a fused mesh. Export GLB, FBX, OBJ, STL or USDZ straight into Blender, Unity or Unreal. It also has an MCP server and a REST API, so Claude, ChatGPT or Cursor can model through an agent. Building is free, and $5 buys 5,000 credits that do not expire.

## This week's play: subscriptions on Stripe, one-off sales on Gumroad

30 sites added a second checkout platform this week. 24 of them added Gumroad, and 18 of those were already on Stripe. 2 added Creem and 4 added Dodo, and none added Lemon Squeezy or Paddle.

The combination makes sense: the main site stays on Stripe for subscriptions and custom checkout, and Gumroad holds a link for one-off things such as ebooks, fonts, templates or support packs. Gumroad is a merchant of record, so VAT, refunds and invoices are handled for those small items without wiring up another tax stack. Adding a checkout is much less work than switching one, which is why almost everything in the sample is an addition, not a migration.

Gumroad's 1,251 new sellers and second-place finish this week fit the same picture: it is the second place many indie developers think of, with low friction and room for almost any digital product. But this read comes from a sample of 30 sites that added a platform, which is small, so treat it as a note rather than a trend.

## Payment platform news

- **Paddle**: on December 11, Paddle's MCP server was listed in the official MCP Registry and the GitHub MCP Registry, so it can be found in the registries and installed from GitHub in a couple of clicks. https://developer.paddle.com/changelog/2026/paddle-mcp-registries
- **Creem**: on December 12 it launched the Agent Sandbox. One unauthenticated POST to `test-api.creem.io/v1/sandboxes` returns a 7-day test store and a test key, so a coding agent can get checkouts and webhooks passing first and claim the store at creem.io/claim later, without opening a browser to sign up. https://www.creem.io/blog/creem-agent-sandbox

Both are moving toward letting an agent set up payments on its own. Last week's issue covered Synairo selling its API to agents per call; this week the payment platforms started handing account setup and integration testing to agents too.

For a full comparison of the platforms, see [How to Choose a Payment Platform as an Indie Developer](/en/blog/choose-payment-platform-2026); for the full data on 200,000 sellers, see [What 200,000 Checkout Links Say](/en/blog/indie-payments-report-2026).

---

Data from DataForSEO's link graph and home-page classification (Jev). The weekly only publishes aggregate numbers and the products I picked myself; it does not publish the list of sites.
