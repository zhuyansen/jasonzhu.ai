# GPT-6.3 Astra 合集 · 数据来源

站内页面 `/[lang]/prompts/gpt-6-3-astra`，2026-12-16 建（Jason：「上一个提示词页面，Astra 6.3 视频，跟之前其他的提示词页面一样」）。收 X 上作者说用 GPT-6.3 Astra（OpenAI 12-11 发布，帖子里也写 Astra 6.3、GPT 6.3）做的**视频**：它写代码做出来的 3D 场景、动画、游戏、物理模拟，和它剪出来的视频（Astra 6.3 能直接看懂视频，有人拿它剪实拍和录屏）。代码照抄 `../gemini-prompts/`，和 Gemini 4 库同类。

和 Gemini 4 库不一样的地方：

- **只收视频**（含 GIF）。只有截图的帖子不收：`daily.mjs` 在分类前筛掉，`assemble.mjs`、`generate-astra-prompts.mjs` 再各查一遍。
- 多一个题材 `video`（视频剪辑）：素材是作者给的实拍或录屏，Astra 6.3 剪成片（Remotion、FFmpeg、Screen Studio、Motion 这类工具）。从零画出来的动画归 `motion`。
- 没有子模型，记**推理档位**（`efforts`：max / xhigh / high / medium / low），只认作者写在模型名旁边的（「GPT-6.3 Astra (Max)」「6.3 Astra xhigh@codex」），没写的是空数组。
- 对比对象多一组 `gemini`；`gpt` 指 OpenAI 的旧模型（GPT-6.2 Astra、GPT-6 Astra、GPT-5.x）。

## 数据从哪来：种子 + 每日收录

`assemble.mjs` 是唯一写 `src/content/astra-prompts/gpt-6-3-astra.json` 的地方，每次把两部分合在一起：

1. **种子**（`lib/seeds.mjs`）：Claude 5.5 库和 Gemini 4 库里作者**自己写的正文**提到 GPT-6.3 Astra 的作品，建库时导入。
   - 2026-12-16：两个库里提到的 35 条，收 25 条（Claude 库 19、Gemini 库 6），剔掉 10 条：只是顺带提到 Astra 6.3、作品其实是 Sonnet / Gemini 做的（6 条），主要是 Opus 做、Astra 只做了润色（1），30 分钟测评长视频（1），只有截图（1），识字测试（1）。原因都写在 `data/seed-curation.json` 的 `dropSeed`。
   - 题材（`category`）人工逐条定；原标题只写了「谁对谁」的，看过视频封面换成作品本身（`title`，[中文, English]）。
   - 每次组装都从两个库重新取，所以播放量跟着它们的核验更新，下架的这里也跟着消失。两个库都有的帖子用 Claude 库那条。
   - 两个库以后又收了提到 Astra 6.3 的作品：`node scripts/astra-prompts/seed-from-libs.mjs` 会列出没定题材的 ID，补进 `seed-curation.json`（不补也行：组装时跳过，每日收录通常自己也会收到）。
   - 发布前（12-11 之前）的帖子：12-10 已经有人在 Codex 里用上并写明是 GPT-6.3 Astra 的照收（以作者自述为准）；只是猜测「快发布了」的、型号前后对不上的不收。
