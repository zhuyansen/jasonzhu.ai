# 实体图谱迭代记录

方法论、规则和操作步骤在 [`entity-consistency-sop.md`](entity-consistency-sop.md)。这里只记两样：**还没办完的事**，和**每一轮发现了什么、改了什么、效果怎么看**，最新的在上面。做完的操作步骤不留在这里，要看去 git 历史。

**怎么查现状：**
- 事实和学术索引：agent-skills-hub 仓库的 `python3 ops/geo/entity_audit.py --mode molecule --no-save`，一共 8 项。第 7 项（各处事实是否一致）每天跑，第 8 项（学术索引）每周一跑，结果进 ASH 的「数据四件套日报」邮件，有问题时邮件标题会提示。
- 关系边：ASH 的 `python3 ops/geo/entity_edges.py --json`（14 条，读 sitemap 每种模板，约 210 页；GIGALinks 冻结页上的发现单列到 2027-01-01），每天跑，结果在日报「🔗 实体关系」；本站的 `node scripts/check-entities.mjs`，每天跑。
- 效果：GEO 面板（[`PANEL.md`](PANEL.md)），每周一自动跑。实体图谱看三样：不带品牌名的题有没有引用本站；AI 搜的不带品牌名的词，我们在 Google 前 20 有几条；品牌词（`brand_serp`）本站排第几。

**每一轮记四样：** 证据（怎么查到的，能复现）→ 改了什么（提交号）→ 怎么验证 → 效果看哪一项、哪天看。改动同时在 [`experiments.json`](experiments.json) 记一条，面板周报才对得上。

---

## 当前待办

| 事项 | 谁 | 什么时候 | 状态 |
|---|---|---|---|
| Person 的 sameAs 加 Wikidata 本人条目 Q142447949：它在共用的本人节点里，改了会动到冻结页，放进分支 `entity/gigalinks-frozen-fixes`；本站 /research 的专利一节届时也可以链到专利条目 | Claude | 2027-01-02 | ⏳ 先看条目站不站得住 |
| 每周看一眼 Wikidata 7 个条目还在不在、有没有被挂到提删页（本人 Q142447949，专利 Q142448018、Q142448021、Q142448022、Q142448023、Q142448362、Q142448364）；被删就照维护规则 7 处理，并记进下一轮 | Claude | 12-14 起每周，kg-watch 周检里自动查 | ⏳ |
| 12-06 两处修复上线后的线上核对：本站 /zh/prompts/chatgpt-images-2-6 有署名和 `author`、/en 那页（冻结）没变；ASH /about/、/ai-info/ 没有 wikidata.org 链接，关系检查线上 0 个问题、🧊 约 255 条（其中第 14 条 48 条） | Claude | 12-06 部署完成后 | ⏳ ASH 部署运行 `47624620230`；核对结果记在下一轮 |
| ASH 首页壳上的两条 Wikidata 死链（首页是冻结页，/zh/、/submit/、/book/ 等照它的壳生成，共 24 页 48 处）：改动放在 ASH 分支 `entity/gigalinks-frozen-fixes` | Claude | 2027-01-02 | ⏳ 到那天之前关系检查把它们记为 🧊 冻结 |
| 每周知识图谱检查补两项：Google 趋势里名字后面写的是职业还是「Topic」；带编号（kgmid）搜的结果每次抽 3 次。脚本在本机，不在仓库 | Claude | 12-08 | ✅ 12-08 你选了方案 B，已改：接口 20 条、中英日；加 Google 趋势；带编号各搜 3 次；顺手记 AI 概览怎么介绍本人。定时任务改到北京 18:30，周一没跑成周二、三补 |
| 「他是谁」那一行缺第三方登记：标准简介改成创始人打头；英国公司登记接进图谱 | Claude | 12-08 上一半，2027-01-02 上另一半 | 🟡 12-08 你定了（见下）。非冻结页已改（作者卡、ASH /about/）；本人节点的职位、sameAs、/zh/about 和首页在两个站的冻结修复分支，01-02 同一天合并 |
| 「JasonZhu.AI」一名三用：本人的别名、网站名、AI 快讯的作者机构用的是同一个名字；快讯页另有一个没带 `@id` 的 Person（476 页） | Claude | 12-08 上一半，2027-01-02 上另一半 | 🟡 12-08 你定了：从本人别名里拿掉。快讯页的 Person 已补 `@id`；别名每页都有，01-02 随分支一次改齐，`check-entities.mjs` 第 7 条同时上 |
| 各平台显示名统一成「Jason Zhu (Yansen Zhu)」（半角括号） | 你 / Claude | 12-08 | ✅ Hugging Face、Agensi 12-08 改好（公开页核对过）；ORCID 本来就对（11-21 起名 Yansen、姓 Zhu）；GitHub 简介改成创始人打头；X 你改好了（接口读到半角括号） |
| 本站全站 JSON-LD 里的 ASH 节点只写引用（`@id`、name、url，加 founder → #person）：分支 `entity/gigalinks-frozen-fixes`（`5bf76ed`）。这个节点在 `[lang]` layout 里，合并后 `src/lib/frozen-pages.ts` 的 32 个冻结页（含 /en、/en/about）都会变，所以没上 main。要你定：现在合（冻结页跟着变，在 experiments.json 记 events，读数时扣掉），还是 2027-01-02 和 ASH 的冻结分支一起合 | 你定，Claude 合 | 你说现在，或 2027-01-02 | ⏳ 分支本地构建过：21 页 `check-entities.mjs` 通过，各页的 ASH 节点只剩 6 个键（含 `@context`）；合并后对线上再跑一次 |
| ASH 关系检查补两条：同一个 `@id` 各页 sameAs 要一致（第 13 条）；第 11 条按 `public/blog` 加博客 sitemap 查，整页没有 JSON-LD 也报（两个博客目录页不算） | Claude | 12-01 | ✅ ASH `42f24e8c`，线上 200 页 0 个问题、🧊 199，新规则没报出新问题；在线上 HTML 上还原 11-29 两种情况，两条都报出 |
| ASH 每日任务第一次带 12 条关系规则和冻结单列：Entity relations 那步成功；日报「🔗 实体关系」写明按模板的覆盖（约 200 页）、0 个问题、🧊 冻结约 199 条 | Claude | 11-27 20:20 UTC 那次跑完后 | ✅ 2026-11-29 已核对（run `46099785525` 11-28 与 `46211053675` 11-29 连续两次全绿：12 条规则、200 页 / 480 段 JSON-LD / 12 档案、0 抓取失败、0 个问题、🧊 冻结 199 条［第2条24/第8条56/第12条119］，邮件均已发出） |
| 第一次带新检查的定时运行：「分数进了仓库」那步通过、子查询自检通过、邮件里有品牌词名次 | Claude | 2026-11-30（周一）跑完后 | ⏳ |
| Search Console 看 4 个品牌词（jasonzhu.ai、jasonzhu ai、jason zhu gosail、gosail club）的展示、平均名次和落地页：只作诊断，品牌词达标仍按每周 3 次抽样算；产品词、公司词另列一组（v2.6） | Claude | 和 11-30 的读数一起 | ✅ 2026-11-30 已读：10-30 到 11-27 平均名次 jasonzhu.ai 1.3（美国 4.0，只有 6 次展示）、jasonzhu 2.4（美国 5.3）、jasonzhu ai 3.8（美国 7.5），gosail 相关的词没有展示。和起点持平，没达到「美国连着两周进前 3」。OpenSEO 排名追踪（美国，11-29、11-30 两次一致）：jasonzhu.ai、jasonzhu ai、jason zhu gosail 第 1，jasonzhu 桌面第 11、手机第 13→15，gosail club 前 20 没有本站。产品词、公司词那组还没列 |
| v2.6 第二批，衡量口径（12-01 你同意消歧题的额度） | Claude | 12-01 | ✅ Layer B、C 退役（ASH `42f24e8c`）；每周 3 道消歧题、「没署名（逐条核对）」新列、配对口径、品牌词产品组和公司组、爬虫诊断行（本站 `8d38ed93`）。周一 12-07 第一次带上；配对口径 12-14 才有第一次读数 |
| ASH 冻结页的同类修复：分支 `entity/gigalinks-frozen-fixes`（`08fa81f8`；11-30 加 `1c46810f`：去掉 404 的 Smithery 链接、3 处机构节点加 `@id`，先合了一次 main）合并上线。改的是首页 `index.html`（所有 SPA 页都继承它的 `twitter:site` 和首页那份 Person）、场景页和日报的模板、/blog/securing-117k-ai-skills/ | Claude | 2027-01-02（GIGALinks 01-01 读完以后） | ⏳ 01-02 起检查不再把这些算冻结，合不合并都会报 |
| ASH 的 MCP server card 数字改成构建时填 | Claude | 12-01 | ✅ ASH `42f24e8c`，由 `generate-llms-txt.mjs` 照首页填，线上 291,000+ 和首页一致 |
| 你本人的 3 件：X 简介、GitHub 简介、ORCID 旧版本作品 | 你 / Claude | 12-01 | ✅ GitHub 简介换成总 DOI 24386242；X 简介第一行 jasonzhu.ai、MCN 写明、location 清空；ORCID 5 个旧版本作品换成最新版（24435484、24432849、24432852、24432855、24432843），公开接口核对 7 个作品都挂最新版 |
| 要你定的 3 件（12-01 都定了） | 你 | 12-01 | ✅ 关于页写分工：/zh/about 已上（本站 `91ef9b18`），/en/about 是冻结页，01-02 随名单解冻出现；Wikidata P2037 只监测不动；消歧题额度同意（四家各 3 次，每周约 $0.17） |
| OpenAlex：130K 数据集（W7167922915）仍在 A5009989201「竹彦 森」名下（11-30 查；这个作者页另一个作品是 1986 年的日文核聚变论文，不是你）。《Backlink Spam List》那张工单 11-29 客服回信结案，两条记录都在 A5163069727，11-30 用接口核对属实；这个作者页没挂 ORCID | OpenAlex 客服 | 12-05 | ✅ 2026-12-05 客服回信，28329 处理完。接口核对：W7167922915（总 DOI 21292798，和版本 DOI 21292799 是同一个作品）作者「Zhu, Jason」挂在 A5163069727，这个作者页带 ORCID 0009-0000-2894-6285，共 10 个作品；A5009989201 只剩 1986 年那篇 W586408757。以后再挂错按 help.openalex.org/how-to/fixing-authors 自己改 |
| B 站改名、写简介（现在是「香菇的猪」、简介空），改好后告诉 Claude 加回 sameAs | 你 | 不急 | ⬜ 11-24 已从 sameAs 拿掉 |
| 学术外联 | 你 | 等回复 | 🟡 两封邮件（SkillProbe 一作、NVIDIA 一作）和更正信都已发，LinkedIn 邀请已发；不再追加。回复记在 `~/出海/specs/2026-11-22-academic-outreach.md` 末尾 |
| SSRN 两篇换成 1.1 版 | SSRN 客服 | 等邮件 | ⏳ 不再跟进；审核通过后看一眼是不是 1.1 版（`papers/SSRN-revision-notes-2026-11-21.md`） |

