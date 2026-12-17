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
   - 搜索 `"GPT-6.3" OR "GPT 6.3" OR "Astra 6.3" OR "6.3 Astra" OR "Astra6.3" OR "GPT6.3" OR "GPT63Astra"`（`lib/media.mjs`），带媒体、点赞 ≥100、浏览 ≥5000，延迟 24 小时，每天最多 80 个。
   - 作者自己写的正文没提 Astra 6.3 的先剔掉（`lib/profile.mjs` 的 `mentionsModel`，先做 NFKC，认得「𝗚𝗣𝗧-𝟲.𝟯 𝗔𝘀𝘁𝗿𝗮」这种花体字；「GPT-6.3」后面跟 Sol / Terra / mini / nano 的不算）；没有视频的剔掉；种子里已经有的跳过；官方 / 平台账号（OpenAI、ChatGPT、sama…）在 `PLATFORM_HANDLES` 里剔掉。
   - 分类（`prompts/classify.md`）按题材分，同题对比照收；只收 Astra 6.3 写代码做的和它剪的，Sora / Veo / Seedance 直接出的片、识字测试、只做了一小部分的不收。
   - 抓作者回复 → 定位提示词 → 代码逐字对账 → Jev 审核（`JEV_PROFILE`）→ 拿不准的交 Opus 终审，终审不可用留在 `data/pending.json`，下次先补。
3. 推理档位（`efforts`）和对比对象（`rivals`）由 `lib/profile.mjs` 从作者正文里认。新加档位或对比对象时三处一起改：`lib/profile.mjs`、`../generate-astra-prompts.mjs`、`src/lib/astra-prompts-shared.ts`（`build-repo.mjs` 里也有一份名字，没加不会出错）。

## 自动运行

在 `.github/workflows/opus-prompts-daily.yml` 里接在 Gemini 库后面跑（北京 9:17，Vercel Cron 按点触发），所有库一起提交一次，不多一次部署；这一步失败不挡别的库。组装放在 Claude 库和 Gemini 库组装之后，种子拿到的是当天的两个库。只跑这个库或补跑某段时间：手动运行时 `only=astra`，再填 `window_from` / `window_to`。

建库时每日收录还没跑过：12-10 到 12-15 之间、两个库没收到的作品，合并后手动跑 `only=astra` 按天补（`window_from=2026-12-10T00:00Z`、`window_to=2026-12-11T00:00Z`，依次往后）。

GitHub 公开合集 `zhuyansen/awesome-astra6-3-videos`（2026-12-16 建，名字 Jason 定）的 `.github/workflows/sync.yml` 每天北京 13:30 拉 `src/content/astra-prompts/gpt-6-3-astra.json` 和 `build-repo.mjs` 重新生成，同 Gemini 库：新结果少于上一次的八成就不覆盖。本机看生成结果：`node scripts/astra-prompts/build-repo.mjs /tmp/astra-repo`。

```bash
# 本机跑需要的 key 同图片库（本机没有 Opus 终审通道，拿不准的进 pending.json）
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
- 每日收录的：`data/curation.json`（`dropCase` / `dropPrompt` / `title` / `category`，同 Gemini 库；文件不存在时按空处理，第一次要下架时建）。
- 改完重跑 `assemble.mjs --write` 和 `generate-astra-prompts.mjs`。

## 还没做

- 每周核验（刷新播放量、下架已删帖）：种子跟着两个库更新，每日收录的还没有（同 Gemini 库）。