2. **每日收录**（`daily.mjs`，流程同 Gemini 库，共用 `../opus-prompts/lib/`）：
   - 搜索 `"GPT-6.3" OR "GPT 6.3" OR "Astra 6.3" OR "6.3 Astra" OR "Astra6.3" OR "GPT6.3" OR "GPT63Astra"`（`lib/media.mjs`），带媒体、点赞 ≥100、浏览 ≥5000，延迟 24 小时。搜索不设条数上限：一次翻不到窗口起点就接着往前搜（2026-12-17 核对过，按整天搜和切成 20 分钟一段搜，结果一条不差）。每次最多判断 300 个（工作流里的 `CAP`，约 70–100 分钟；本机默认 80）。
   - **没判成的不丢**（2026-12-23 修）：超出上限的、分类失败的、抓不到作者回复的，存进 `data/backlog.json`（`{candidate, queuedAt}`）。下次运行和新候选一起按浏览量排、先判；已经追上进度的那一轮只判放了 2 小时以上的，免得一次运行判两轮上限。收了、否了、进了待终审的移出队列，放满 14 天还没判的也移出。
   - **起因**：12-18、12-19 两天的定时任务各只判了 80 个。Vercel 按点派发不带参数，工作流 `cap` 输入的默认值 80 盖掉了 Astra 自己的 300。超出的 357 个照样记进 `seen.json`，窗口又往前走了，之后再也没判。现在 `cap` 输入不设默认值，各库用自己的默认（Claude / Images / Gemini 80，Astra 300）。
   - **落后多天时逐天追**：每次运行最多 3 轮、每轮 1 天，不再「落后超过 3 天就只补最近 3 天」，那样会把更早的日子整段跳过、一条都不搜。
   - **超时**：每日定时里 Astra 这一步给 150 分钟，整个任务 210 分钟。
   - 作者自己写的正文没提 Astra 6.3 的先剔掉（`lib/profile.mjs` 的 `mentionsModel`，先做 NFKC，认得「𝗚𝗣𝗧-𝟲.𝟯 𝗔𝘀𝘁𝗿𝗮」这种花体字；「GPT-6.3」后面跟 Sol / Terra / mini / nano 的不算）；没有视频的剔掉；种子里已经有的跳过；官方 / 平台账号（OpenAI、ChatGPT、sama…）在 `PLATFORM_HANDLES` 里剔掉。2026-12-26 加了 SumusGame：sumus.ai 自家账号发的产品演示，终审对它的 5 条帖子判法不一（3 收 2 否），按「平台账号不收」统一。
   - 分类（`prompts/classify.md`）按题材分，同题对比照收；只收 Astra 6.3 写代码做的和它剪的，Sora / Veo / Seedance 直接出的片、识字测试、只做了一小部分的不收。
   - 抓作者回复 → 定位提示词 → 代码逐字对账 → Jev 审核（`JEV_PROFILE`）→ 拿不准的交 Opus 终审，终审不可用留在 `data/pending.json`，下次先补。
3. 推理档位（`efforts`）和对比对象（`rivals`）由 `lib/profile.mjs` 从作者正文里认。新加档位或对比对象时三处一起改：`lib/profile.mjs`、`../generate-astra-prompts.mjs`、`src/lib/astra-prompts-shared.ts`（`build-repo.mjs` 里也有一份名字，没加不会出错）。

## 自动运行

在 `.github/workflows/opus-prompts-daily.yml` 里接在 Gemini 库后面跑（北京 9:17，Vercel Cron 按点触发），所有库一起提交一次，不多一次部署；这一步失败不挡别的库。组装放在 Claude 库和 Gemini 库组装之后，种子拿到的是当天的两个库。只跑这个库或补跑某段时间：手动运行时 `only=astra`，再填 `window_from` / `window_to`。

建库后的补跑（2026-12-16 起；Jason「不要设置限制 400」）：手动跑 `only=astra`、`cap=2000`，按段补 12-10 → 12-16 12:00，共 11 段（12-10、12-11 各一整天，之后每段 12 小时，12-15 拆成 00–09、09–24 两段）。
- 12-10 到 12-12 12:00 这几段在 PR 分支上跑完。12-11 用 `ignore_seen=1` 重跑过一次，第一次被旧的 80 条上限截断了。
- 12-17 合并上线后，剩下的几段在 main 上接着跑。
- 合并时把 `data/state.json` 的 `windowEnd` 直接设成 12-16T12:00Z，每日收录从那里接上，不会一次吃 40 小时、被 300 的上限截断。
- 补跑一段要 25–75 分钟，同一时间只能跑一个（工作流的 concurrency 组）。派发前先确认工作流空闲：排队中的 run 会被新派发的顶掉。

