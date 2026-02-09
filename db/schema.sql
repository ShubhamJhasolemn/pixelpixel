-- PixelPixel Turso Database Schema
-- Run this against your Turso database to initialize tables

-- Tracked Events: Every event we fire or receive
CREATE TABLE IF NOT EXISTS tracked_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_domain TEXT NOT NULL,
  event_name TEXT NOT NULL,
  event_id TEXT NOT NULL,
  order_id TEXT,
  order_number TEXT,
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  source TEXT NOT NULL CHECK (source IN ('client', 'server')),
  platforms_sent TEXT, -- JSON: {"ga4": 204, "meta": 200, "tiktok": 200}
  attribution TEXT, -- JSON: {"source": "google", "medium": "cpc", "campaign": "summer"}
  value REAL,
  currency TEXT DEFAULT 'USD',
  customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_tracked_events_shop ON tracked_events(shop_domain);
CREATE INDEX IF NOT EXISTS idx_tracked_events_order ON tracked_events(order_id);
CREATE INDEX IF NOT EXISTS idx_tracked_events_timestamp ON tracked_events(timestamp);
CREATE INDEX IF NOT EXISTS idx_tracked_events_shop_timestamp ON tracked_events(shop_domain, timestamp);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tracked_events_dedupe ON tracked_events(shop_domain, event_id, source);

-- Validation Snapshots: 6-hourly health checks
CREATE TABLE IF NOT EXISTS validation_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_domain TEXT NOT NULL,
  snapshot_time TEXT NOT NULL DEFAULT (datetime('now')),
  period_start TEXT NOT NULL,
  period_end TEXT NOT NULL,
  shopify_orders INTEGER NOT NULL DEFAULT 0,
  tracked_orders INTEGER NOT NULL DEFAULT 0,
  match_rate REAL NOT NULL DEFAULT 0,
  missing_orders TEXT, -- JSON array of order IDs
  duplicate_events INTEGER NOT NULL DEFAULT 0,
  platform_breakdown TEXT, -- JSON: {"ga4": {"sent": 100, "success": 98}, ...}
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_validation_shop ON validation_snapshots(shop_domain);
CREATE INDEX IF NOT EXISTS idx_validation_time ON validation_snapshots(snapshot_time);

-- Attribution Daily: Aggregated attribution data
CREATE TABLE IF NOT EXISTS attribution_daily (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_domain TEXT NOT NULL,
  date TEXT NOT NULL,
  channel TEXT NOT NULL,
  source TEXT,
  medium TEXT,
  campaign TEXT,
  sessions INTEGER NOT NULL DEFAULT 0,
  conversions INTEGER NOT NULL DEFAULT 0,
  revenue REAL NOT NULL DEFAULT 0,
  model_type TEXT NOT NULL CHECK (model_type IN ('last_click', 'first_click', 'linear', 'time_decay')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_attribution_shop_date ON attribution_daily(shop_domain, date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_attribution_unique ON attribution_daily(shop_domain, date, channel, source, medium, campaign, model_type);

-- Migration Log: Track migrations from other apps
CREATE TABLE IF NOT EXISTS migration_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_domain TEXT NOT NULL,
  source_app TEXT NOT NULL,
  migration_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
  items_migrated INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_migration_shop ON migration_log(shop_domain);

-- Alert Log: Health alerts sent to merchants
CREATE TABLE IF NOT EXISTS alert_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_domain TEXT NOT NULL,
  alert_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  message TEXT NOT NULL,
  metadata TEXT, -- JSON with additional context
  acknowledged INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  acknowledged_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_alert_shop ON alert_log(shop_domain);
CREATE INDEX IF NOT EXISTS idx_alert_created ON alert_log(created_at);
