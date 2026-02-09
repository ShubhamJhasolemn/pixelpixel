import type { LoaderFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, Link } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConfig, createMetaobjectDefinitions } from "../services/metaobjects.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);

  // Create metaobject definitions on first load (idempotent)
  await createMetaobjectDefinitions(admin);

  // Get current config
  const config = await getOrCreateConfig(admin);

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
  };
};

export default function Dashboard() {
  const { shopDomain, config, enabledPlatforms } = useLoaderData<typeof loader>();

  return (
    <s-page heading="PixelPixel Dashboard">
      <Link to="/app/platforms">
        <s-button slot="primary-action">Configure Platforms</s-button>
      </Link>

      <s-section heading="Welcome to PixelPixel">
        <s-paragraph>
          Your all-in-one tracking solution for Shopify. Configure your ad platforms,
          set up consent management, and monitor your tracking health.
        </s-paragraph>
      </s-section>

      <s-section heading="Quick Stats">
        <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued">
          <s-paragraph>
            <strong>{enabledPlatforms}</strong> Platforms Active |{" "}
            Server-Side: <strong>{config.server_side_enabled ? "On" : "Off"}</strong>
          </s-paragraph>
        </s-box>
      </s-section>

      <s-section heading="Get Started">
        <s-stack direction="block" gap="base">
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>1. Configure Platforms</s-heading>
            <s-paragraph>
              Add your GA4, Meta, TikTok, Pinterest, and Bing credentials
            </s-paragraph>
            <Link to="/app/platforms">
              <s-button>Configure Platforms</s-button>
            </Link>
          </s-box>

          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>2. Set Up Consent Banner</s-heading>
            <s-paragraph>
              Configure your GDPR/CCPA compliant consent banner
            </s-paragraph>
            <Link to="/app/settings">
              <s-button variant="secondary">Configure Consent</s-button>
            </Link>
          </s-box>

          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>3. Monitor Health</s-heading>
            <s-paragraph>
              Track your data quality and event match rates
            </s-paragraph>
            <s-button variant="secondary" disabled>
              Coming Soon
            </s-button>
          </s-box>
        </s-stack>
      </s-section>

      <s-section slot="aside" heading="Active Platforms">
        <s-unordered-list>
          <s-list-item>
            GA4: {config.ga4_enabled ? "Active" : "Inactive"}
          </s-list-item>
          <s-list-item>
            Meta: {config.meta_enabled ? "Active" : "Inactive"}
          </s-list-item>
          <s-list-item>
            TikTok: {config.tiktok_enabled ? "Active" : "Inactive"}
          </s-list-item>
          <s-list-item>
            Pinterest: {config.pinterest_enabled ? "Active" : "Inactive"}
          </s-list-item>
          <s-list-item>
            Bing: {config.bing_enabled ? "Active" : "Inactive"}
          </s-list-item>
        </s-unordered-list>
      </s-section>

      <s-section slot="aside" heading="Shop Info">
        <s-paragraph>
          Connected Store: {shopDomain}
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
