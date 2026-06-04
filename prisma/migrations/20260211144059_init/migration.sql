-- CreateEnum
CREATE TYPE "EventSource" AS ENUM ('client', 'server');

-- CreateEnum
CREATE TYPE "AttributionModel" AS ENUM ('last_click', 'first_click', 'linear');

-- CreateEnum
CREATE TYPE "MigrationStatus" AS ENUM ('pending', 'importing', 'verifying', 'completed', 'failed');

-- CreateEnum
CREATE TYPE "AlertType" AS ENUM ('match_rate_drop', 'platform_error', 'tracking_broken', 'consent_issue', 'pixel_disabled');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('info', 'warning', 'critical');

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "shop" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "isOnline" BOOLEAN NOT NULL DEFAULT false,
    "scope" TEXT,
    "expires" TIMESTAMP(3),
    "accessToken" TEXT NOT NULL,
    "userId" BIGINT,
    "firstName" TEXT,
    "lastName" TEXT,
    "email" TEXT,
    "accountOwner" BOOLEAN NOT NULL DEFAULT false,
    "locale" TEXT,
    "collaborator" BOOLEAN DEFAULT false,
    "emailVerified" BOOLEAN DEFAULT false,
    "refreshToken" TEXT,
    "refreshTokenExpires" TIMESTAMP(3),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shops" (
    "id" TEXT NOT NULL,
    "shop_domain" TEXT NOT NULL,
    "shop_name" TEXT,
    "shopify_shop_id" BIGINT,
    "scopes" TEXT,
    "plan_name" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "app_embed_active" BOOLEAN NOT NULL DEFAULT false,
    "installed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalled_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tracked_events" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "event_name" TEXT NOT NULL,
    "event_id" TEXT NOT NULL,
    "order_id" TEXT,
    "source" "EventSource" NOT NULL,
    "fired_at" TIMESTAMP(3) NOT NULL,
    "platforms_sent" JSONB,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_term" TEXT,
    "utm_content" TEXT,
    "referrer" TEXT,
    "value" DECIMAL(12,2),
    "currency" TEXT,
    "client_id" TEXT,
    "session_id" TEXT,
    "customer_id" TEXT,
    "consent_analytics" BOOLEAN,
    "consent_marketing" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tracked_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "validation_snapshots" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "snapshot_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "period_start" TIMESTAMP(3) NOT NULL,
    "period_end" TIMESTAMP(3) NOT NULL,
    "shopify_orders" INTEGER NOT NULL DEFAULT 0,
    "tracked_orders" INTEGER NOT NULL DEFAULT 0,
    "client_tracked" INTEGER NOT NULL DEFAULT 0,
    "server_tracked" INTEGER NOT NULL DEFAULT 0,
    "both_tracked" INTEGER NOT NULL DEFAULT 0,
    "match_rate" DECIMAL(5,2) NOT NULL,
    "missing_orders" JSONB,
    "duplicate_events" JSONB,
    "per_platform" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "validation_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribution_daily" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "model" "AttributionModel" NOT NULL DEFAULT 'last_click',
    "channel" TEXT NOT NULL,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "page_views" INTEGER NOT NULL DEFAULT 0,
    "add_to_carts" INTEGER NOT NULL DEFAULT 0,
    "checkouts_started" INTEGER NOT NULL DEFAULT 0,
    "conversions" INTEGER NOT NULL DEFAULT 0,
    "revenue" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attribution_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "migration_log" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "migrated_from" TEXT NOT NULL,
    "detected_config" JSONB,
    "imported_config" JSONB,
    "verification" JSONB,
    "status" "MigrationStatus" NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "migration_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_log" (
    "id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "type" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL DEFAULT 'warning',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "details" JSONB,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "acknowledged_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shops_shop_domain_key" ON "shops"("shop_domain");

-- CreateIndex
CREATE INDEX "idx_events_shop_time" ON "tracked_events"("shop_id", "fired_at" DESC);

-- CreateIndex
CREATE INDEX "idx_events_dedup" ON "tracked_events"("event_id");

-- CreateIndex
CREATE INDEX "idx_events_order" ON "tracked_events"("shop_id", "order_id");

-- CreateIndex
CREATE INDEX "idx_validation_shop_time" ON "validation_snapshots"("shop_id", "snapshot_at" DESC);

-- CreateIndex
CREATE INDEX "idx_attr_shop_date" ON "attribution_daily"("shop_id", "date" DESC);

-- CreateIndex
CREATE INDEX "idx_attr_channel" ON "attribution_daily"("shop_id", "channel", "date" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "attribution_daily_shop_id_date_channel_utm_source_utm_mediu_key" ON "attribution_daily"("shop_id", "date", "channel", "utm_source", "utm_medium", "utm_campaign", "model");

-- CreateIndex
CREATE INDEX "idx_migration_shop" ON "migration_log"("shop_id");

-- CreateIndex
CREATE INDEX "idx_alerts_shop_time" ON "alert_log"("shop_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "tracked_events" ADD CONSTRAINT "tracked_events_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "validation_snapshots" ADD CONSTRAINT "validation_snapshots_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attribution_daily" ADD CONSTRAINT "attribution_daily_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "migration_log" ADD CONSTRAINT "migration_log_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_log" ADD CONSTRAINT "alert_log_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
