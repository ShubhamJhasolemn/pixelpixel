import { createClient, type Client, type ResultSet } from "@libsql/client";

// Singleton client instance
let client: Client | null = null;

function getClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;

    if (!url) {
      throw new Error("TURSO_DATABASE_URL environment variable is not set");
    }

    client = createClient({
      url,
      authToken,
    });
  }
  return client;
}

// Types
export interface TrackedEvent {
  id?: number;
  shop_domain: string;
  event_name: string;
  event_id: string;
  order_id?: string;
  order_number?: string;
  timestamp?: string;
  source: "client" | "server";
  platforms_sent?: Record<string, number>;
  attribution?: Record<string, string>;
  value?: number;
  currency?: string;
  customer_id?: string;
}

export interface ValidationSnapshot {
  id?: number;
  shop_domain: string;
  snapshot_time?: string;
  period_start: string;
  period_end: string;
  shopify_orders: number;
  tracked_orders: number;
  match_rate: number;
  missing_orders?: string[];
  duplicate_events: number;
  platform_breakdown?: Record<string, { sent: number; success: number }>;
}

export interface AttributionDaily {
  id?: number;
  shop_domain: string;
  date: string;
  channel: string;
  source?: string;
  medium?: string;
  campaign?: string;
  sessions: number;
  conversions: number;
  revenue: number;
  model_type: "last_click" | "first_click" | "linear" | "time_decay";
}

export interface AlertLog {
  id?: number;
  shop_domain: string;
  alert_type: string;
  severity: "info" | "warning" | "critical";
  message: string;
  metadata?: Record<string, unknown>;
  acknowledged?: boolean;
}

// Tracked Events queries
export async function insertTrackedEvent(event: TrackedEvent): Promise<ResultSet> {
  const db = getClient();
  return db.execute({
    sql: `INSERT INTO tracked_events
          (shop_domain, event_name, event_id, order_id, order_number, source, platforms_sent, attribution, value, currency, customer_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (shop_domain, event_id, source) DO UPDATE SET
          platforms_sent = excluded.platforms_sent,
          timestamp = datetime('now')`,
    args: [
      event.shop_domain,
      event.event_name,
      event.event_id,
      event.order_id ?? null,
      event.order_number ?? null,
      event.source,
      event.platforms_sent ? JSON.stringify(event.platforms_sent) : null,
      event.attribution ? JSON.stringify(event.attribution) : null,
      event.value ?? null,
      event.currency ?? "USD",
      event.customer_id ?? null,
    ],
  });
}

export async function getTrackedEventsByShop(
  shopDomain: string,
  limit = 100,
  offset = 0
): Promise<TrackedEvent[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM tracked_events WHERE shop_domain = ? ORDER BY timestamp DESC LIMIT ? OFFSET ?`,
    args: [shopDomain, limit, offset],
  });
  return result.rows.map(parseTrackedEventRow);
}

export async function getTrackedEventsByOrder(
  shopDomain: string,
  orderId: string
): Promise<TrackedEvent[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM tracked_events WHERE shop_domain = ? AND order_id = ? ORDER BY timestamp DESC`,
    args: [shopDomain, orderId],
  });
  return result.rows.map(parseTrackedEventRow);
}

export async function getTrackedEventsInRange(
  shopDomain: string,
  startTime: string,
  endTime: string
): Promise<TrackedEvent[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM tracked_events WHERE shop_domain = ? AND timestamp BETWEEN ? AND ? ORDER BY timestamp DESC`,
    args: [shopDomain, startTime, endTime],
  });
  return result.rows.map(parseTrackedEventRow);
}

function parseTrackedEventRow(row: Record<string, unknown>): TrackedEvent {
  return {
    id: row.id as number,
    shop_domain: row.shop_domain as string,
    event_name: row.event_name as string,
    event_id: row.event_id as string,
    order_id: row.order_id as string | undefined,
    order_number: row.order_number as string | undefined,
    timestamp: row.timestamp as string,
    source: row.source as "client" | "server",
    platforms_sent: row.platforms_sent ? JSON.parse(row.platforms_sent as string) : undefined,
    attribution: row.attribution ? JSON.parse(row.attribution as string) : undefined,
    value: row.value as number | undefined,
    currency: row.currency as string | undefined,
    customer_id: row.customer_id as string | undefined,
  };
}

// Validation Snapshots queries
export async function insertValidationSnapshot(snapshot: ValidationSnapshot): Promise<ResultSet> {
  const db = getClient();
  return db.execute({
    sql: `INSERT INTO validation_snapshots
          (shop_domain, period_start, period_end, shopify_orders, tracked_orders, match_rate, missing_orders, duplicate_events, platform_breakdown)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      snapshot.shop_domain,
      snapshot.period_start,
      snapshot.period_end,
      snapshot.shopify_orders,
      snapshot.tracked_orders,
      snapshot.match_rate,
      snapshot.missing_orders ? JSON.stringify(snapshot.missing_orders) : null,
      snapshot.duplicate_events,
      snapshot.platform_breakdown ? JSON.stringify(snapshot.platform_breakdown) : null,
    ],
  });
}

