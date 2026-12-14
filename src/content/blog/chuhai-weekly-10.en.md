---
title: "Indie Seller Weekly #10: The Data Went Dark for Two Weeks, but One-Time-Price Tools Keep Selling"
excerpt: "December 7 to 13: six payment platforms returned nothing for a second straight week, so this issue has 0 new sellers; the monthly numbers have not moved at all, and November still reads 18,840; 5 backlog products worth a look; keeping inference on the user's machine is what makes a one-time price work; Polar ships pricing as code and Creem opens a no-signup sandbox for agents."
coverImage: "/blog/chuhai-weekly-10/cover-en.png"
---

**Jason Zhu's (jasonzhu.ai) Indie Seller Weekly #10 (Dec 7–13, 2026) tracked 8 payment platforms and found 0 new sellers. Stripe, Polar, Lemon Squeezy, Gumroad, Creem and Dodo returned no data for a second straight week. The monthly totals have not moved: November still reads 18,840 sellers (Stripe 14,091, Gumroad 2,969, Polar 777, Lemon Squeezy 707, Dodo 191, Creem 97, Paddle 8) and October still reads 23,144. December has 2 so far, both on Paddle.**

Every week on jasonzhu.ai, I count the websites that newly put up checkout links on 8 payment platforms (Stripe, Gumroad, Lemon Squeezy, Polar, Creem, Dodo, Paddle, Waffo) to see what people are selling, what is picking up, and which needs nobody has served yet.

## This week's numbers

- **0 new sellers** this week. Of the 8 platforms, Stripe, Polar, Lemon Squeezy, Gumroad, Creem and Dodo returned no data for a second week running. Paddle answered with 291 rows and exactly one new link. Waffo had nothing new.
- This is a data problem, not a market problem. The pull step reports no response, and six platforms going quiet together does not look like nobody launching at once. The pipeline has been like this for two weeks, so I am leaving the number empty rather than reading a trend into it.
- The monthly numbers have not moved at all. November still reads **18,840** (Stripe 14,091, Gumroad 2,969, Polar 777, Lemon Squeezy 707, Dodo 191, Creem 97, Paddle 8), exactly what last issue printed, and October still reads 23,144. When the link graph backfills older links, last month's count usually creeps up; in two weeks it moved by nothing, which says no new data arrived.
- December has 2 new sellers so far, both on Paddle. Once the six platforms answer again, both November and December will grow, and the numbers can be read then.

> Weekly numbers swing a lot: the link graph picks up new links in batches, and weeks have ranged from 1,100 to 6,500. These two weeks are missing data, so look at months for the trend, and give a month time to finish filling in.

## 5 new products worth a look

There is no new data this week, so these 5 come from the November 30 batch, and none was covered last issue. Last issue picked Pintail, SideTap, Synairo, Spanova and GSC Power Export from the same batch.

1. **Cenno** (cennoapp.com, Stripe): hand tracking through your webcam controls a Mac or a Windows PC. Move your palm for the cursor, pinch to click, swipe to switch desktops, close your fist to pause playback. The free tier stays free; Pro is $29 once, with a 14-day trial. The camera feed is processed on your own computer and never uploaded. The use cases on the page are concrete: recipes while cooking, slides while teaching, dentists and technicians with their hands busy, and people with limited mobility.

2. **Glyphcall** (glyphcall.com, Stripe): a voice studio in the browser with no account. 54 voices across 9 languages, covering text to speech, turning a PDF or EPUB into an audiobook, podcast dialogue from a script, transcription and subtitles, and audio cleanup in one place. The free tools run on your device; long recordings and exports are paid, at a $1 one-time pack or $3 a month, with subtitle exports from $1.

3. **intl-ai** (intl-ai.illo.fyi, Polar): a translation tool for developers. It calls a model at build time to translate your interface strings and ships a single binary, with plugins for Vite, Webpack, Rollup, esbuild, Rspack, Rolldown, Farm and Next.js, and support for OpenAI, Anthropic, Ollama or any OpenAI-compatible endpoint. All translation happens at build time, so production carries no SDK and no runtime dependency, and nothing is billed per call. It is Apache-2.0, installs through Homebrew or mise, and the site has a WebAssembly demo where you drop in a locale file and watch the keys fill in. Money comes from a monthly maintenance support tier on Polar; the software itself is free.

