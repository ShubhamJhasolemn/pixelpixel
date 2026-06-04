import type { LoaderFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConfig, getCustomEvents } from "../services/metaobjects.server";
import { getOrCreateShop, getLatestValidation, getUnacknowledgedAlerts } from "../services/db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  // Ensure shop exists in our database
  await getOrCreateShop(session.shop);

  // Get config (single GraphQL call)
  const config = await getOrCreateConfig(admin);

  // Get custom events count (single GraphQL call)
  const customEvents = await getCustomEvents(admin);

  // Get latest validation from DB (fast SQL query)
  const latestValidation = await getLatestValidation(session.shop);

  // Get unacknowledged alerts (fast SQL query)
  const alerts = await getUnacknowledgedAlerts(session.shop);

  // Count enabled platforms
  const enabledPlatforms = [
    config.ga4_enabled,
    config.meta_enabled,
    config.tiktok_enabled,
    config.pinterest_enabled,
    config.bing_enabled,
  ].filter(Boolean).length;

  return {
    shopDomain: session.shop,
    config,
    enabledPlatforms,
    customEventsCount: customEvents.length,
    activeCustomEvents: customEvents.filter(e => e.enabled).length,
    matchRate: latestValidation?.matchRate ? Number(latestValidation.matchRate) : null,
    alertCount: alerts.length,
  };
};

export default function Dashboard() {
  const {
    shopDomain,
    config,
    enabledPlatforms,
    customEventsCount,
    activeCustomEvents,
    matchRate,
    alertCount,
  } = useLoaderData<typeof loader>();

  // Check if any platform is configured
  const hasAnyPlatform = enabledPlatforms > 0;

  return (
    <s-page heading="PixelPixel Dashboard">
      <Link to="/app/platforms">
        <s-button slot="primary-action" variant="primary">Configure Platforms</s-button>
      </Link>

      {/* Alert banner if there are unacknowledged alerts */}
      {alertCount > 0 && (
        <s-banner tone="warning">
          You have {alertCount} unacknowledged alert{alertCount > 1 ? "s" : ""}. Check your tracking health.
        </s-banner>
      )}

      {/* Setup warning if no platforms configured */}
      {!hasAnyPlatform && (
        <s-banner tone="info">
          <strong>Get Started:</strong> Configure at least one tracking platform to start collecting data.
          <Link to="/app/platforms" style={{ marginLeft: "8px" }}>
            Configure Now
          </Link>
        </s-banner>
      )}

      <s-section heading="Quick Stats">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px" }}>
          <StatCard
            label="Platforms Active"
            value={enabledPlatforms}
            status={enabledPlatforms > 0 ? "success" : "warning"}
          />
          <StatCard
            label="Custom Events"
            value={activeCustomEvents}
            subtitle={`${customEventsCount} total`}
          />
          <StatCard
            label="Match Rate"
            value={matchRate !== null ? `${matchRate}%` : "—"}
            status={matchRate !== null ? (matchRate >= 95 ? "success" : matchRate >= 80 ? "warning" : "critical") : undefined}
          />
          <StatCard
            label="Server-Side"
            value={config.server_side_enabled ? "On" : "Off"}
            status={config.server_side_enabled ? "success" : undefined}
          />
        </div>
      </s-section>

      <s-section heading="Get Started">
        <div style={{ display: "grid", gap: "16px" }}>
          <SetupStep
            number={1}
            title="Configure Platforms"
            description="Add your GA4, Meta, TikTok, Pinterest, and Bing credentials."
            href="/app/platforms"
            done={hasAnyPlatform}
          />
          <SetupStep
            number={2}
            title="Enable App Embed"
            description="Enable PixelPixel in your theme's App Embeds for consent banner and custom events."
            href={`https://${shopDomain}/admin/themes/current/editor?context=apps`}
            external
            done={false}
          />
          <SetupStep
            number={3}
            title="Configure Consent Banner"
            description="Set up GDPR/CCPA compliant consent management."
            href="/app/settings"
            done={config.gtm_enabled || false}
          />
          <SetupStep
            number={4}
            title="Create Custom Events"
            description="Track specific user interactions beyond standard e-commerce events."
            href="/app/custom-events"
            done={customEventsCount > 0}
          />
        </div>
      </s-section>

      <s-section slot="aside" heading="Active Platforms">
        <PlatformList config={config} />
      </s-section>

      <s-section slot="aside" heading="Quick Links">
        <s-stack direction="block" gap="base">
          <div style={{ width: '100%' }}>
            <Link to="/app/custom-events" style={{ display: 'block', textDecoration: 'none' }}>
              <s-button variant="secondary">Custom Events ({customEventsCount})</s-button>
            </Link>
          </div>
          <div style={{ width: '100%' }}>
            <Link to="/app/settings" style={{ display: 'block', textDecoration: 'none' }}>
              <s-button variant="secondary">Settings</s-button>
            </Link>
          </div>
        </s-stack>
      </s-section>
    </s-page>
  );
}