export async function getLatestValidationSnapshot(shopDomain: string): Promise<ValidationSnapshot | null> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM validation_snapshots WHERE shop_domain = ? ORDER BY snapshot_time DESC LIMIT 1`,
    args: [shopDomain],
  });
  if (result.rows.length === 0) return null;
  return parseValidationSnapshotRow(result.rows[0]);
}

export async function getValidationSnapshots(
  shopDomain: string,
  limit = 30
): Promise<ValidationSnapshot[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM validation_snapshots WHERE shop_domain = ? ORDER BY snapshot_time DESC LIMIT ?`,
    args: [shopDomain, limit],
  });
  return result.rows.map(parseValidationSnapshotRow);
}

function parseValidationSnapshotRow(row: Record<string, unknown>): ValidationSnapshot {
  return {
    id: row.id as number,
    shop_domain: row.shop_domain as string,
    snapshot_time: row.snapshot_time as string,
    period_start: row.period_start as string,
    period_end: row.period_end as string,
    shopify_orders: row.shopify_orders as number,
    tracked_orders: row.tracked_orders as number,
    match_rate: row.match_rate as number,
    missing_orders: row.missing_orders ? JSON.parse(row.missing_orders as string) : undefined,
    duplicate_events: row.duplicate_events as number,
    platform_breakdown: row.platform_breakdown ? JSON.parse(row.platform_breakdown as string) : undefined,
  };
}

// Attribution Daily queries
export async function upsertAttributionDaily(attribution: AttributionDaily): Promise<ResultSet> {
  const db = getClient();
  return db.execute({
    sql: `INSERT INTO attribution_daily
          (shop_domain, date, channel, source, medium, campaign, sessions, conversions, revenue, model_type)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (shop_domain, date, channel, source, medium, campaign, model_type) DO UPDATE SET
          sessions = sessions + excluded.sessions,
          conversions = conversions + excluded.conversions,
          revenue = revenue + excluded.revenue`,
    args: [
      attribution.shop_domain,
      attribution.date,
      attribution.channel,
      attribution.source ?? null,
      attribution.medium ?? null,
      attribution.campaign ?? null,
      attribution.sessions,
      attribution.conversions,
      attribution.revenue,
      attribution.model_type,
    ],
  });
}

export async function getAttributionByDateRange(
  shopDomain: string,
  startDate: string,
  endDate: string,
  modelType: AttributionDaily["model_type"] = "last_click"
): Promise<AttributionDaily[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM attribution_daily
          WHERE shop_domain = ? AND date BETWEEN ? AND ? AND model_type = ?
          ORDER BY date DESC, revenue DESC`,
    args: [shopDomain, startDate, endDate, modelType],
  });
  return result.rows.map(parseAttributionDailyRow);
}

function parseAttributionDailyRow(row: Record<string, unknown>): AttributionDaily {
  return {
    id: row.id as number,
    shop_domain: row.shop_domain as string,
    date: row.date as string,
    channel: row.channel as string,
    source: row.source as string | undefined,
    medium: row.medium as string | undefined,
    campaign: row.campaign as string | undefined,
    sessions: row.sessions as number,
    conversions: row.conversions as number,
    revenue: row.revenue as number,
    model_type: row.model_type as AttributionDaily["model_type"],
  };
}

// Alert Log queries
export async function insertAlert(alert: AlertLog): Promise<ResultSet> {
  const db = getClient();
  return db.execute({
    sql: `INSERT INTO alert_log (shop_domain, alert_type, severity, message, metadata)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      alert.shop_domain,
      alert.alert_type,
      alert.severity,
      alert.message,
      alert.metadata ? JSON.stringify(alert.metadata) : null,
    ],
  });
}

export async function getUnacknowledgedAlerts(shopDomain: string): Promise<AlertLog[]> {
  const db = getClient();
  const result = await db.execute({
    sql: `SELECT * FROM alert_log WHERE shop_domain = ? AND acknowledged = 0 ORDER BY created_at DESC`,
    args: [shopDomain],
  });
  return result.rows.map(parseAlertLogRow);
}

export async function acknowledgeAlert(alertId: number): Promise<ResultSet> {
  const db = getClient();
  return db.execute({
    sql: `UPDATE alert_log SET acknowledged = 1, acknowledged_at = datetime('now') WHERE id = ?`,
    args: [alertId],
  });
}

function parseAlertLogRow(row: Record<string, unknown>): AlertLog {
  return {
    id: row.id as number,
    shop_domain: row.shop_domain as string,
    alert_type: row.alert_type as string,
    severity: row.severity as AlertLog["severity"],
    message: row.message as string,
    metadata: row.metadata ? JSON.parse(row.metadata as string) : undefined,
    acknowledged: Boolean(row.acknowledged),
  };
}

// Health check
export async function healthCheck(): Promise<boolean> {
  try {
    const db = getClient();
    await db.execute("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
