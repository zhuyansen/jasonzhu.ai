-- 急诊室线索的附加字段（2026-12-05 邮箱门禁，规则见 src/lib/clinic-gate.ts，存线索见 src/lib/clinic-lead.ts）。
--
-- 不跑这份也不影响留邮箱：域名、邮箱、基线分数照常写进 ai_readiness_monitors（建表见 create-ai-readiness-scans-table.sql），
-- 只是分级、来源这些附加字段写不进，服务端记一行日志。跑完之后数据日报「急诊室线索」一节会按热 / 温 / 凉分开数。
-- 每一句都是幂等的，重复跑没有副作用。

ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS lead_tier TEXT;        -- hot（邮箱和网站同域名）/ warm（别的公司邮箱）/ cool（个人邮箱）
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS email_type TEXT;       -- work / free
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS domain_match BOOLEAN;
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS country TEXT;          -- Vercel 给的国家代码
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS referrer TEXT;         -- 访客进站时的来源域名
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS utm_source TEXT;
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS source TEXT;           -- 留邮箱的位置：matrix / recheck / monitor

-- 跟进情况由 Jason 手动改，网站不写这两列
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS follow_up TEXT DEFAULT 'new';  -- new / contacted / replied / won / lost
ALTER TABLE ai_readiness_monitors ADD COLUMN IF NOT EXISTS note TEXT;

-- 日报按 updated_at 取昨天留邮箱的行
CREATE INDEX IF NOT EXISTS idx_ai_readiness_monitors_updated_at
  ON ai_readiness_monitors (updated_at DESC);

-- 权限不用动：这张表建表时就开了 RLS、没有任何 policy，只有服务端的 SUPABASE_SERVICE_KEY 能读写，anon key 一行都拿不到。
-- 别给它加 `FOR ALL USING (true)` 之类的 policy（2026-10-05 订阅者邮箱就是这么漏的）。
