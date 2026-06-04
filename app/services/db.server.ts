import { PrismaClient, Prisma } from "@prisma/client";

// Prevent multiple instances of Prisma Client in development
declare global {
  var __prisma: PrismaClient | undefined;
}

// Use global prisma instance in development to prevent hot-reload issues
export const prisma = globalThis.__prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
});

if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma;
}

// ═══════════════════════════════════════════════════════════════
// SHOP OPERATIONS
// ═══════════════════════════════════════════════════════════════

export async function getOrCreateShop(shopDomain: string, accessToken?: string) {
  const existing = await prisma.shop.findUnique({
    where: { shopDomain },
  });

  if (existing) {
    // Update if reinstalling
    if (existing.uninstalledAt) {
      return prisma.shop.update({
        where: { shopDomain },
        data: {
          uninstalledAt: null,
          installedAt: new Date(),
        },
      });
    }
    return existing;
  }

  return prisma.shop.create({
    data: {
      shopDomain,
    },
  });
}

export async function getShopByDomain(shopDomain: string) {
  return prisma.shop.findUnique({
    where: { shopDomain },
  });
}

export async function updateShop(shopDomain: string, data: {
  shopName?: string;
  shopifyShopId?: bigint;
  planName?: string;
  timezone?: string;
  currency?: string;
  appEmbedActive?: boolean;
}) {
  return prisma.shop.update({
    where: { shopDomain },
    data,
  });
}

export async function markShopUninstalled(shopDomain: string) {
  return prisma.shop.update({
    where: { shopDomain },
    data: {
      uninstalledAt: new Date(),
    },
  });
}

// ═══════════════════════════════════════════════════════════════
// EVENT LOGGING
// ═══════════════════════════════════════════════════════════════

export type EventSource = "client" | "server";

export interface LogEventParams {
  shopDomain: string;
  eventName: string;
  eventId: string;
  orderId?: string;
  source: EventSource;
  firedAt: Date;
  platformsSent?: Record<string, number>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmTerm?: string;
  utmContent?: string;
  referrer?: string;
  value?: number;
  currency?: string;
  clientId?: string;
  sessionId?: string;
  customerId?: string;
  consentAnalytics?: boolean;
  consentMarketing?: boolean;
}

export async function logEvent(params: LogEventParams) {
  const shop = await getShopByDomain(params.shopDomain);
  if (!shop) {
    console.error(`[DB] Shop not found: ${params.shopDomain}`);
    return null;
  }

  // Check for duplicate
  const existing = await prisma.trackedEvent.findFirst({
    where: { eventId: params.eventId },
  });

  if (existing) {
    console.log(`[DB] Duplicate event: ${params.eventId}`);
    return existing;
  }

  return prisma.trackedEvent.create({
    data: {
      shopId: shop.id,
      eventName: params.eventName,
      eventId: params.eventId,
      orderId: params.orderId,
      source: params.source,
      firedAt: params.firedAt,
      platformsSent: params.platformsSent,
      utmSource: params.utmSource,
      utmMedium: params.utmMedium,
      utmCampaign: params.utmCampaign,
      utmTerm: params.utmTerm,
      utmContent: params.utmContent,
      referrer: params.referrer,
      value: params.value,
      currency: params.currency,
      clientId: params.clientId,
      sessionId: params.sessionId,
      customerId: params.customerId,
      consentAnalytics: params.consentAnalytics,
      consentMarketing: params.consentMarketing,
    },
  });
}

export async function getRecentEvents(shopDomain: string, limit = 50) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return [];

  return prisma.trackedEvent.findMany({
    where: { shopId: shop.id },
    orderBy: { firedAt: "desc" },
    take: limit,
  });
}

export async function getEventsByOrderId(shopDomain: string, orderId: string) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return [];

  return prisma.trackedEvent.findMany({
    where: { shopId: shop.id, orderId },
  });
}