// ═══════════════════════════════════════════════════════════════
// COMPONENTS
// ═══════════════════════════════════════════════════════════════

function StatCard({
  label,
  value,
  subtitle,
  status,
}: {
  label: string;
  value: string | number;
  subtitle?: string;
  status?: "success" | "warning" | "critical";
}) {
  const statusColors = {
    success: "#059669",
    warning: "#d97706",
    critical: "#dc2626",
  };

  return (
    <div style={{
      padding: "16px",
      border: "1px solid #e1e3e5",
      borderRadius: "8px",
      backgroundColor: "#fff",
    }}>
      <div style={{ fontSize: "13px", color: "#6d7175", marginBottom: "4px" }}>{label}</div>
      <div style={{
        fontSize: "24px",
        fontWeight: 600,
        color: status ? statusColors[status] : "#000",
      }}>
        {value}
      </div>
      {subtitle && (
        <div style={{ fontSize: "12px", color: "#6d7175", marginTop: "2px" }}>{subtitle}</div>
      )}
    </div>
  );
}

function SetupStep({
  number,
  title,
  description,
  href,
  done,
  external,
}: {
  number: number;
  title: string;
  description: string;
  href: string;
  done?: boolean;
  external?: boolean;
}) {
  const content = (
    <div style={{
      padding: "16px",
      border: "1px solid #e1e3e5",
      borderRadius: "8px",
      backgroundColor: done ? "#f0fdf4" : "#fff",
      display: "flex",
      gap: "16px",
      alignItems: "flex-start",
    }}>
      <div style={{
        width: "28px",
        height: "28px",
        borderRadius: "50%",
        backgroundColor: done ? "#059669" : "#e1e3e5",
        color: done ? "#fff" : "#6d7175",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "14px",
        fontWeight: 600,
        flexShrink: 0,
      }}>
        {done ? "✓" : number}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600, marginBottom: "4px" }}>{title}</div>
        <div style={{ fontSize: "13px", color: "#6d7175" }}>{description}</div>
      </div>
      <div style={{ color: "#6d7175" }}>→</div>
    </div>
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none", color: "inherit" }}>
        {content}
      </a>
    );
  }

  return (
    <Link to={href} style={{ textDecoration: "none", color: "inherit" }}>
      {content}
    </Link>
  );
}

function PlatformList({ config }: { config: { ga4_enabled: boolean; meta_enabled: boolean; tiktok_enabled: boolean; pinterest_enabled: boolean; bing_enabled: boolean; gtm_enabled: boolean } }) {
  const platforms = [
    { name: "GA4", enabled: config.ga4_enabled },
    { name: "Meta", enabled: config.meta_enabled },
    { name: "TikTok", enabled: config.tiktok_enabled },
    { name: "Pinterest", enabled: config.pinterest_enabled },
    { name: "Bing", enabled: config.bing_enabled },
    { name: "GTM", enabled: config.gtm_enabled },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {platforms.map(platform => (
        <div key={platform.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{platform.name}</span>
          <span style={{
            padding: "2px 8px",
            borderRadius: "12px",
            fontSize: "12px",
            fontWeight: 500,
            backgroundColor: platform.enabled ? "#d1fae5" : "#f3f4f6",
            color: platform.enabled ? "#065f46" : "#6b7280",
          }}>
            {platform.enabled ? "Active" : "Inactive"}
          </span>
        </div>
      ))}
    </div>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
