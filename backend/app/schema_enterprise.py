"""企业化（M3）新增的数据表：部门、用户、登录会话、应用版本、可见范围、协作者、收藏、审计日志。

这些表用 CREATE TABLE IF NOT EXISTS，已经在用的数据库启动时会自动补上，不会动原来的数据。
给旧表补字段、给新字段建索引在 migrate_enterprise.py 里做。
"""

ENTERPRISE_SCHEMA = """
-- 部门：可以有上级部门（parent_id），上级部门的授权对下级部门同样有效。
CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  parent_id TEXT,
  created_at TEXT NOT NULL
);

-- 用户：只存密码的哈希值（scrypt），不存密码本身。
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  account TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  dept_id TEXT,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  last_active_at TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  created_at TEXT NOT NULL
);

-- 登录会话：浏览器的 Cookie 里是随机令牌，这里只存令牌的哈希，库泄露了也没法直接冒用。
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- 应用的不可变版本：每次发布复制一份草稿配置，之后再也不改。
CREATE TABLE IF NOT EXISTS app_versions (
  id TEXT PRIMARY KEY,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  config TEXT NOT NULL,
  eval_summary TEXT NOT NULL DEFAULT '',
  published_by TEXT,
  published_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(app_id, version_no)
);

-- 应用的可见范围：subject_type 是 all（全员）/ dept（部门）/ user（个人）。
CREATE TABLE IF NOT EXISTS app_visibility (
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (app_id, subject_type, subject_id)
);

-- 知识库协作者：perm 是 edit（可编辑）/ read（只读）/ app（仅通过应用使用）。
CREATE TABLE IF NOT EXISTS kb_members (
  kb_id TEXT NOT NULL REFERENCES knowledge_bases(id) ON DELETE CASCADE,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL DEFAULT '',
  perm TEXT NOT NULL,
  PRIMARY KEY (kb_id, subject_type, subject_id)
);

CREATE TABLE IF NOT EXISTS app_favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_id TEXT NOT NULL REFERENCES apps(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, app_id)
);

-- 审计日志：谁、什么时候、对什么对象、做了什么。只增不改。
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  target_name TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_versions_app ON app_versions(app_id, version_no);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
"""