**不做了（2026-11-24 定）：** Wikidata 6 个作品条目（有 2–3 家独立媒体报道后再议，条件见 SOP Phase 3；人物条目 12-10 改了，依据换成专利登记，已建，见下）；OpenAlex 认领、合并作者页、补 DOI；为进学术索引去找 Semantic Scholar 收录、arXiv 背书；Hugging Face、Kaggle 补回链；Zenodo 单位写法统一；追安全论文 1.0 版 DOI `24420920` 的登记（已被 1.1 版取代，站上用总 DOI `24420919`；11-24 查总 DOI 和 1.1 版 `24432858` 都能解析）。

**最近办完：** 按外部质疑复核（12-06，见下）：收回「2 天上知识图谱」的说法，两个站拿掉被删的 Wikidata 链接，ASH 关系检查加第 14 条，中文图片库列表页补署名。v2.6 第二批（12-01，见下）：衡量口径、提示词库 1,495 页署名、三句标准简介、ASH 两条新检查。OpenSEO 实体检查报的三处（11-29，见下）：ASH /ai-info/、/about/ 的机构 sameAs 和首页一样是 9 个（`f1f9734`），两篇博客中英 4 页补 BlogPosting（`3468e96`），部署运行 `46276155226` 上线后，关系检查线上 200 页 0 个问题，博客 12 篇都有作者边；事实检查 18 个来源 0 处冲突；本站那份 ASH 节点在分支上，等你定。v2.6 第一批，补检查、修错（11-27，见下）：ASH 非冻结页修好（`e200ca6e`），关系检查扩到每种页面模板、12 条规则、冻结页单列（`63cef48a`），11-27 06:31 UTC 上线后线上 200 页 0 个问题；事实检查 18 个来源 0 处冲突；公司官网改成 44 条规则、加别名 BRICKAI（Cloudflare `49ac6ae7`）；本站 `check-entities.mjs` 改成和 PERSON_PROFILES 逐条比、读不到 Person 就失败，SOP 2A、2B、2D 写明不做；冻结页的修复在 ASH 分支上，2027-01-02 合并。ASH 审计第 8 项认不出「混了别人作品的作者页」也一起修了（`63cef48a`）。ASH 每日任务第一次带「实体关系」检查，9 条都过（11-26，定时运行 `45745517933`，提交 `996dcf4`）：Entity relations 那步成功；线上 12 个页面（8 篇博客）、25 段 JSON-LD、12 个本人档案，0 处问题，没有页面抓取失败；日报里有「🔗 实体关系」一节，写的是「✅ 9 条都过」；13 个离线测试也通过，修复前混在一起的图照样报出 1–8 条。11-27 更正：这次「都过」只覆盖这 12 页，全站另有 36 页违反第 8 条，产品的 founder 断了也报不出来，见 v2.6。130K 数据集两个站的 `@id` 对上（11-25，ASH `4e90ec7`，09:11 UTC 上线）：首页和 /ai-info/ 的数据集 sameAs 里有总 DOI，identifier 仍是版本 DOI，所有 JSON-LD 都能解析，线上 9 条关系规则 VERIFIED；ASH 每天查人和公司分开（11-25，ASH `a57a0f5`）：9 条规则写成 `ops/geo/entity_edges.py`，并进审计第 1 项，每日 analytics 任务跑，日报加「实体关系」一节；改之前的文件查出 18 处，现在线上 0 处。公司官网看得见的 X 改标成创始人的（11-25，Cloudflare 版本 `786a9182`）；ASH 站人和公司拆开上线（11-25，`77e2eb2`）：线上 12 个页面的 JSON-LD 按 9 条查 0 个问题，上线前同一脚本查出 25 个；ASH 审计第 1–7 项 VERIFIED；jasonzhu.ai 实体检查通过；公司官网 gosailglobal.com 改好（11-25，Cloudflare 版本 `06c7b1de`）：Organization 补 `@id`、founder → #person、subOrganization → ASH，sameAs 只留公司 LinkedIn，9 处 X 链接去掉 rel="me"；线上 7 个页面和改后的文件逐字节一致；本人的别名去掉公司名 GoSailGlobal，实体检查加第 5 条（11-24，`9b68f62`，线上 21 页通过）；SOP 文档更正（11-24，`81d2e18`）：文首状态改成维护规则，Wikidata 个人条目写「不做」，个人档案 13 个改 12 个，第 5 节清单和外联文案里的 DOI 换成总 DOI；X 的 website 从 gosaillab.com 改成 jasonzhu.ai（11-24，你本人改的；`api.fxtwitter.com` 和 twitterapi.io 都读到）；npm 两个旧 token（`agentskillshub-4`、`agentskillshub -3`）删了，jasonzhu0526 账号下只剩 3 个早已过期的；2027-01 起跳过 2FA 的 token 不能直接发布，下次发版要换方式（11-24）；Google Scholar 个人页设成公开，不登录能打开了（11-24）；YouTube 频道加了 jasonzhu.ai 链接（11-24）；ORCID 加任职（11-22）；npm 两个包发布 cli 0.5.1、mcp 0.3.1（11-22）；Zenodo 纠错新版本 24432849、24432852、24432855、24432843、24432858、24435484，重复记录 24435488/89/90 指向正版，GitHub、HF、Kaggle 镜像和 dev.to 文章同步改正，给 Polar 的更正信已发（11-22）；每日实体检查 `check-entities.yml` 上线（11-22）。

---

## 2026-12-10 · 专利接进来：Wikidata 本人条目、四个专利条目，研究页加专利一节

### 证据

- **12-06 对比过的做法。** Zhiwei Bao 的面板，名字下面写的是「Inventor」。他的 Wikidata 条目 Q141170017 用「代表作品」（P800）挂了 13 个专利条目，每条的出处是 Google Patents；职业「发明人」带 4 条出处。
- **本人有同类登记。** Google Patents 上，发明人「祝彦森」名下有 6 件已授权的中国发明专利：CN110826335B（命名实体识别，2023-06-02 授权）、CN112611563B（确定目标故障信息，2023-07-14）、CN112817333B（巡检规划，2023-12-29）、CN113364702B（广告流量异常检测，2024-04-12）、CN112084648B（预测设备剩余使用寿命，2024-05-24）、CN113239276B（基于会话信息确定推荐物料，2024-07-05）。专利权人是当时任职的明略两家公司。
  - 12-08 那次只数出 4 件：搜索结果里后两件只显示申请公开号（A），没显示授权号（B）。12-10 逐件打开看法律状态才查全，所以**按发明人搜出来的列表不能直接当授权清单，要逐件看状态**。
  - 名下其余记录：实用新型 CN209216383U 已因欠费失效；13 件申请是撤回或终止，没有授权。
- **独立媒体报道仍是 0 家**（12-08 查）。11-24 定的「先有 2–3 家报道再建个人条目」这个条件没到。
- **搜「Yansen Zhu」**（12-10，Jason 登录状态下的截图）：AI 概览讲的已经是本人；引用里有一条领英的「8 个 Yansen Zhu」名录页，不是本人的个人页。本人领英的公开名字是 Jason Zhu。

### 定了什么（Jason，12-10）

- 专利挂到 ORCID、Google Scholar、领英和本站，再建 Wikidata 条目；只用已授权的发明专利；描述里写上 GEO。这改了 11-24 那条规矩：依据从「媒体报道」换成「政府登记的专利」，条目仍可能因知名度被删。
- Wikidata 本人条目的主名用「Yansen Zhu」，和英国公司登记、专利、ORCID 一致；「Jason Zhu」放别名。
- 领英不改名，由 Wikidata 条目写明领英编号。
- 通过知识面板的「一般性反馈」，请 Google 在名字下面加一行。

### 改了什么

