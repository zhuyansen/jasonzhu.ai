-- 2026-12-05：GEO 实体检查器加「游客额度用完后留邮箱换 3 次」，entity_audit_logs 多一种事件 email_unlock。
-- 在 Supabase SQL Editor 跑一次。没跑之前这一种事件写不进这张表（接口只记一条警告日志），
-- 线索照样存在 KV list `entity_audit_leads`，Jason 照样收到即时通知邮件。
-- 原约束是建表时 CHECK (...) 写在列上的，Postgres 自动命名为 entity_audit_logs_event_type_check。

ALTER TABLE entity_audit_logs DROP CONSTRAINT IF EXISTS entity_audit_logs_event_type_check;
ALTER TABLE entity_audit_logs
  ADD CONSTRAINT entity_audit_logs_event_type_check
  CHECK (event_type IN ('free_audit', 'quota_hit', 'pro_checkout', 'pro_audit', 'email_unlock'));