// ═══════════════════════════════════════════════════════════════
// VALIDATION
// ═══════════════════════════════════════════════════════════════

export interface ValidationSnapshotParams {
  shopDomain: string;
  periodStart: Date;
  periodEnd: Date;
  shopifyOrders: number;
  trackedOrders: number;
  clientTracked: number;
  serverTracked: number;
  bothTracked: number;
  matchRate: number;
  missingOrders?: Array<{ orderId: string; orderName: string; createdAt: string }>;
  duplicateEvents?: Array<{ eventId: string; count: number }>;
  perPlatform?: Record<string, { sent: number; ok: number }>;
}

export async function createValidationSnapshot(params: ValidationSnapshotParams) {
  const shop = await getShopByDomain(params.shopDomain);
  if (!shop) {
    console.error(`[DB] Shop not found: ${params.shopDomain}`);
    return null;
  }

  return prisma.validationSnapshot.create({
    data: {
      shopId: shop.id,
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
      shopifyOrders: params.shopifyOrders,
      trackedOrders: params.trackedOrders,
      clientTracked: params.clientTracked,
      serverTracked: params.serverTracked,
      bothTracked: params.bothTracked,
      matchRate: params.matchRate,
      missingOrders: params.missingOrders,
      duplicateEvents: params.duplicateEvents,
      perPlatform: params.perPlatform,
    },
  });
}

export async function getLatestValidation(shopDomain: string) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return null;

  return prisma.validationSnapshot.findFirst({
    where: { shopId: shop.id },
    orderBy: { snapshotAt: "desc" },
  });
}

export async function getValidationHistory(shopDomain: string, days = 30) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return [];

  const since = new Date();
  since.setDate(since.getDate() - days);

  return prisma.validationSnapshot.findMany({
    where: {
      shopId: shop.id,
      snapshotAt: { gte: since },
    },
    orderBy: { snapshotAt: "desc" },
  });
}

// ═══════════════════════════════════════════════════════════════
// ALERTS
// ═══════════════════════════════════════════════════════════════

export type AlertType = "match_rate_drop" | "platform_error" | "tracking_broken" | "consent_issue" | "pixel_disabled";
export type AlertSeverity = "info" | "warning" | "critical";

export interface CreateAlertParams {
  shopDomain: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  details?: Prisma.InputJsonValue;
}

export async function createAlert(params: CreateAlertParams) {
  const shop = await getShopByDomain(params.shopDomain);
  if (!shop) return null;

  return prisma.alertLog.create({
    data: {
      shopId: shop.id,
      type: params.type,
      severity: params.severity,
      title: params.title,
      message: params.message,
      details: params.details ?? Prisma.JsonNull,
    },
  });
}

export async function getUnacknowledgedAlerts(shopDomain: string) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return [];

  return prisma.alertLog.findMany({
    where: { shopId: shop.id, acknowledged: false },
    orderBy: { createdAt: "desc" },
  });
}

export async function acknowledgeAlert(alertId: string) {
  return prisma.alertLog.update({
    where: { id: alertId },
    data: {
      acknowledged: true,
      acknowledgedAt: new Date(),
    },
  });
}

// ═══════════════════════════════════════════════════════════════
// GDPR DATA DELETION
// ═══════════════════════════════════════════════════════════════

export async function deleteCustomerData(shopDomain: string, customerId: string) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return;

  // Delete events with this customer ID
  await prisma.trackedEvent.deleteMany({
    where: {
      shopId: shop.id,
      customerId,
    },
  });

  console.log(`[DB] Deleted data for customer ${customerId} in shop ${shopDomain}`);
}

export async function deleteShopData(shopDomain: string) {
  const shop = await getShopByDomain(shopDomain);
  if (!shop) return;

  // Delete all shop data (cascades to related tables)
  await prisma.shop.delete({
    where: { id: shop.id },
  });

  console.log(`[DB] Deleted all data for shop ${shopDomain}`);
}