- **Wikidata**（账号 ZhuYansen）：本人条目 [Q142447949](https://www.wikidata.org/wiki/Q142447949)；专利条目 Q142448018、Q142448021、Q142448022、Q142448023，当天补查后又加 Q142448362（CN112084648B）、Q142448364（CN113364702B）。
  - 本人条目：职业（发明人、创业者）、领域（生成式引擎优化等）、雇主、ORCID、Scholar、SSRN 作者号、英国任职编号、X、GitHub、领英、官网、知识图谱编号 `/g/11_1x5y0my`；用 P800 挂上 6 个专利条目。
  - 专利条目：专利号、授权日、申请日、中文标题、发明人指向本人条目，出处是 Google Patents。
- **ORCID、Google Scholar、领英：** 各加这 6 件专利。
- **本站：** `/research` 加一节「已授权发明专利」（`e8f9c681` 先上 4 件，补查后的提交加到 6 件）。只链 Google Patents，不链 Wikidata：条目如果被删，链接会失效。
- **面板反馈：** 12-10 提交，请 Google 加「Founder of Agent Skills Hub」，附本站 /en/about、ASH /about/、简历站三个链接。Google 说审核完会发邮件。
- **没做的：** Person 的 sameAs 还没加 Wikidata 条目（见当前待办）。

### 怎么验证

- Wikidata 7 个条目用接口读回，陈述和出处齐全。
- ORCID 公开接口读到 6 个 patent 类型的作品；Scholar 资料页 15 个作品里有这 6 件；领英专利页列出 6 件和授权日。
- 本站：从 main 开干净副本，打上这处改动后构建通过；`/en/research`、`/zh/research` 都渲染出专利卡片和 Google Patents 链接，截图核对过版式；`e8f9c681` 上线后线上两页核对过。研究页不在冻结名单里，没有新增模块。

### 效果看哪

- kg-watch 周检（12-14 起每周）：面板名字下面有没有长出那一行；知识图谱接口里那几个编号有没有描述；Google 趋势里是不是还只是 Topic；搜「Yansen Zhu」出不出面板。
- Wikidata 条目还在不在：每周看一次。

## 2026-12-08 · 三件事定了：快讯页补编号、创始人打头、英国公司接进来

### 证据

- **光搜名字时 Google 怎么介绍本人。** 美国、英文、不登录搜「Jason Zhu」（12-08）：3 次都没有面板，jasonzhu.ai 排第 11、第 11、前 20 没有（12-02 是第 5、4、5）。同一页最上面的 AI 概览说有好几位同名的人，列了 6 位，第一位是本人，标签是「AI Writer & Enterprise Trainer」，引的是 11-29 以前首页上的旧句子。搜「Jason Zhu GEO」的面板标题已经是「Jason Zhu」。只抽了一次，不当结论。
- **「他是谁」缺登记。** Person 的职位和 12-01 的标准简介都是「前大厂算法工程师」打头，这个身份查不到外部登记。查得到的是创始人：英国公司登记（Companies House）上，本人是 BRICKAI LIMITED（公司编号 16423601，2025-05-01 成立）的董事；GoSailGlobal LLC 在怀俄明州注册。
- **快讯页的 Jason 是孤立节点。** 中英各 238 个快讯页，publisher 是只有名字和网址的 Person「Jason Zhu」，没带 `@id`。

### 定了什么（Jason，12-08）

- 本人别名去掉「JasonZhu.AI」，它只当网站名；快讯页的 Person 补 `@id`。
- 标准简介改成创始人打头：「Jason Zhu (Yansen Zhu) is the founder of Agent Skills Hub and GoSailGlobal LLC and a former big-tech algorithm engineer in search, ads, recommendation and knowledge graphs.」中文同理。
- 英国公司登记接进图谱：Person 的 sameAs 加任职页，关于页写上这段任职。
- 各平台显示名统一成「Jason Zhu (Yansen Zhu)」。
- 公司那句去掉「又名 BRICKAI」：BRICKAI 只指英国的 BRICKAI LIMITED，和美国的 GoSailGlobal LLC 是两家公司。
- 关于页「现在」一栏也改成创始人在前。

### 改了什么

- **现在上的（不碰冻结页）：**
  - 本站：快讯页 JSON-LD 里的 Jason 带上 `#person`；`ops/geo/entity-bios.json` 的本人简介换顺序，非冻结博客页的作者卡跟着变；`experiments.json` 记一条。
  - ASH：`standard-descriptions.mjs` 和 `brand-facts.json` 里本人那句换顺序，只影响 /about/；ASH 的 `experiments.json` 记一条。
  - ASH 去掉公司的别名 BRICKAI：/about/、/ai-info/、/contact/、llms.txt、`.well-known/agent-card.json`、边缘代理的 well-known（另外部署 Worker）、公司那句标准简介、`operator_names`。
  - 公司官网 gosailglobal.com：描述、分享描述、Organization 的别名和描述、页面上的「Also known as」都去掉 BRICKAI。
  - 本站 `entity-bios.json` 公司那句同步（本站页面不用这句）。
  - 账号：Hugging Face、Agensi 的显示名改成「Jason Zhu (Yansen Zhu)」，GitHub 简介改成创始人打头。
- **2027-01-02 两个站同一天合并的（分支 `entity/gigalinks-frozen-fixes`）：**
  - 两个站的分支先合了一次 main。ASH 那边两处冲突：`ash-org-ld.mjs` 只是注释，保留 `RETIRED_SAME_AS`，列表用分支的；`scenario-method.mjs` 保留分支的本人节点（`FOUNDER`）和 main 的复核日期（`reviewedOn`）。
  - 本站：别名去掉「JasonZhu.AI」；Person 的职位写「创始人」，描述创始人打头；sameAs 加英国公司登记任职页，一共 14 条；页尾、/en/about、/zh/about 的简介换顺序；关于页分工段加 BRICKAI LIMITED 这句。
  - 本站 `check-entities.mjs` 加第 7 条：本人别名不能和同一页上的机构或网站同名。顺手补上 yansenzhu.cv 的档案规则：12-01 加进名单时漏了，分支上的静态检查一直报这一条。
  - ASH：首页和 /about/ 的本人节点去掉「JasonZhu.AI」，sameAs 补成和本站一样的 14 条，职位统一成「Founder of Agent Skills Hub and GoSailGlobal LLC」；首页那句简介换顺序；`entity_edges.py` 的备用名单同步。首页和首页的 Markdown 版（`home-markdown.mjs`）去掉 BRICKAI。
  - 本站关于页「现在」一栏：创始人在前（「Founder of Agent Skills Hub & GoSailGlobal LLC · AI Blogger & Enterprise Trainer」）。
  - 两个站要同一天合：ASH 第 2 条拿本站线上的 Person 比档案和别名，先合一边，另一边当天会报不一致。

### 提交和上线（12-08，Jason：「推，放行」）

- ASH main `3d751c6e`：本人那句、公司去掉 BRICKAI。GitHub Pages 部署运行 `48031644942`。
- ASH 边缘代理（`ops/edge-proxy`）Worker 版本 `ad22d156`，agent-card 那份同步。**部署会重建路由，`request_limit_fail_open` 变回 false**（README 原来写「没测过」，这次测出来了）；部署后马上用 API 设回 true 并读回核对，中间约一分钟。
- 公司官网 gosailglobal.com：Cloudflare 版本 `cf8545fc`（回滚到 `bca4c2b7`）。
- 两个冻结修复分支（2027-01-02 同一天合并）：ASH `baa92189`（合并 main `83cf8b39`）；本站 `b8c8e552`（合并 main `f7591b37`，本机冻结页守卫按 Jason 的话用 `ALLOW_FROZEN_EDIT=1` 放行）。
- 本站 main：这次提交（快讯页补编号、作者卡创始人打头、本记录）。

### 怎么验证

- **本站 main：** 改前改后各构建一次，32 个冻结页的 html、rsc 除构建编号外逐字节一致。作者卡换成新句子的：英文 88 页、中文 101 页；快讯 476 页的 publisher 都带 `#person`。/zh/about 开头那句在字典里，字典会进每个中文页的 RSC 数据（冻结的中文页也算），所以这次没改，放到 01-02。
- **ASH main：** 生成器改前改后各跑一次，36 个输出文件只有 /about/、/ai-info/ 不同（本人那句、公司别名）；前端脚本测试 437 条、ops/geo 测试全过；改的文件都不在冻结守卫名单里。
- **公司官网：** 改前把本地 11 个文件和线上逐个比过，一致；改后首页的 JSON-LD 能解析，页面上不再出现 BRICKAI。
- **账号：** Hugging Face 公开接口读到 fullname「Jason Zhu (Yansen Zhu)」；Agensi 公开店铺页标题「Jason Zhu (Yansen Zhu) - AI Agent Skills Creator」；GitHub 接口读回新简介；ORCID 公开接口：名 Yansen、姓 Zhu、发表名 Jason Zhu。
- **本站分支：** 构建通过；本地起服务，用新的 `check-entities.mjs` 查 /en、/zh、两个关于页、快讯页、博客页，0 个问题，Person sameAs 14 条。拿同一个脚本查 main 的构建，第 7 条在 4 页上都报出「JasonZhu.AI」。
- **ASH 分支：** 前端脚本测试 439 条、ops/geo 测试全过。用 `entity_edges.check_pages` 拿本站分支的 14 条档案和 3 个别名查首页和 /about/，0 个问题；拿本站现在线上的名单查，第 2 条报 4 处，所以要同一天合。

### 效果看哪

- 每周知识图谱检查（本机，每周一）：AI 概览给本人的标签、光搜名字出不出面板、面板名字下面那行。
- 消歧题（每周一面板）：角色对不对。

---

## 2026-12-06 · 按外部质疑复核：知识图谱、失效链接、署名

### 证据

- **「2 天上知识图谱」说错了。** 12-05 有外部质疑，照对方的查法重查（Google 知识图谱公开接口按名字和编号查，Google 趋势搜索框，带不带编号各搜一次）：
  - 公开接口里「Jason Zhu」有 18 个只有名字的同名节点，「Yansen Zhu」1 个；中文名、网站、产品、公司都查不到。12-02 只看了前几条，记成 3 个。
  - 右边的知识面板是自己建的搜索资料页（Search Profile）带出来的。Google 发布资料页时的原话是，建资料页 "can trigger or enhance a Knowledge Panel"。它很薄：名字下面没有「他是谁」，背后的编号在公开接口里查不到，在 Google 趋势里只写「Topic」。
  - 所以面板靠的是 X 上的关注数，不是这两周的实体工作，也不是第三方的认可。
- **接口里的分数不是权威度。** Google 文档对 resultScore 的定义是 "An indicator of how well the entity matched the request constraints"。只有名字的节点，不管是谁名下的，搜全名都是 24 分；我们的节点全是 24。有「他是谁」那一行的节点，背后有第三方登记（专利、学术、百科）。
- **「带编号搜」这个查法不稳。** 同样的参数（美国、英文、不登录），带「Yansen Zhu」那个编号搜：12-05 一次，前 9 条里 6 条是本人的页面；12-06 三次，都是 0 条，面板在左在右也在变。直接搜「Jason Zhu」：12-02、12-03 是 3 次出 1 次面板，12-06 是 3 次 0 次。
- **Wikidata 删了两个条目。** 产品条目 Q141986406 和 130K 数据集条目 Q141735092 在 12-05 00:32 UTC 被删，理由是不符合收录标准（"Does not meet the notability policy"）。ASH 的 /about/、/ai-info/ 和首页壳还链着它们，每日关系检查 13 条规则没有一条报。本站 12-05 已拿掉（`758ca502`），当时没记进 `experiments.json`。
- **读得最多的页里还有没署名的。** 爬虫日志里 AI 回答时现读最多的 19 页，开头没署名的有 7 页：6 页是冻结页，1 页是没冻结的 /zh/prompts/chatgpt-images-2-6。
- **12-19 分享稿做了一遍全稿事实核对**（41 页，改了 26 页）。几处和本文有关：「AI 现场读了本站 6,582 次」是全部请求，读页面是约 5,800 次；「没署名 9 → 2」是 12-01 同一期的两个口径；快讯页约 460 页的发布者没带 `@id`，12-01 的抽样审计没抽到。

### 改了什么

- **本站（`758ca502`，12-05）：** 两条 Wikidata 链接从 `src/lib/profiles.ts` 拿掉，全站 JSON-LD 里 Agent Skills Hub 节点的 sameAs 只剩 Crunchbase；/research、llms.txt 同步。这个节点 32 个冻结页都带，这次补记进 `experiments.json`。
- **本站（本次）：** /zh/prompts/chatgpt-images-2-6 开头加署名，CollectionPage 加 `author` → `#person`。/en 那页是冻结页，不动，名单解冻后随同一段代码出现。
- **ASH（`23bed325`）：** /about/、/ai-info/ 拿掉两条死链。关系检查加第 14 条：sameAs 里不能有已经失效的链接（名单 `RETIRED_SAME_AS`），冻结页和壳页上的记为冻结；第 13 条比较各页 sameAs 时不算已失效的链接。实体审计第 2 项改成「已下线」，条目又能查到时才提示复核。
- **SOP：** Wikidata 相关的 11 处改成现状；维护规则加第 7 条（sameAs 里每条链接都要打得开，失效的记进名单）。
- **对外说法：** 统一成「有知识面板，是自己建的搜索资料页带出来的，很薄」，不再说「2 天上知识图谱」。带编号查出来的结果不当证据用，这类读数至少抽 3 次。
- **Google Scholar 个人页**的机构栏改成和标准简介一致（Founder, Agent Skills Hub and GoSailGlobal LLC）。

### 怎么验证的

- 本站这次：改前改后同一环境各构建一次，32 个冻结页 64 个 .html/.rsc 归一化后 0 处差异，只有目标页的两个文件变了；`tsc`、`eslint` 通过。上线后的线上核对在当前待办。
- 本站 12-05 那次：12-06 逐页抓 32 个冻结页，都带 Agent Skills Hub 节点，没有一页还有 wikidata.org。
- ASH：ops/geo 测试 99 条全过（新加 11 条；把新逻辑逐处改坏，每次都有测试报错）；前端脚本测试 435 条全过；冻结守卫无违规；生成器改前改后各跑一次，36 个文件里只有 /about/、/ai-info/ 不同，差的就是这 3 行。上线前用新规则查线上 210 页：报出 3 处（正是这次改的），冻结页和壳页上 48 处记为冻结。上线后的线上核对在当前待办。

### 效果看哪一项、哪天看

- 每天：ASH 日报「🔗 实体关系」应为 0 个问题；冻结条数约 255 条，其中第 14 条 48 条是新规则查出的旧问题。
- 12-07 周一：每周知识图谱检查（光搜名字 3 次出几次面板、编号有没有长出描述）。
- 2027-01-02：两个站的冻结修复分支合并，ASH 首页壳的两条死链拿掉，冻结页补署名。
- 这一轮没有新的面板读数：改的是说法、死链和一页署名，不是能在周报里测出来的改动。

---

## 2026-12-01 · v2.6 第二批：衡量口径、署名、标准简介

### 证据

- 12-01 GIGALinks 第一次读数（ASH 40 题面板）：四家都测不出效果，Perplexity 方向偏正（处理组比对照组多涨 19 个百分点，要差约 40–50 个才算测出）。冻结守卫查出 3 个改了冻结页源文件的人工提交，补记进 ASH `experiments.json`。
- 本站冻结页 11-28、11-29 被改过两次没记 events（`51263db`、`cb29d35`），补记（`d1935563`）。`cb29d35` 的范围比原来说的大：还去掉了页头的小标，改了冻结的 /en 首页。
- 爬虫日志：最近 30 天 AI 回答时现抓的内容页里，前 10 个有 7 个是 Claude 5.5 提示词库的详情页，正文开头都没写是谁做的。

### 改了什么

- **本站面板**（`8d38ed93`）：每周 3 道消歧题（单独一套，三档打分）；「没署名（逐条核对）」新列，旧列保留；「不带品牌名的词进前 20」加配对口径；品牌词另列产品组、公司组（Search Console，本站和 ASH 两个属性）；爬虫诊断行（去掉首页固定抓取和我们自己的测试，实体主页、内容页分开）。
- **本站页面**（`91ef9b18`，上线 `02849b15`）：提示词库详情页和中文列表页共 1,495 页开头加署名，页面 JSON-LD 加 WebPage `author` → `#person`；/zh/about 写分工和 ORCID；201 个非冻结博客的作者卡换成本人标准简介。冻结页按名单条件渲染保持原样。三句标准简介在 `ops/geo/entity-bios.json`。页尾和 /en/about 的改动在分支 `entity/gigalinks-frozen-fixes`（`79964497`）。
- **ASH**（`42f24e8c`、`72a2e789`）：full 模式 Layer B、C 退役；MCP card 构建时填数；关系检查加第 13 条、第 11 条扩到全部博客页；`brand-facts.json` 加 `standard_descriptions`，/about/、/ai-info/、llms.txt 开头用标准简介；首页那份在分支 `210f43a7`。
- **公司站**：meta、og 和 Organization `description` 换成公司标准简介（Cloudflare 版本 `83f57976`）。
- **GitHub 简介**换成本人标准说法和总 DOI。
- **ASH GIGALinks 读数工具**改成直连 DataForSEO（12-01 你定，不再走 AIsa），回放 11-17 存档 130/130 一致。

### 怎么验证的

- 本站：base 和改动后各构建一次，32 个冻结页 64 个 .html/.rsc 归一化后 0 处差异；上线后抽 3 个冻结页一致；实体检查 21 页加改动页通过。
- ASH：ops/geo 测试 88 条全过；部署运行 `46679676222` 后线上关系检查 200 页 0 个问题、🧊 199；事实检查 18 个来源 0 冲突；冻结守卫 0 违规。
- 面板：消歧题回放 59 个回答，打分和人工判断一致；11-23 回放旧列 8 个回答、9 次命中、4 个只命中 Waffo，和附录 D 对上；604 个回答的旧字段 0 处不同。

### 12-01 晚上补的

- 本人英文标准简介去掉中文名（「Jason Zhu (Yansen Zhu) is …」）：本站 `374d0ab8`、ASH `a506fd14`，两个冻结修复分支 `3f61a04d`、`b509559f`。
- 补记 events：本站 `fa6a89f0`（`bb057316`）、ASH `b238fcd8`（`23b2c221`）；ASH 冻结守卫名单加 `HomepageSponsorRails.tsx` 等 43 个只在首页用的文件（`c901d54f`）。回放又查出 ASH 11-28 的 `745a9d61`、`d11f1cc7`、`e8bba7e1` 改了首页组件没记，等你定。
- ASH 加 130K 数据集的复现 notebook（`529c4460`，带 Open in Colab 链接）；插件 Reply Filter for X 的 README 和官网加商店链接、作者和 SoftwareApplication JSON-LD（插件仓库 `7c5081d`）。
- ORCID 5 个旧版本作品换成最新版。

### 效果看哪一项、哪天看

- 12-07 周一面板：消歧题第一次读数、爬虫诊断行、品牌词产品组和公司组。
- 12-14：配对口径第一次读数。
- 12-15、2027-01-01：GIGALinks 第二、三次读数。

---

## 2026-11-30 · v2.6 补二：站外查询查出的四处

### 证据

11-30 OpenSEO 二开加了「站外查询」：审计后把站上 JSON-LD 里的实体逐个拿到站外核对（sameAs 的链接打不打得开；Wikidata、Wikipedia、DBpedia、OpenAlex 里有没有）。在 ASH 的完整审计（2,000 页，200 个实体，查前 25 个）上查出四处，我们自己的 12 条规则一处都没报。本站的完整审计（2,700 页）同样查了一遍，没有打不开的链接。

- **ASH 机构 sameAs 里的 Smithery 链接是 404：** `smithery.ai/server/m17551076169/agentskillshub`。Smithery 把地址改成了 `/servers/`，新地址下也没有这个条目；它 10 月底并入 Arcade 后目录只剩两百来个。12 条规则不查 sameAs 链接打不打得开。
- **两个「Agent Skills Hub」机构：** 一个带 `@id`（11 页），一个不带（4 页）。不带的是博客 Article 的 publisher、/stats/ 的 creator、/how-we-grade/ 和 /agent-skills-directories/ 的 author，共 10 处。
- **两个「Jason Zhu」：** 带 `@id` 的（10 页）和不带的（28 页）。不带的在 /best/ 冻结页上，就是 v2.6 已经放在冻结分支里的那处（`08fa81f8`），不是新问题。
- **本人节点按 GitHub 账号对上了产品的 Wikidata 条目：** Q141986406 的 P2037 = zhuyansen，就是当前待办里「要你定」的那条。不是站上的错。
- 另外，130K 数据集在 OpenAlex 有记录（W7167922915），站上没链过去。按维护规则「学术图谱只修错，不扩张」，而且这条记录现在还挂在别人名下，不加。

### 决定

Jason 11-30：「修复」。能在不冻结的页面上改的当天改；碰冻结页的放进冻结分支，2027-01-02 一起合并。Smithery 链接首页（冻结）和 /about/、/ai-info/ 共用一份清单，只改一边会让同一个 `@id` 的 sameAs 两处不一致，所以整条放进冻结分支，线上这条 404 还会留到 01-02。

### 改了什么

谁改的：Claude。

| 提交 | 改动 |
|---|---|
| ASH `af8b2bd6`（main，已上线） | 7 个博客页 Article 的 publisher 加上 `@id` https://agentskillshub.top/#organization，url 统一带斜杠：check-claude-skill-safety、securing-43k-ai-tools、securing-117k-ai-skills 的 zh/、make-powerpoint-with-claude 和 make-claude-animations-that-dont-look-alike 的中英两版。`check_frozen` 对这次改动没有命中。experiments.json 记了 events |
| ASH 分支 `entity/gigalinks-frozen-fixes`（`1c46810f`，没合并） | 机构 sameAs 去掉 Smithery，首页 `index.html` 和 `ash-org-ld.mjs` 一起改，都是 8 个；/stats/ 的 creator、`prose-page-html.mjs` 的 author、/blog/securing-117k-ai-skills/ 英文版的 publisher 加 `@id`。先把 main 合进了分支（`ee7b4647`），才改得到 11-29 才有的 `ash-org-ld.mjs`。ash-org-ld、directories-content、founder-ld 三组测试 20 条通过 |
| OpenSEO 二开（本机，未提交） | 站外查询两处修正：按账号对上、但一边是人一边不是人的 Wikidata 条目只算「待确认」；先查站点自己的实体（带 `@id` 或主页在本站），目录里顺带列出的作者排后面 |

### 怎么验证的

- 7 个博客页上线后（部署运行 `46365786497`）逐页读线上 HTML，publisher 都带 `@id`；冻结的 /blog/securing-117k-ai-skills/ 英文版没变。
- 上线后在本机对线上跑 `entity_edges.py`：12 条规则、200 页、0 个问题、🧊 199 条、0 个抓取失败、博客 12 篇。
- 冻结分支没上线，只跑了测试；01-02 合并当天要再看一遍线上，并确认每日关系检查仍是 0 个问题。
- 站外查询在 ASH 和本站的完整审计上各重跑一遍：本人节点对产品条目那条已显示为「待确认」。

### 没做的

- Wikidata 条目 Q141986406 的 P2037：仍等你定，要动由你提交。
- 12 条规则里加一条「sameAs 链接要打得开」：没加，站外查询已经能查，要不要并进每日任务等你定。

---

## 2026-11-29 · v2.6 补：OpenSEO 实体检查查出的三处

### 证据

11-29 给 OpenSEO 二开 A（站点审计里加实体检查）做冒烟时，它在线上报出三处。我们自己的检查一处都没报。

- **ASH /ai-info/ 的机构 sameAs 不全：** Agent Skills Hub 机构节点（`@id` https://agentskillshub.top/#organization）列了 6 个 sameAs，首页列了 9 个，少 Glama、Smithery、AlternativeTo。GitHub 仓库网址的大小写也和首页不一样（ZhuYansen / zhuyansen）。/about/ 的同一个节点没写 sameAs。ASH 关系检查的 12 条里，没有一条比较各页 sameAs 是否一致。
- **ASH 两篇博客没有 JSON-LD：** /blog/pivot-to-trust-layer/、/blog/skill-stack-solo-saas-2026/ 和它们的 zh/ 共 4 页，一段 JSON-LD 都没有，所以也没有作者边。
  - `entity_edges.py` 第 11 条只查 `blog_pages()` 列出的博客，而这个函数只收仓库里已经带 JSON-LD 的博客。没有 JSON-LD 的博客不在名单里，「博客页没有 JSON-LD」这一种情况永远报不出来。
  - sitemap 里 blog 模板的 14 页都抓了，但这 4 页没被当成博客。
- **本站抄了一份 ASH 节点：** jasonzhu.ai 每一页都输出 ASH 节点，带 alternateName 和 2 个 sameAs（Wikidata、Crunchbase），ASH 首页是 9 个。

### 决定

- Jason 11-29 同意三处都改。
- 改的时候发现，本站那份 ASH 节点写在 `[lang]` layout 里，每一页都有，包括 `src/lib/frozen-pages.ts` 的 32 个冻结页（含 /en、/en/about）。那份名单写明冻结期内「全站共用的组件改了样子也算」，GIGALinks 12-01 就要读数。
- 所以第三处做好后放在分支上，没有上 main，等你定（见当前待办）。

### 改了什么

谁改的：Claude。

| 提交 | 改动 |
|---|---|
| ASH `f1f9734` | 新文件 `frontend/scripts/ash-org-ld.mjs`：ASH 机构的 sameAs 名单，和首页那 9 个一样，顺序也一样。/about/、/ai-info/ 都从它生成。`ash-org-ld.test.mjs`（`npm run test:org-ld`）拿它和首页 `index.html` 逐条比；首页冻结，没改。experiments.json 记了 events |
| ASH `3468e96` | 4 页各补一段 BlogPosting，值都取自页面本身：headline 是 h1，description 是 meta description，datePublished 是 article:published_time（05-17、05-04），还有 inLanguage，mainEntityOfPage 是 canonical；author 引用 #person，publisher 引用 ASH 机构的 `@id`。pivot 两页有自己的 og:image，才写 image，另外 8 篇也是这样。页面没写更新日期，所以不写 dateModified。experiments.json 记了 events |
| jasonzhu.ai 分支 `entity/gigalinks-frozen-fixes`（`5bf76ed`，没合并） | 全站的 ASH 节点只留 `@type`、`@id`、name、url 和 founder（指向 #person）。`RELATED_SITES` 去掉 alternateName；sameAs 只给 llms.txt「作者与关联站点」那一行用，llms.txt 的输出不变 |
| jasonzhu.ai（和这条记录同一个提交） | experiments.json 记了 events：本站页面 0 变更 |

### 怎么验证的

- **改前，线上：**
  - ASH 关系检查：200 页，0 个问题，VERIFIED。🧊 冻结 199 条，落在 119 页上：第 2 条 24、第 8 条 56、第 12 条 119。三处都没报出来。
  - 事实检查：18 个来源，0 处冲突。
  - 本站 `check-entities.mjs`：21 页通过。
- **金丝雀：** 仓库改好、还没部署时，对线上跑一次关系检查。第 11 条正好报出这 4 页「博客页没有 JSON-LD」（ISSUES_FOUND，4 个问题）。这说明 4 页已经进了博客名单，检查也抓得到。
- **生成器：** 同一份 dist，改前改后各跑一次 `generate-static-pages.mjs`。只有 /about/、/ai-info/ 两页变了；其余 11 个 SPA 外壳（含冻结的 /analyzer/）和 5 个跳转页逐字节一致。
- **构建和测试：**
  - `build:check`（tsc 加 vite）通过，eslint 0 个问题。
  - `test:org-ld` 2 个通过；从名单里删掉一个网址，测试就失败。
  - 冻结页守卫：本地查提交范围，没有改冻结页的源文件；推送后守卫运行 `46276155323` 通过。
- **部署后（运行 `46276155226`）：** 15:31:58 UTC 完成，build、deploy、notify-search-engines 三个 job 都是 success。
  - 直接抓线上：/ai-info/、/about/ 的机构 sameAs 都是 9 个，和首页逐条一致，顺序也一样。4 个博客网址各有 1 段 BlogPosting，author 的 `@id` 是 #person，publisher 的 `@id` 是 ASH 机构，日期、语言都对，pivot 两页带 image。不带缓存参数去抓，拿到的也已经是新版。
  - 关系检查（15:32 UTC）：200 页，0 个问题，VERIFIED，没有抓取失败。博客 12 篇（以前 8 篇），JSON-LD 484 段（以前 480 段），节点 2,564 个（以前 2,552 个）。🧊 冻结 199 条，落在 119 页上，第 2 条 24、第 8 条 56、第 12 条 119，和改前一样。
  - 事实检查：18 个来源，0 处冲突，VERIFIED。
  - 本站 `check-entities.mjs` 对线上 21 页通过。线上还是 main，ASH 节点还带着 alternateName 和 2 个 sameAs。
- **本站分支：** tsc、eslint、`check-entities.mjs --static` 都通过。分支本地构建（`next build` 加 `next start`，Supabase 填的是假地址），`check-entities.mjs` 对本地 21 页通过；/en、/en/about、/zh、/zh/about、/en/research、/zh/blog/video-to-live-photo 上的 ASH 节点都只剩 `@context`、`@type`、`@id`、name、url、founder。其他节点的 sameAs 从 14 个网址变成 12 个，少的就是 ASH 那 2 个。删掉 founder 的样例会报「founder 没有指向 #person」，所以精简后这条边照样有人看着。Vercel 的分支预览开着登录保护，没用它验。

### 效果看哪、哪天看

- **ASH 每日任务（从 11-29 20:20 UTC 那次起）：** 日报「🔗 实体关系」应写出博客 12 篇（以前 8 篇），0 个问题。
- **本站分支合并以后：** 对线上跑一次 `check-entities.mjs`，各页的 ASH 节点只剩 6 个键（含 `@context`）。
- **2027-01-02：** 两个仓库的 `entity/gigalinks-frozen-fixes` 一起合并，除非你决定提前合并本站这一条。

---

## 2026-11-27 · v2.6：多模型复盘，第一批补检查、修错

### 证据

- **多模型复盘（11-27，pstack arena）：** Grok 4.7、GPT-6.2 Astra、Claude Fable 5.2 各自独立写下一版方案（Gemini 两次失败，没交卷），GPT-6.2 Astra 匿名打分，Claude Opus 5.5 合成。合成稿里的 18 条现状写进复查脚本重跑：属实 18、不符 0。全文在本机总文档 `~/出海/specs/实体入侵图谱.md` 附录 D（内部，不进仓库）。下面几条是这一轮要修的。
- **11-26 的「9 条都过」只覆盖 12 页：** 把 ASH 的 sitemap 全量扫一遍，场景页 24/74、蓝皮书页 12/17 带着不是 `#person` 的「Jason Zhu」，违反第 8 条。把产品节点的 founder 删掉或改指公司，9 条也都报 0 处；没有 JSON-LD 的博客页也算通过。
- **ASH 的 `twitter:site` 是本人的 @GoSailGlobal：** 仓库 20 个文件 22 处，线上也是这样，分享卡把产品归到了本人的账号上。
- **/ai-info/ 的三处摘要（description、og、twitter）写的是「287,000+ … graded」**，表格里已评级是 146,000+。事实检查不读 meta，所以没查到。
- **公司官网写「42 published rules」，ASH 现在是 44 条。** 公司官网不在任何检查里。
- **本站 `check-entities.mjs` 一个 Person 都没读到时也打印「通过」**，`x.com/<任意账号>` 都算个人档案。
- **学术检查把任何同名的 Jason Zhu 都算成本人**，修复建议写着「添加即合并」，违反维护规则第 1 条。
- **ASH 还有 10 行用着旧的版本 DOI 24387074：** `entity_audit.py` 7 行（其中两行是通过条件），首页、`llms.txt`、`CITATION.cff` 各 1 行。
- **SOP 2A 还写着「2026-11-26 follow-up」**，和 11-24 定的「学术外联不再追加」矛盾。

### 决定

- Jason 11-26 选了 arena、四家各出一个模型、推理强度 high；11-27 说「写，开工」：第一批（附录 D 第 1–9 条）当天做。
- 改到一半发现 ASH 的 GIGALinks 实验把一批页面冻结到 2027-01-01：全部 /best/，以及 /、/zh/、/how-we-grade/、/analyzer/、/agent-skills-directories/、/daily/、/stats/、/blog/securing-117k-ai-skills/。所有 SPA 页共用的首页 `index.html` 也算冻结。Jason 选「等 01-01 读完再改」：冻结页的修复放在分支上，2027-01-02 合并；在那之前，检查把冻结页上的发现单列为「🧊 冻结中」，不算问题。

### 改了什么

| 提交 | 改动 |
|---|---|
| ASH `e200ca6e` | 非冻结页修好：蓝皮书页的作者和审阅者改成只引用 `#person`（共用 `founder-ld.mjs`）；技能、审计、对比页模板和 11 篇博客的 `twitter:site` 从 @GoSailGlobal 改成产品的 @agentskillshub，博客另加 `twitter:creator` @GoSailGlobal；/about/ 的 Person 别名和本站对齐（祝彦森、Yansen Zhu、zhuyansen、JasonZhu.AI）；/ai-info/ 的 founder 只留引用，三处摘要把总数写成收录数（indexed）；`llms.txt`、`CITATION.cff` 换成总 DOI 24387073 和最新标题 |
| ASH `63cef48a` | 关系检查读 sitemap 的每种模板：static、categories、scenarios、comparisons、book、blog 全查，top、audit、daily 各取固定的 20 页，一次约 200 页。规则从 9 条加到 12 条：第 10 条产品的 founder 必须是 `#person`；第 11 条已知的博客页必须有作者边；第 12 条 `twitter:site` 不能是本人的档案。第 2 条连别名一起比。冻结页上的发现单列，2027-01-01 以后自动算回问题。事实检查读三处摘要，收录数和已评级数分开比，来源加上公司官网首页、本站 /en/about 和 `llms.txt`。学术检查认本人要 ORCID 一致，或作品 DOI 在本人的作品单里；不再建议认领、合并。`entity_audit.py` 的通过条件换成总 DOI。日报「🔗 实体关系」按规则分组，并写出覆盖了多少页 |
| ASH 分支 `entity/gigalinks-frozen-fixes`（`08fa81f8`，没合并） | 冻结页的同类修复：首页 `index.html`（`twitter:site`、Person 别名、DOI）、场景页和日报模板、/blog/securing-117k-ai-skills/。2027-01-02 合并 |
| gosailglobal.com（Cloudflare 版本 `49ac6ae7`） | 「42 published rules」改成 44；Organization 加 `alternateName` BRICKAI，Company details 加一行「Also known as: BRICKAI」。归属不变 |
| jasonzhu.ai（和这条记录同一个提交） | `check-entities.mjs`：Person 的 sameAs 要和 `PERSON_PROFILES` 逐条一致，多了、少了都报；关于页读不到 Person 记「测不出来」并失败，查全站一个都读不到也失败；B 站规则去掉。SOP 2A、2B、2D 写明「不做（11-24 定）」，删掉 11-26 的跟进 |

### 怎么验证的

- **ASH 关系检查，上线前后用同一个脚本：**
  - 上线前（冻结页已单列）线上 198 页，60 个问题：第 2 条 2 处（/about/、/ai-info/），第 8 条 12 处（蓝皮书页），第 12 条 46 处（/about/、/ai-info/、20 个审计页、11 篇博客、13 个对比页）。
  - 11-27 06:31 UTC 部署（运行 `45949188392`）以后：线上 200 页，0 个问题，VERIFIED，没有抓取失败。
  - 🧊 冻结 199 条，落在 119 页上：
    - 第 12 条 119 页：/best/ 74、/daily/ 20、蓝皮书 17，加上首页、/zh/、/analyzer/、/agent-skills-directories/、/enterprise/、/submit/、/verified-creator/、/blog/securing-117k-ai-skills/；
    - 第 8 条 28 个 /best/ 页，56 处；
    - 第 2 条 24 页：蓝皮书 17 页加 7 个 SPA 页，别名都来自首页那份 Person。
  - 第 8 条的 /best/ 从复盘时的 24 页变成 28 页。多出的 4 页是 summarization、content-writing 的中英两版，11-27 ASH `5a5b1974` 改过这两个冻结页。
- **直接抽查线上页面：**
  - `twitter:site` 是 @agentskillshub：4 个技能页、3 个审计页、2 个对比页、/category/、/about/、/ai-info/。
  - 博客：`twitter:creator` 是 @GoSailGlobal，作者是 `#person`。
  - 蓝皮书页：作者是 `#person`。它的 `twitter:site` 和那份带「Zhu Yansen」的 Person 来自冻结的首页，等分支合并。
  - /about/：Person 别名是「祝彦森、Yansen Zhu、zhuyansen、JasonZhu.AI」，12 个档案。/ai-info/：founder 只剩引用。
  - 仓库 main 上，写着 @GoSailGlobal 的 `twitter:site` 只剩 4 处，都在冻结的文件里；分支上是 0 处。
- **事实检查：** 部署后线上 18 个来源，0 处冲突，VERIFIED。部署前唯一的冲突是 /ai-info/ 摘要里的「287,000+ … graded」，现在没了。公司官网线上能看到「44 published rules」、`alternateName` BRICKAI 和「Also known as: BRICKAI」。
- **离线测试：**
  - ASH geo 76 个通过：关系 34 个、学术 12 个、事实 23 个。冻结分支上 `founder-ld` 4 个通过。
  - 这些情况都会报警：删掉产品的 founder、founder 改指公司、博客页没有 JSON-LD 或没有作者、`twitter:site` 用本人档案、别名和本站不一致、收录数和已评级数对调、公司官网规则数不对。
- **学术检查：**
  - 回放旧的响应，报挂错。
  - 今天的响应：130K 仍在「竹彦 森」名下；A5163069727 算你的（9 个作品里 6 个能用 ORCID 或 DataCite 的 DOI 对上）。
  - 输出里没有「认领」「合并」。
- **本站：** `check-entities.mjs` 线上 21 页通过，两个关于页都读到了 Person 和 12 个档案；`--static` 通过。样例里塞进 x.com/agentskillshub 会失败，页面上没有 Person 也会失败。

### 效果看哪、哪天看

- **ASH 每日任务：** 11-27 20:20 UTC 那次是第一次带 12 条规则和冻结单列。日报「🔗 实体关系」应写出约 200 页的覆盖、0 个问题、🧊 冻结约 199 条。
- **2027-01-02：** 冻结分支合并上线。从这天起，冻结页上的发现算回问题，不合并也会在日报里报出来。
- **面板：** 11-30 第一次读数（见当前待办）。这一轮改的是结构化数据和检查，不指望面板马上有变化。

---

## 2026-11-24 · v2.5：人和公司拆开

### 证据

- **AI 回答里没混（11-24 各问一次）：** 问「jasonzhu.ai 的 Jason Zhu 是谁」，Perplexity 和 ChatGPT 都答对了身份、作品（JasonZhu.AI、AgentSkillsHub、GoSail、数据集）和机构（BRICKAI / GoSailGlobal LLC），没混进别的 Jason Zhu；问 ASH 的事实，Perplexity 6 项全对。混淆在下面几处。
- **ASH 站的 JSON-LD 把产品、公司和人混在一起：** AgentSkillsHub 机构带着公司的法定名「BRICKAI (GoSailGlobal LLC)」和别名 BRICKAI；它的 sameAs 里有本人的 X（@GoSailGlobal）和 YouTube；首页的 Person 把 jasonzhu.ai 和 agentskillshub.top/about/ 放进 sameAs，还带 worksFor；8 篇博客的作者是没有 @id 的匿名 Person。
- **名字撞车：** jasonzhu.ai 上本人的 alternateName 有「GoSailGlobal」，和公司同名；公司官网 gosailglobal.com 的 sameAs 也有 x.com/GoSailGlobal。这个 X 账号显示名是「Jason Zhu（GEO）」，是本人的。
- **OpenAlex 混得比 28329 报的多：** 《Backlink Spam List》（W7237096646、重复记录 W7237007813）挂在 A5087679970 名下，这个作者页其余 7 个作品是斯坦福一位做金融和机器学习的 Jason Zhu 的（*Deep Learning in Asset Pricing*、*Forest through the Trees*）。DataCite 上这个数据集的作者挂着本人 ORCID。
- **Google：** 搜「jasonzhu.ai」前 20 全是别的 Jason Zhu（v2.4 已记），改站解决不了。

### 决定（Jason 2026-11-24「修」）

人、产品、公司三个实体分开：X @GoSailGlobal 归本人；运营公司 GoSailGlobal LLC（BRICKAI）单列，AgentSkillsHub 用 parentOrganization 指向它；本人的别名里不放公司名。

### 改了什么

| 提交 | 改动 |
|---|---|
| ASH `77e2eb2` | 运营公司单列成节点（`@id` https://gosailglobal.com/#organization，法定名、别名 BRICKAI、注册地址、founder → #person），ASH 机构用 parentOrganization 指向它，不再带法定名和别名 BRICKAI；ASH 机构的 sameAs 拿掉本人的 X 和 YouTube，换成 ASH 自己的 @agentskillshub；首页和 /about/ 的 Person 用和 jasonzhu.ai 一样的 12 个个人档案，不放网站页面，去掉 worksFor；/ai-info/、/contact/ 只引用 `@id`；8 篇博客的作者接到 https://jasonzhu.ai/#person |
| `9b68f62` | `AUTHOR_ALT_NAMES` 去掉 GoSailGlobal；`check-entities.mjs` 加第 5 条：Person 的 alternateName 不能有 GoSailGlobal、BRICKAI |
| OpenAlex 请求 28427 | 《Backlink Spam List》挂错作者，接在 28329 后面报 |
| gosailglobal.com（Cloudflare 版本 `06c7b1de`，11-25） | Organization 补 `@id` https://gosailglobal.com/#organization、legalName、founder → #person、subOrganization → ASH 机构；sameAs 拿掉本人的 X，只留公司 LinkedIn；7 个页面上 9 处 X 链接去掉 rel="me"（它和 sameAs 是同一个声明）。页面上看得见的文字没动。官网源码不在 git 里，是本机的 Cloudflare Workers 静态站 `gosailglobal-site`，用 wrangler 部署；要回滚用上一版 `7f431dac` |
| ASH `a57a0f5`（11-25） | 9 条关系规则写成 `ops/geo/entity_edges.py`（13 个离线测试），并进审计第 1 项：有一条不过，第 1 项就是 ISSUES_FOUND。每日 analytics 任务加「Entity relations」一步，日报加「🔗 实体关系」一节。本人的档案以 jasonzhu.ai 上 Person 的 sameAs 为准，读不到时第 1 条用备用名单、第 2 条不查 |
| gosailglobal.com（Cloudflare 版本 `786a9182`，11-25） | 页面上看得见的 X 改标成创始人的：首页 Company details 的「X」行改成「Founder：Jason Zhu（链到 jasonzhu.ai/en）、@GoSailGlobal on X」；联系页那节标题改成「Founder on X」，说明改成「Product news and updates from our founder, Jason Zhu.」；7 个页面页脚的「X」改成「Founder on X」 |
| ASH `4e90ec7`（11-25） | 130K 数据集两个站的 `@id` 不一样：本站用总 DOI `21292798`，ASH 用 `#dataset`、identifier 写版本 DOI `21292799`。ASH 首页和 /ai-info/ 的数据集节点在 sameAs 里加上总 DOI，也就是本站给它的 `@id`，两个站明确是同一个节点。identifier 仍写版本 DOI：Zenodo 上只有一个版本，Wikidata Q141735092、ORCID、已发的文章记的都是它；ASH 其余 28 个文件不动。SOP 维护规则第 2 条加了这条例外 |

### 怎么验证的

- **ASH：** 本地把改过的 25 段 JSON-LD 全部解析，按四条查：非 Person 节点的 sameAs 不能有个人档案、ASH 机构不带法定名、Person 没有 worksFor、首页和 /about/ 的个人档案和 jasonzhu.ai 一致。结果 0 个问题；同一套检查放在改之前的文件上能查出 3 类问题。上线后（11-25 03:36 UTC 部署）在线上 12 个页面（首页、/about/、/ai-info/、/contact/、8 篇博客）的 25 段 JSON-LD 上按 9 条查：上面 4 条和「Person 的 sameAs 不放网站页面」，加上运营公司节点在首页、ASH 机构用 parentOrganization 指向它、博客作者是 #person、每段都能解析。结果 0 个问题；同一个脚本在上线前的线上页面查出 25 个。ASH 审计第 1–7 项 VERIFIED，第 8 项仍是 OpenAlex 两处（等工单）。
- **jasonzhu.ai：** 第 5 条先在部署前的线上跑，报出 /en/about 的「GoSailGlobal」；部署后线上 21 页全部通过，Person 的 alternateName 是「祝彦森、Yansen Zhu、zhuyansen、JasonZhu.AI」。`npx tsc --noEmit` 通过。
- **gosailglobal.com：** 部署前先确认线上 10 个文件和本地逐字节一致，部署不会盖掉别处的改动；部署后线上 7 个页面（含 404）和改后的文件逐字节一致，首页 JSON-LD 能解析，sameAs 里没有 x.com，www 子域同样生效。
- **ASH 每日检查（`a57a0f5`）：** 改之前（`77e2eb2^`）的首页、联系页和 8 篇博客查出 18 处，规则 1–8 都报到；改之后 0 处；线上 12 个页面、25 段 JSON-LD 0 处；把首页换成改之前的版本喂给第 1 项，它报 ISSUES_FOUND。42 个 geo 离线测试在 Python 3.12 和 3.14 都通过。每日任务还没真跑过，见待办。
- **gosailglobal.com 第二次（`786a9182`）：** 部署前在本机起静态服务，用 agent-browser 自己的浏览器按桌面 1280、手机 390 宽截图看了首页 Company details、联系页和页脚；部署后线上 7 个页面和改后的文件逐字节一致，JSON-LD 没变。
- **130K 数据集（`4e90ec7`）：** 首页 6 段 JSON-LD 都能解析，生成器里 /ai-info/ 那段能解析，`node --check` 通过，9 条关系规则 0 处。先查过：总 DOI 解析到的就是 `21292799` 这条记录（唯一版本），OpenAlex 已把两个 DOI 认作同一个作品 W7167922915。上线后的核对见待办。

### 效果看哪、哪天看

- **关系边：** jasonzhu.ai 的 `check-entities.yml` 每天跑，第 5 条防止公司名回到人的别名里；ASH 每日 analytics 任务跑 `entity_edges.py` 的 9 条（11-25 起），日报里看「🔗 实体关系」。更正：之前写的「ASH 审计第 1 项每天跑」不对，每日任务只跑第 7 项和每周一的第 8 项，第 1 项一直不在里面。
- **OpenAlex：** ASH 日报「学术索引」每周一看，两个数据集回到你名下才算修好。
- **AI 回答：** 每周一面板的品牌题；ASH 引用面板下一次在 11-30。

---

## 2026-11-24 · v2.4：转成维护，加效果指标

### 证据

- **11-23 面板**（[摘要](panel/summary-2026-11-23.md)）：带品牌名的题四家引用本站 50–100%；不带品牌名的 ChatGPT 5%、Gemini App 3%、Google AI Mode 2%、Perplexity 29%。冻结组和 11-21 比，四家都在区间内，实体改动还没测出效果。
- **AI 自己搜的词：** 不带品牌名的 122 条里，我们在 Google 前 20 只有 6 条，前 10 只有 3 条。这是 11-24 用修好的代码重查邮件里能看到的 162 条（全部 454 条在加密存档里），每条查 1 次。
- **品牌词：** 直接搜「jasonzhu.ai」5 次都不在 Google 前 20，前 20 全是别的 Jason Zhu；「jasonzhu ai」8 次里 2 次第 1；「gosail club」3 次都不在前 20。实体图谱真正该补的是这里。
- **学术站不在 AI 的引用里：** 11-23 AI 引用最多的 20 个网站里，Zenodo、OpenAlex、SSRN、Scholar、Wikidata 一个都没有。
- **测量自己出了四次错**，都是「没测到」被写成「0」或「通过」：定时运行跳过提交却显示成功；子查询的 Google 结果全认不出网站，报成「前 20 共 0 条」；AIsa 的 Bing 结果对新品牌不相干；ASH 实体审计第 3 项（v2.2 时发现）。

### 决定（Jason 2026-11-24「按你的来」）

实体图谱转成维护：每天查事实、每周查品牌词；学术图谱只修错、不扩张；时间挪到不带品牌名的搜索词缺口上。

### 改了什么

| 提交 | 改动 |
|---|---|
| `8772edf` | 定时触发时 `inputs.publish` 为空，`!= '0'` 判成假，提交、邮件、存档被跳过：改成 `(inputs.publish \|\| '1') != '0'`（geo-panel、seller-weekly） |
| `e24dd97` | 子查询：Google 结果改从 breadcrumb 认网站；先查 `site:jasonzhu.ai` 自检，不过就写「测不出来」；Bing 默认不查；11-23 的排名标作废 |
| `62cf192` | 品牌词每周查（4 个词各 3 次）；缺口只算不带品牌名的题；Gemini 子查询改成每月一次；定时运行后直接看仓库里有没有当天的分数；`experiments.json` 补上 11-22、11-24；Person 的 sameAs 拿掉 B 站 |
| `3d80543` | 日志瘦身，操作步骤挪进 SOP；SOP 加维护规则，2C、Phase 3 改成不做 |
| ASH `6054e06e` | 学术索引检查（第 8 项）改成每周一；其余日子日报不出这一段，也不报「没核成」 |
| backlink-guard `5ed6810`（0.12.2，已上 PyPI） | 上游修好：Google 结果从 breadcrumb 认网站；Bing 不再问 `site:` 词。面板下次安装自动用上，`fanout.py` 里那层补丁变成空操作 |

### 怎么验证的

fanout 自测通过；真接口跑冻结组前 5 题：自检 `site:jasonzhu.ai` 排第 1，4 道品牌题单列、不进缺口，品牌词 4 个都有名次；`npx tsc --noEmit` 通过。部署后线上 Person 的 sameAs 是 12 条、没有 B 站，`node scripts/check-entities.mjs` 通过。backlink-guard 194 个测试通过，真接口 `site:jasonzhu.ai` 第一条认出本站；PyPI 已是 0.12.2。

### 效果看哪、哪天看

每周一的面板邮件，看走势，差 10–15 个百分点以上才算数。第一次带新检查的定时运行是 11-30。

| 指标 | 起点 | 在哪看 |
|---|---|---|
| 品牌词进 Google 前 3 | jasonzhu.ai 0/3，jasonzhu ai 1/3，gosail club 0/3（11-24） | 邮件「品牌词」、`fanout-<日期>.json` 的 `brand_serp` |
| 不带品牌名的题引用本站 | ChatGPT 5%、Gemini App 3%、Google AI Mode 2%、Perplexity 29%（11-23） | 面板摘要「带品牌名的题和不带的分开看」 |
| 不带品牌名的搜索词在 Google 前 20 | 6/122（11-24 重查） | 邮件「AI 实际搜了什么」、`totals_unbranded` |

---

## 2026-11-22 · v2.3：关系边拆开，个人站，学术图谱暂停加新东西

### 起因

v2.2 第 5 条：Person 的 sameAs 里混着作品、另一个网站，Organization 复制了同一个列表。另一个会话（「出海基本功 SEO+GEO」）2026-11-21 抓线上 JSON-LD 复核，确认 v2 文档里「已修复」的说法和线上不符：`src/lib/profiles.ts` 只有一份 `PROFILES`，Person 和 Organization 的 sameAs 都读它。

### Jason 的决定（2026-11-21/22）

1. **个人站，不写公司。** JSON-LD 不再有 jasonzhu.ai 的 Organization 节点，网站的发布者、GoSail Club 的提供者都是 #person。
2. **关系边现在修。**
3. **数据纠错提前做；纠正完之前不再往学术图谱（ORCID、Scholar、SSRN、Wikidata、OpenAlex）绑新东西。** 所以 Wikidata 两批暂缓。

### 做了什么

- `08fce2d`、`30d3287`、`fe818b4`、`0c830e3`：`PROFILES` 拆成 `PERSON_PROFILES`（13 个个人档案）、`WORKS`（2 篇论文 ScholarlyArticle、5 份 Dataset、4 个 SoftwareSourceCode）、`RELATED_SITES`（AgentSkillsHub，founder → #person，sameAs 只留 Wikidata Q141986406 和 Crunchbase）；博客文章用 citation 指向数据集，不再把 DOI 当自己的 sameAs；llms.txt 分作者、作品、相关网站三段。
- 新增 `scripts/check-entities.mjs` 和 `.github/workflows/check-entities.yml`：Person 的 sameAs 只能是个人档案；同一网址不能同时出现在 Person 和别的节点；不再引用 jasonzhu.ai 的 #organization；作品 DOI 和博客、research.ts 对得上。
- playbook 改名为 `entity-consistency-sop.md`，去掉「渗透、入侵」措辞和私人邮箱，第 3 节照实写，Wikidata 人物条目改为暂缓。

### 怎么验证的

部署后用脚本抓线上 JSON-LD：`/en`、`/zh`、`/en/about` 各 4 个节点，Person 的 sameAs 13 条全是个人档案，没有 worksFor；`/en/blog/indie-payments-report-2026`、`/en/research`、`/en/backlink-spam-list` 的作品节点作者都指向 #person；检查脚本 21 页通过。

回链核对表挪进了 SOP 第 5 节「回链核对」。

---

## 2026-11-22 · v2.2：学术索引核查与修复

### 发现

都是用公开接口实测的，2026-11-22 北京时间上午。

1. **安全论文的 DOI 没登记。** `10.5281/zenodo.24420920` 和它的上级 concept DOI `10.5281/zenodo.24420919`：
   - 在 doi.org 打不开：Handle 接口返回 `responseCode 100`，即不存在；
   - DataCite 返回 404；
   - 但 Zenodo 记录显示已发布（2026-11-21 14:37 UTC）。
   两分钟前发布的 `24420871` 是正常的。这个 DOI 已经写进了 awesome 列表的提交文案、外联话术、论文页和个人页的 sameAs。
2. **OpenAlex 把 130K 数据集挂到了别人名下。** 作品 W7167922915（`10.5281/zenodo.21292799`，concept DOI `…21292798`）的两个署名都挂错了：
   - 「zhu, yansen」被归到 A5009989201「竹彦 森」。这个作者名下另一篇是 1986 年的日本核聚变论文；
   - 「Jason Zhu」被归到 A5048188910「J ZHU」，挂着另一个人的 ORCID。
   根源：Zenodo 上这条记录把同一个人登记成了两个作者，两个都挂着你的 ORCID，OpenAlex 仍然拿名字去匹配了。
3. **OpenAlex 里你被拆成了多个作者，没有一个挂着 ORCID。** 其余作品分散在 A5163069727 和 A5087679970 两个"Jason Zhu"作者页上；用 ORCID 查 OpenAlex 作者，查不到。
4. **`10.5281/zenodo.24386243`（20 万结账链接数据集）的作者没挂 ORCID**，这条作品连不回 ORCID。
5. **jasonzhu.ai 的 Person JSON-LD 把作品写进了 `sameAs`。**
   - 23 条 sameAs 里有 10 条不是个人主页：6 个 DOI（包括上面那个打不开的）、2 篇 SSRN 论文、PyPI 包页、agentskillshub.top。
   - Organization 的 sameAs 用的是同一个列表，相当于说公司就是你的 ORCID、Google Scholar 和那几篇论文，把人和公司混成了一个实体。
   - 论文页的出版方写的是 `@id: /#org`，全站实际定义的是 `/#organization`，这条链接没有指向任何节点。
6. **收录现状**（ORCID 上 7 个作品）：
   - doi.org 能解析 6/7；
   - OpenAlex 5/7（两篇工作论文还没进）；
   - Semantic Scholar 0/7（它基本不收 Zenodo 上的工作论文，要靠 arXiv）；
   - Wikidata 1/7（只有 130K 数据集，Q141735092）。
   两篇 SSRN 论文的 DOI 也还没生成，SSRN 要等审核通过才生成。
7. **零散缺口：**
   - 5 个代码/数据仓库都没有 CITATION.cff；
   - ORCID 没有任职信息；
   - Zenodo 7 条记录的单位写法有 5 种。
8. **工具的盲区：** ASH 实体审计的第 3 项只查 DOI 能不能打开、有没有标题，所以同一天它显示 VERIFIED，没发现第 1–3 条问题。

**更正：** 前一轮对话里我说「竹彦 森」名下是一篇日本医学论文，不对，是 1986 年的核聚变论文（ICRF 加热）。

### 做了什么

| # | 事 | 谁 | 结果 / 证据 | 验证 |
|---|---|---|---|---|
| 1 | Zenodo 作者统一成一个「Zhu, Jason」并挂 ORCID：21292799（合并重复作者，补单位）、24386243（补 ORCID） | Claude，用 `~/.claude/.env` 里的 Zenodo token 调接口 | 新脚本 [`zenodo/fix_creators.py`](zenodo/fix_creators.py)，默认只预览；只改元数据，DOI、文件和版本都不变 | DataCite 2026-11-22 01:39 UTC 已同步，两条都只剩一个作者并挂着 ORCID；第 8 项不再报作者问题 |
| 2 | OpenAlex 认领作者页、把作品归到你名下 | 你 | 步骤见下文「你要做的」 | 等 OpenAlex 刷新后看日报第 8 项 |
| 3 | 24420920 的 DOI | Claude 复查 | 发布满 48 小时前不报；之后日报第 8 项会列为问题并附修法；工单模板见下文 | 2026-11-23 晚 |
| 4 | Person JSON-LD 只留个人主页；Organization 的 sameAs 只留公司 LinkedIn；ASH 节点补 `founder → #person`；论文页出版方改成 `/#organization` | Claude | `src/lib/profiles.ts` 每条标上 `kind`（profile / work / org），新增 `PERSON_SAME_AS`；llms.txt 仍列出全部 | `npx tsc --noEmit` 通过；Vercel 部署后用 curl 核对了线上 jasonzhu.ai/en：Person sameAs 13 条全是个人主页，Organization 只剩 LinkedIn，ASH 节点带 founder → #person，论文页 publisher → /#organization |
| 5 | 实体审计第 8 项：学术索引 | Claude | ASH `2e95053`：`ops/geo/academic_index.py`，8 项离线测试；作品清单从 ORCID 读，新论文自动纳入；接进 `entity_audit.py` 和每日日报 | 第一次实跑查出第 1–3 条，同一天第 3 项仍显示 VERIFIED |
| 6 | CITATION.cff | Claude | ASH `18065c3`、backlink-guard `b9909e2`、indie-saas-payments-benchmark-2026 `ac3e3a1`、cli `8dc5974`、mcp `c524704`。不写目录规模、版本、日期，文件不会过时 | 5 份都通过 cffconvert 2.0.0 校验（schema 1.2.0） |
| 6b | ORCID 加任职 | Claude 用 agent-browser 连上你的 Chrome（你开了远程调试）填写，你确认后保存 | GoSailGlobal 不在 ORCID 机构库里，按手动输入保存，页面显示为 "Unidentified organization" | ORCID 公开接口已能查到这条任职，公开可见 |
| 7 | Wikidata 人物条目 + 6 个作品条目 | 你提交，Claude 准备 | 脚本 [`wikidata/quickstatements.py`](wikidata/quickstatements.py)；第一批已生成 [`wikidata/2026-11-22-batch1-person.txt`](wikidata/2026-11-22-batch1-person.txt)。所有属性号和条目号都在 wikidata.org 上逐个核过；按 ORCID 查过没有重复条目 | 第 8 项的 Wikidata 覆盖率应从 1/7 升到 6/7 或 7/7 |
| 8 | 联系同领域三篇论文的作者，SkillProbe 那封问 arXiv cs.CR 背书 | Claude 起草，你发 | 草稿里有对方的邮箱，这个仓库是公开的，所以只存本地：`~/出海/specs/2026-11-22-academic-outreach.md` | 回复记在那份文件末尾的表里 |
| + | `agentskillshub-mcp` 的 GitHub 仓库简介去掉「100K+」 | Claude | 改成不带数字的版本，和 npm 文案「对 AI 不写数字」的规则一致 | `gh api` 已确认 |

操作步骤（OpenAlex、ORCID、Wikidata、外联）和 Zenodo 工单模板已删：做完了或者 11-24 定了不做。OpenAlex 工单模板挪进 SOP 2C；原文看 git 历史（`53bb913`）。

### 顺带记下

- **大模型实体识别的证据：** 2026 年的研究里，没有一篇单独测出 Wikidata 或 sameAs 对大模型认出品牌的效果。能确认的是：认不认得按话题算；不带品牌名的问题里，品牌被提到的概率低得多。所以实体图谱只算地基，效果要看 GEO 面板里"不带品牌名的题"和"用了没署名"两列。

---

## 2026-11-21 ~ 22 · v2.1：事实一致性

- **ASH 实体审计第 7 项**（agent-skills-hub `75d9e9d`）：网站、GitHub、npm、Wikidata、Zenodo 共 15 处说的数字、日期、创始人、仿冒域名是否一致。账本在 `ops/geo/brand-facts.json`，收录数和评级数从网站实时读取。
- **第一次跑**查出 4 处过期数字，已修（`6062d83`）。修法：网站页面改成构建时自动填数；发出去就改不了的文案只写往下取整的数（250K+）；发给 AI 的说明不写数字。两个 npm 包 2026-11-22 发布（cli 0.5.1、mcp 0.3.1）；上线后重跑第 7 项，15 处来源 No conflicts，第一次全部一致。
- **接进每日日报**（`3d8be96`），并直接给出待办：改哪个文件、改成什么（`f6f619d`）。同时修了一个漏洞：实时数没读到时，原来会把所有数字误报成过期，现在当天跳过数字比对并注明。
- **GEO 面板**（这个仓库 `ed36bd6`）：
  - 新增"用了我们的数据""用了没署名"两个口径，依据是 `signature-facts.json` 里我们独有的 23 个数字；
  - 每次结果记下运行配置（题库、事实清单和脚本的哈希，backlink-guard 版本，每家的模型和采样次数），配置变了摘要里会写明。

## 2026-11-21 · v2：身份统一、结构化数据、多平台互链、学术 PDF

见 playbook 第 3 节。主要做了这些：
- 开了 ORCID，认证了 Google Scholar，绑定了 SSRN；
- 写清"人 → 公司 → AgentSkillsHub""人 → 数据集"两条关系；
- 5 个 Zenodo 数据集写回 ORCID，HuggingFace、Kaggle 各 3 个数据集补齐；
- 两篇工作论文发在 Zenodo、SSRN 和 jasonzhu.ai 的论文页。

## v1：起点

见 playbook 第 3 节「What v1 Already Had」：4 份原创数据集、两个主站、零散的外部节点。
