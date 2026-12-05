-- GEO 实体体检工具（DeepSeek 免费版 + $1 Pro 实时 SERP / ChatGPT 版）全量使用分析表
-- 沉淀每一次：
--   1) free_audit   — 未登录(1次) / 已登录(3次) 免费版检测结果（查了谁、官网域名、得分、等级、缺失项、DeepSeek/KG/Wikidata 召回情况）
--   2) quota_hit    — 触发登录墙(LOGIN_REQUIRED) 或 付费墙(UPGRADE_REQUIRED) 拦截事件
--   3) pro_checkout — 点击 $1 Pro 发起 Stripe Checkout 结账意图
--   4) pro_audit    — 完成 $1 支付后的 Pro 报告（SERP Top-10 命中、ChatGPT 联网 vs 盲测差值、支付金额与邮箱）
-- 服务端通过 SUPABASE_SERVICE_KEY 写入与 /api/admin/entity-audits 聚合查询（绕过 RLS），不向 anon 暴露原始明细。

CREATE TABLE IF NOT EXISTS entity_audit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL CHECK (event_type IN ('free_audit', 'quota_hit', 'pro_checkout', 'pro_audit')),
  tier TEXT NOT NULL CHECK (tier IN ('anon_free', 'auth_free', 'pro_paid')),
  entity_name TEXT NOT NULL,
  company_name TEXT DEFAULT '',
  alt_name TEXT DEFAULT '',
  role TEXT DEFAULT '',
  domain TEXT DEFAULT '',
  total_score INTEGER CHECK (total_score IS NULL OR (total_score >= 0 AND total_score <= 100)),
  grade TEXT,
  collision_risk TEXT,
  google_kg_found BOOLEAN,
  google_kg_mid TEXT DEFAULT '',
  wikidata_qid TEXT DEFAULT '',
  has_person_schema BOOLEAN,
  ai_bots_blocked BOOLEAN,
  deepseek_ceo_ok BOOLEAN,
  deepseek_co_ok BOOLEAN,
  pro_serp_top10_hits INTEGER,
  pro_chatgpt_web_ok BOOLEAN,
  pro_chatgpt_param_ok BOOLEAN,
  gaps TEXT[] NOT NULL DEFAULT '{}',
  dimension_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  report_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  stripe_session_id TEXT,
  amount_cents INTEGER DEFAULT 0,
  quota_code TEXT,
  user_id TEXT,
  user_email TEXT,
  is_logged_in BOOLEAN DEFAULT FALSE,
  lang TEXT DEFAULT 'zh',
  source TEXT DEFAULT 'entity-checker',
  ip_hash TEXT,
  country TEXT,
  referrer TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entity_audit_logs_created_at
  ON entity_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entity_audit_logs_event_type
  ON entity_audit_logs (event_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entity_audit_logs_entity_name
  ON entity_audit_logs (entity_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entity_audit_logs_domain
  ON entity_audit_logs (domain, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entity_audit_logs_stripe_session
  ON entity_audit_logs (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

-- 开启 RLS：只允许服务端 SUPABASE_SERVICE_KEY 读写，禁止前端 anon key 直接拖库
ALTER TABLE entity_audit_logs ENABLE ROW LEVEL SECURITY;
