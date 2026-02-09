import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConfig, updateConfig, type PixelPixelConfig } from "../services/metaobjects.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const config = await getOrCreateConfig(admin);
  return { config };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const updates: Partial<PixelPixelConfig> = {};

  // Process form fields
  const fields = [
    "ga4_measurement_id", "ga4_api_secret",
    "meta_pixel_id", "meta_access_token",
    "tiktok_pixel_id", "tiktok_access_token",
    "pinterest_tag_id", "pinterest_access_token",
    "bing_uet_tag_id",
    "gtm_container_id",
  ];

  const boolFields = [
    "ga4_enabled", "meta_enabled", "tiktok_enabled",
    "pinterest_enabled", "bing_enabled", "gtm_enabled",
    "server_side_enabled",
  ];

  for (const field of fields) {
    const value = formData.get(field);
    if (value !== null) {
      (updates as Record<string, string>)[field] = value as string;
    }
  }

  for (const field of boolFields) {
    const value = formData.get(field);
    (updates as Record<string, boolean>)[field] = value === "on";
  }

  const result = await updateConfig(admin, updates);

  return {
    success: result.success,
    errors: result.errors,
  };
};

export default function Platforms() {
  const { config } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const isSubmitting = fetcher.state === "submitting";

  return (
    <s-page heading="Platform Configuration">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={() => {
          const form = document.getElementById("platforms-form") as HTMLFormElement;
          form?.requestSubmit();
        }}
        {...(isSubmitting ? { loading: true } : {})}
      >
        Save Changes
      </s-button>

      {fetcher.data?.success === false && (
        <s-banner tone="critical">
          Failed to save: {fetcher.data.errors.join(", ")}
        </s-banner>
      )}

      {fetcher.data?.success === true && (
        <s-banner tone="success">
          Configuration saved successfully!
        </s-banner>
      )}

      <fetcher.Form method="post" id="platforms-form">
        {/* Google Analytics 4 */}
        <s-section heading="Google Analytics 4">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="ga4_enabled"
                defaultChecked={config.ga4_enabled}
              />
              Enable GA4 Tracking
            </label>

            <s-text-field
              label="Measurement ID"
              name="ga4_measurement_id"
              defaultValue={config.ga4_measurement_id || ""}
              placeholder="G-XXXXXXXXXX"
            />

            <s-text-field
              label="API Secret (for server-side)"
              name="ga4_api_secret"
              defaultValue={config.ga4_api_secret || ""}
              placeholder="Your GA4 Measurement Protocol API Secret"
            />
          </s-stack>
        </s-section>

        {/* Meta Pixel */}
        <s-section heading="Meta (Facebook) Pixel">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="meta_enabled"
                defaultChecked={config.meta_enabled}
              />
              Enable Meta Pixel
            </label>

            <s-text-field
              label="Pixel ID"
              name="meta_pixel_id"
              defaultValue={config.meta_pixel_id || ""}
              placeholder="Your Meta Pixel ID"
            />

            <s-text-field
              label="Conversions API Access Token"
              name="meta_access_token"
              defaultValue={config.meta_access_token || ""}
              placeholder="Your CAPI Access Token"
            />
          </s-stack>
        </s-section>

        {/* TikTok Pixel */}
        <s-section heading="TikTok Pixel">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="tiktok_enabled"
                defaultChecked={config.tiktok_enabled}
              />
              Enable TikTok Pixel
            </label>

            <s-text-field
              label="Pixel ID"
              name="tiktok_pixel_id"
              defaultValue={config.tiktok_pixel_id || ""}
              placeholder="Your TikTok Pixel ID"
            />

            <s-text-field
              label="Events API Access Token"
              name="tiktok_access_token"
              defaultValue={config.tiktok_access_token || ""}
              placeholder="Your TikTok Events API Token"
            />
          </s-stack>
        </s-section>

        {/* Pinterest Tag */}
        <s-section heading="Pinterest Tag">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="pinterest_enabled"
                defaultChecked={config.pinterest_enabled}
              />
              Enable Pinterest Tag
            </label>

            <s-text-field
              label="Tag ID"
              name="pinterest_tag_id"
              defaultValue={config.pinterest_tag_id || ""}
              placeholder="Your Pinterest Tag ID"
            />

            <s-text-field
              label="Conversions API Access Token"
              name="pinterest_access_token"
              defaultValue={config.pinterest_access_token || ""}
              placeholder="Your Pinterest CAPI Token"
            />
          </s-stack>
        </s-section>

        {/* Bing UET */}
        <s-section heading="Bing UET">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="bing_enabled"
                defaultChecked={config.bing_enabled}
              />
              Enable Bing UET
            </label>

            <s-text-field
              label="UET Tag ID"
              name="bing_uet_tag_id"
              defaultValue={config.bing_uet_tag_id || ""}
              placeholder="Your Bing UET Tag ID"
            />
          </s-stack>
        </s-section>

        {/* Google Tag Manager */}
        <s-section heading="Google Tag Manager">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="gtm_enabled"
                defaultChecked={config.gtm_enabled}
              />
              Enable GTM
            </label>

            <s-text-field
              label="Container ID"
              name="gtm_container_id"
              defaultValue={config.gtm_container_id || ""}
              placeholder="GTM-XXXXXXX"
            />
          </s-stack>
        </s-section>

        {/* Server-Side Tracking */}
        <s-section heading="Server-Side Tracking">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="server_side_enabled"
                defaultChecked={config.server_side_enabled}
              />
              Enable Server-Side Event Forwarding
            </label>

            <s-paragraph>
              When enabled, purchase events will be sent server-side via webhooks
              for improved accuracy and deduplication.
            </s-paragraph>
          </s-stack>
        </s-section>
      </fetcher.Form>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
