"""工具与 Agent（M4）新增的数据表。

和 schema_enterprise.py 一样用 CREATE TABLE IF NOT EXISTS，老数据库启动时自动补上，不动原有数据。
给老表（messages）补字段在 migrate_enterprise.py 里。
"""

TOOLS_SCHEMA = """
-- 密钥库：HTTP 工具要用的 API Key / Token。value 存的是 secret_box 加密后的密文，接口永远不返回明文。
CREATE TABLE IF NOT EXISTS secrets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 工具服务账号（外部凭据池）：对标模型供应商多账号管理，按 tool_key 分组管理多个命名账号。
-- encrypted_values 存 secret_box 加密后的 JSON 密文；masked_preview 仅存脱敏尾号；接口与日志永不返回明文。
CREATE TABLE IF NOT EXISTS tool_credentials (
  id TEXT PRIMARY KEY,
  tool_key TEXT NOT NULL,
  name TEXT NOT NULL,
  encrypted_values TEXT NOT NULL,
  masked_preview TEXT NOT NULL DEFAULT '{}',
  is_default INTEGER NOT NULL DEFAULT 0,
  enabled INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  last_checked_at TEXT,
  last_check_ok INTEGER,
  last_check_msg TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(tool_key, name)
);
CREATE INDEX IF NOT EXISTS idx_tool_credentials_key ON tool_credentials(tool_key);

-- 工具库：kind 是 system（内置工具，代码实现）或 http（用户配置的 HTTP 请求）。
-- key 是给模型看的英文调用名；config 是 JSON，HTTP 工具的鉴权只引用密钥的 id，不存密钥本身。
CREATE TABLE IF NOT EXISTS tools (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  config TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  builtin INTEGER NOT NULL DEFAULT 0,
  owner_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 工具调用记录：只记「谁在什么时候调了哪个工具、成没成功、花了多久」，不记参数和返回内容（可能含隐私）。
CREATE TABLE IF NOT EXISTS tool_calls (
  id TEXT PRIMARY KEY,
  tool_id TEXT NOT NULL,
  app_id TEXT,
  user_id TEXT,
  source TEXT NOT NULL DEFAULT 'agent',
  ok INTEGER NOT NULL DEFAULT 1,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

-- Agent 的一次执行。遇到「需要用户确认」的工具时暂停：把对话进度（state）存下来，等用户点确认后继续。
CREATE TABLE IF NOT EXISTS agent_runs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL,
  app_id TEXT NOT NULL,
  user_id TEXT,
  status TEXT NOT NULL DEFAULT 'waiting',
  state TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 转人工记录：对话转给人工客服时留一条，带上原因和对话摘要，方便人工接手。
CREATE TABLE IF NOT EXISTS handoffs (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_id TEXT,
  app_id TEXT NOT NULL,
  app_name TEXT NOT NULL DEFAULT '',
  user_id TEXT,
  user_name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

-- 对话里上传的临时文件：只存解析出的文字，到期自动清理。
CREATE TABLE IF NOT EXISTS chat_uploads (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  size INTEGER NOT NULL DEFAULT 0,
  chars INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- 演示数据：订单、客户、售后工单（智能客服 Agent 的内置工具读写它们，不依赖任何外部系统）。
CREATE TABLE IF NOT EXISTS demo_customers (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  level TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS demo_orders (
  order_no TEXT PRIMARY KEY,
  phone TEXT NOT NULL,
  product TEXT NOT NULL,
  amount REAL NOT NULL,
  status TEXT NOT NULL,
  carrier TEXT NOT NULL DEFAULT '',
  tracking_no TEXT NOT NULL DEFAULT '',
  ordered_at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS demo_tickets (
  ticket_no TEXT PRIMARY KEY,
  order_no TEXT NOT NULL,
  issue_type TEXT NOT NULL,
  description TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT '待处理',
  created_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tool_calls_tool ON tool_calls(tool_id, created_at);
CREATE INDEX IF NOT EXISTS idx_agent_runs_conv ON agent_runs(conversation_id, status);
CREATE INDEX IF NOT EXISTS idx_handoffs_app ON handoffs(app_id, created_at);
CREATE INDEX IF NOT EXISTS idx_uploads_expires ON chat_uploads(expires_at);
"""