GitHub 公开合集 `zhuyansen/awesome-astra6-3-videos`（2026-12-16 建，名字 Jason 定）的 `.github/workflows/sync.yml` 每天北京 13:30 拉 `src/content/astra-prompts/gpt-6-3-astra.json` 和 `build-repo.mjs` 重新生成，同 Gemini 库：新结果少于上一次的八成就不覆盖。本机看生成结果：`node scripts/astra-prompts/build-repo.mjs /tmp/astra-repo`。

```bash
# 本机跑需要的 key 同图片库（拿不准的进 pending.json；加 ARBITER_TRANSPORT=claude-cli 用本机 Claude Code 终审，见 ../opus-prompts/README.md 第 7 条）
OPUS_TRANSPORT=curl WINDOW_FROM=2026-12-12T00:00Z WINDOW_TO=2026-12-13T00:00Z node scripts/astra-prompts/daily.mjs --dry
node scripts/astra-prompts/assemble.mjs --write && node scripts/generate-astra-prompts.mjs
```

## 页面规则（同 Gemini 4 库）

- 没有提示词的作品不建详情页，卡片直链 X 原帖。sitemap 收列表页和带提示词的详情页（zh / en）。详情页收录走 `src/lib/prompt-indexing.ts`；`noindex.json` 里还没有这个库（名单 2027-01 中旬才重算，到时把它加进 `ops/analytics/prompt_noindex.py` 的 `LIBRARIES`），没有名单 = 全部可收录。
- 卡片只显示封面，点封面去 X 看原视频（站内不播放，见 CLAUDE.md）。
- 英文页订阅框暂用 Claude 库那份（`PromptsSubscribe library="claude"`，来源 `prompts-en`，奖励是 Claude 库 Top 50）；中文页 `SubscribeForm source="gpt-6-3-astra"`。要给它自己的来源（`prompts-en-astra`）得改 `claude-opus-5-5/` 下的两个组件，那个目录对应冻结页，2027-01-01 解冻后再加。
- 页脚和 `ThirdPartyAnalytics` 的页面分组没加这个库：两处都在冻结页上，01-01 之后再加（现在统计里它算 `prompts_hub`）。

## 下架与更正

- 种子：`data/seed-curation.json` 的 `dropSeed` 加 ID 和原因。
- 每日收录的：`data/curation.json`（`dropCase` / `dropPrompt` / `title` / `category`，同 Gemini 库；2026-12-17 上线前建。当时改了 32 个空泛标题和 10 个题材，下架 2 条转帖。剪电视转播、演出录像的作品没有下架：库里已经有梅西进球分析、Hendrix 吉他教学这类，审核时判法不一，先都留着；要不要只收作者自己素材的，等 Jason 定）。2026-12-26 下架 @SumusGame 的 3 条平台推广（见上面 `PLATFORM_HANDLES`）。
- 破例收录（收录规则拦下、但 Jason 点名要收的）：写进 `data/curation.json` 的 `include`（`{ID: {category, title: [中文, 英文], summary: [中文, 英文], prompt?, reason}}`），跑 `node scripts/astra-prompts/include.mjs`（要 `XDATAAPI_IO_KEY`）。它按 ID 取帖子，写进 candidates / classified / extracted（`via: "manual"`），每日收录就不会再把它们筛掉。`prompt` 只能填帖子正文里的原文，脚本会逐字核对。2026-12-17 收了 4 条，Jason「都收」：
  - OpenAI 官方发布片；
  - Higgsfield 的镜头；
  - nayuengin 的雨夜都市，66 个赞；
  - 分类器误判的 Dimillian 巴黎地铁。
- 改完重跑 `assemble.mjs --write` 和 `generate-astra-prompts.mjs`。

## 还没做

- 每周核验（刷新播放量、下架已删帖）：种子跟着两个库更新，每日收录的还没有（同 Gemini 库）。