4. **BeatBridge Studio** (beatbridge.net, Polar): audio plugins for electronic music producers, on macOS 13+ (Apple silicon) and Windows 10/11, standalone or VST3, with AU on macOS. The main product is an AI producer that arranges sections and tracks inside your DAW, at $39. A low-end processor called SIDECHAIN is $12, an A/B reference monitor is $29, and the peak clipper and loudness meter are free. Everything is a one-time, lifetime license for two computers, with a 20% year-end code, HOLIDAY20, through December 31.

5. **BetriebsPass** (betriebs-pass.de, Stripe): an AI compliance kit sold to small German businesses. Article 4 of the EU AI Act requires companies to make sure staff have the relevant AI skills from their first use of AI, and this turns that duty into an online package: the company's own AI inventory, a binding written policy for staff, an eight-scenario training, a PDF certificate per employee, and an audit record. It is €149 once, with no limit on team size, and the page compares it against lawyers and template packs at €1,500 to €3,500. It is entirely in German, aimed at local practices, trades and small firms.

## One play this week: keep inference on the user's machine, and the price can be a one-time fee

Four of this week's five charge no monthly fee: Cenno is $29 once, BetriebsPass €149 once, BeatBridge sells lifetime licenses only, and Glyphcall offers a $1 one-time pack. Last issue's Pintail ($15 once) and Spanova work the same way, so this is two weeks running.

The common thread is not the one-time price itself but where the cost lands. All of these keep model inference somewhere that does not bill the seller:

- **Cenno** processes the camera feed on the computer, with no cloud recognition.
- **Glyphcall** runs its free tools on local browser capability, and only sends long recordings and audio processing to a server.
- **intl-ai** calls the model at build time, with your key and a model you choose; its servers are not involved.
- **BeatBridge** runs its plugins locally.

With no token bill to cover, there is no need for a monthly floor, the price can sit at the cost of a meal, and the buyer does not have to add another subscription. For anyone building tools, that is a route open right now: when model vendors fold the capability into their own subscriptions, products that resell credits are the first to be squeezed out, while ones that process locally and sell once are still standing.

The costs are real too. intl-ai is open source with free features and only a monthly maintenance support tier on Polar, which is the position pure developer tools are in: reputation grows, revenue stays thin. Glyphcall charges for audio material and long recordings rather than for the reading itself. And a one-time fee is collected once, so later money has to come from new versions and add-ons, not renewals.

## Platform news

- **Polar**: on December 8 it launched Pricing as Code & Versioning. Events, meters, benefits, products and prices can be written into a `polar.config.ts`, typed through the `@polar-sh/config` package, so a misconfiguration fails the build instead of showing up on a customer's invoice. Every publish is kept as a version, changes go through pull requests, and the history is auditable. Polar is explicit that this is for agents: letting an agent edit the pricing config beats having it make endless MCP, CLI and API calls. Source: https://polar.sh/blog/pricing-as-code
- **Creem**: on December 12 it launched an Agent Sandbox. An unauthenticated POST returns a 7-day test store and a `creem_test_` key, enough to get checkout and webhooks passing in the repo before opening a browser to claim a real account at creem.io/claim. Creem's stated reason: agents keep stalling on the step where a human opens a browser, verifies an email and copies back a key. Source: https://www.creem.io/blog/creem-agent-sandbox

A full comparison of the platforms is in [How to Choose a Payment Platform as an Indie Developer](/en/blog/choose-payment-platform-2026), and the full dataset from 200,000 sellers is in [What 200,000 Checkout Links Tell Us](/en/blog/indie-payments-report-2026).

---

Data comes from DataForSEO's link graph and homepage classification (Jev). This newsletter publishes aggregate numbers and products I have picked myself; it does not publish the seller list.
