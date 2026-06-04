import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConfig, updateConfig, type PixelPixelConfig } from "../services/metaobjects.server";
import { syncWebPixelSettings, buildWebPixelSettings } from "../services/webpixel.server";
import { TRACKING_EVENTS, DEFAULT_EVENTS } from "../constants";
import { useState, useEffect } from "react";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const config = await getOrCreateConfig(admin);
  return { config };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const errors: string[] = [];
  const updates: Partial<PixelPixelConfig> = {};

  // Process text fields
  const textFields = [
    "ga4_measurement_id", "ga4_api_secret",
    "meta_pixel_id", "meta_access_token",
    "tiktok_pixel_id", "tiktok_access_token",
    "pinterest_tag_id", "pinterest_access_token",
    "bing_uet_tag_id",
    "gtm_container_id",
  ];

  for (const field of textFields) {
    const value = formData.get(field);
    if (value !== null) {
      (updates as Record<string, string>)[field] = value as string;
    }
  }

  // Process boolean fields - checkboxes send "on" when checked, nothing when unchecked
  const boolFields = [
    "ga4_enabled", "meta_enabled", "tiktok_enabled",
    "pinterest_enabled", "bing_enabled", "gtm_enabled",
    "server_side_enabled",
  ];

  for (const field of boolFields) {
    const value = formData.get(field);
    (updates as Record<string, boolean>)[field] = value === "on" || value === "true";
  }

  // Process event selections (stored as JSON arrays)
  const platformPrefixes = ["ga4", "meta", "tiktok", "pinterest", "bing"];
  for (const prefix of platformPrefixes) {
    const events = formData.getAll(`${prefix}_events`) as string[];
    // If no events selected, use defaults
    const eventsToSave = events.length > 0 ? events : DEFAULT_EVENTS;
    (updates as Record<string, string>)[`${prefix}_events`] = JSON.stringify(eventsToSave);
  }

  // Validation: if platform is enabled, require ID (only for enabled platforms)
  if (updates.ga4_enabled && !updates.ga4_measurement_id) {
    errors.push("GA4 Measurement ID is required when GA4 is enabled");
  }
  if (updates.meta_enabled && !updates.meta_pixel_id) {
    errors.push("Meta Pixel ID is required when Meta is enabled");
  }
  if (updates.tiktok_enabled && !updates.tiktok_pixel_id) {
    errors.push("TikTok Pixel ID is required when TikTok is enabled");
  }
  if (updates.pinterest_enabled && !updates.pinterest_tag_id) {
    errors.push("Pinterest Tag ID is required when Pinterest is enabled");
  }
  if (updates.bing_enabled && !updates.bing_uet_tag_id) {
    errors.push("Bing UET Tag ID is required when Bing is enabled");
  }
  if (updates.gtm_enabled && !updates.gtm_container_id) {
    errors.push("GTM Container ID is required when GTM is enabled");
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  try {
    const result = await updateConfig(admin, updates);

    if (!result.success) {
      return {
        success: false,
        errors: result.errors,
      };
    }

    // Sync settings to Web Pixel
    const webPixelSettings = buildWebPixelSettings({
      ga4_enabled: updates.ga4_enabled,
      ga4_measurement_id: updates.ga4_measurement_id as string,
      meta_enabled: updates.meta_enabled,
      meta_pixel_id: updates.meta_pixel_id as string,
      tiktok_enabled: updates.tiktok_enabled,
      tiktok_pixel_id: updates.tiktok_pixel_id as string,
      pinterest_enabled: updates.pinterest_enabled,
      pinterest_tag_id: updates.pinterest_tag_id as string,
      bing_enabled: updates.bing_enabled,
      bing_uet_tag_id: updates.bing_uet_tag_id as string,
    });

    const pixelResult = await syncWebPixelSettings(admin, webPixelSettings);

    if (!pixelResult.success) {
      return {
        success: true,
        errors: [],
        warning: `Configuration saved, but Web Pixel sync failed: ${pixelResult.errors.join(", ")}`,
      };
    }

    return {
      success: true,
      errors: [],
    };
  } catch (error) {
    console.error("Error saving config:", error);
    return {
      success: false,
      errors: [error instanceof Error ? error.message : "Failed to save configuration"],
    };
  }
};

// Parse events from JSON string
function parseEvents(eventsJson: string | undefined): string[] {
  if (!eventsJson) return DEFAULT_EVENTS;
  try {
    const parsed = JSON.parse(eventsJson);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_EVENTS;
  } catch {
    return DEFAULT_EVENTS;
  }
}

// Styles for form elements
const checkboxContainerStyles: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  marginBottom: "8px",
};

const inputStyles: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: "14px",
  border: "1px solid #c4cdd5",
  borderRadius: "4px",
  marginTop: "4px",
};

const labelStyles: React.CSSProperties = {
  display: "block",
  fontSize: "14px",
  fontWeight: 500,
  marginBottom: "4px",
};

const sectionBoxStyles: React.CSSProperties = {
  padding: "16px",
  border: "1px solid #e1e3e5",
  borderRadius: "8px",
  marginBottom: "16px",
  backgroundColor: "#fafbfb",
};

const eventsBoxStyles: React.CSSProperties = {
  padding: "12px",
  border: "1px solid #e1e3e5",
  borderRadius: "4px",
  marginTop: "12px",
  backgroundColor: "#f6f6f7",
};

// Platform section component using native HTML elements
function PlatformSection({
  title,
  prefix,
  config,
  idField,
  idLabel,
  idPlaceholder,
  secretField,
  secretLabel,
  secretPlaceholder,
  showEvents = true,
}: {
  title: string;
  prefix: string;
  config: PixelPixelConfig;
  idField: string;
  idLabel: string;
  idPlaceholder: string;
  secretField?: string;
  secretLabel?: string;
  secretPlaceholder?: string;
  showEvents?: boolean;
}) {
  const enabledField = `${prefix}_enabled` as keyof PixelPixelConfig;
  const eventsField = `${prefix}_events` as keyof PixelPixelConfig;
  const idValue = config[idField as keyof PixelPixelConfig] as string | undefined;
  const secretValue = secretField ? config[secretField as keyof PixelPixelConfig] as string | undefined : undefined;

  const [isEnabled, setIsEnabled] = useState(config[enabledField] as boolean);
  const [selectedEvents, setSelectedEvents] = useState<string[]>(
    parseEvents(config[eventsField] as string | undefined)
  );

  useEffect(() => {
    setIsEnabled(config[enabledField] as boolean);
    setSelectedEvents(parseEvents(config[eventsField] as string | undefined));
  }, [config, enabledField, eventsField]);

  return (
    <div style={sectionBoxStyles}>
      <h3 style={{ margin: "0 0 12px 0", fontSize: "16px", fontWeight: 600 }}>{title}</h3>

      <div style={checkboxContainerStyles}>
        <input
          type="checkbox"
          id={enabledField}
          name={enabledField}
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
          style={{ width: "18px", height: "18px" }}
        />
        <label htmlFor={enabledField} style={{ fontSize: "14px", cursor: "pointer" }}>
          Enable {title}
        </label>
      </div>

      <div style={{ marginBottom: "12px" }}>
        <label style={labelStyles}>{idLabel}</label>
        <input
          type="text"
          name={idField}
          defaultValue={idValue || ""}
          placeholder={idPlaceholder}
          style={inputStyles}
        />
      </div>

      {secretField && (
        <div style={{ marginBottom: "12px" }}>
          <label style={labelStyles}>{secretLabel}</label>
          <input
            type="text"
            name={secretField}
            defaultValue={secretValue || ""}
            placeholder={secretPlaceholder}
            style={inputStyles}
          />
        </div>
      )}

      {showEvents && isEnabled && (
        <div style={eventsBoxStyles}>
          <div style={{ fontWeight: 600, marginBottom: "8px" }}>Events to Track</div>
          <div style={{ fontSize: "13px", color: "#6d7175", marginBottom: "8px" }}>
            Select which events to send to {title}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
            {TRACKING_EVENTS.map((event) => (
              <div key={event.value} style={checkboxContainerStyles}>
                <input
                  type="checkbox"
                  id={`${prefix}_${event.value}`}
                  name={`${prefix}_events`}
                  value={event.value}
                  checked={selectedEvents.includes(event.value)}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedEvents([...selectedEvents, event.value]);
                    } else {
                      setSelectedEvents(selectedEvents.filter(ev => ev !== event.value));
                    }
                  }}
                  style={{ width: "16px", height: "16px" }}
                />
                <label htmlFor={`${prefix}_${event.value}`} style={{ fontSize: "13px", cursor: "pointer" }}>
                  {event.label}
                </label>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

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
          if (form) {
            form.requestSubmit();
          }
        }}
        {...(isSubmitting ? { loading: true } : {})}
      >
        {isSubmitting ? "Saving..." : "Save Changes"}
      </s-button>

      {fetcher.data?.success === false && fetcher.data?.errors?.length > 0 && (
        <s-banner tone="critical">
          <s-unordered-list>
            {fetcher.data.errors.map((error: string, i: number) => (
              <s-list-item key={i}>{error}</s-list-item>
            ))}
          </s-unordered-list>
        </s-banner>
      )}

      {fetcher.data?.success === true && !fetcher.data?.warning && (
        <s-banner tone="success">
          Configuration saved successfully!
        </s-banner>
      )}

      {fetcher.data?.success === true && fetcher.data?.warning && (
        <s-banner tone="warning">
          {fetcher.data.warning}
        </s-banner>
      )}

      <s-section heading="Configure Your Tracking Platforms">
        <s-paragraph>
          Enable the platforms you want to track and enter their credentials.
          You only need to configure the platforms you use.
        </s-paragraph>
      </s-section>

      <fetcher.Form method="post" id="platforms-form">
        <PlatformSection
          title="Google Analytics 4"
          prefix="ga4"
          config={config}
          idField="ga4_measurement_id"
          idLabel="Measurement ID"
          idPlaceholder="G-XXXXXXXXXX"
          secretField="ga4_api_secret"
          secretLabel="API Secret (for server-side tracking)"
          secretPlaceholder="Your GA4 Measurement Protocol API Secret"
        />

        <PlatformSection
          title="Meta (Facebook) Pixel"
          prefix="meta"
          config={config}
          idField="meta_pixel_id"
          idLabel="Pixel ID"
          idPlaceholder="Your Meta Pixel ID"
          secretField="meta_access_token"
          secretLabel="Conversions API Access Token (optional)"
          secretPlaceholder="Your CAPI Access Token"
        />

        <PlatformSection
          title="TikTok Pixel"
          prefix="tiktok"
          config={config}
          idField="tiktok_pixel_id"
          idLabel="Pixel ID"
          idPlaceholder="Your TikTok Pixel ID"
          secretField="tiktok_access_token"
          secretLabel="Events API Access Token (optional)"
          secretPlaceholder="Your TikTok Events API Token"
        />

        <PlatformSection
          title="Pinterest Tag"
          prefix="pinterest"
          config={config}
          idField="pinterest_tag_id"
          idLabel="Tag ID"
          idPlaceholder="Your Pinterest Tag ID"
          secretField="pinterest_access_token"
          secretLabel="Conversions API Access Token (optional)"
          secretPlaceholder="Your Pinterest CAPI Token"
        />

        <PlatformSection
          title="Bing UET"
          prefix="bing"
          config={config}
          idField="bing_uet_tag_id"
          idLabel="UET Tag ID"
          idPlaceholder="Your Bing UET Tag ID"
          showEvents={true}
        />

        {/* Google Tag Manager */}
        <div style={sectionBoxStyles}>
          <h3 style={{ margin: "0 0 12px 0", fontSize: "16px", fontWeight: 600 }}>Google Tag Manager</h3>

          <div style={checkboxContainerStyles}>
            <input
              type="checkbox"
              id="gtm_enabled"
              name="gtm_enabled"
              defaultChecked={config.gtm_enabled}
              style={{ width: "18px", height: "18px" }}
            />
            <label htmlFor="gtm_enabled" style={{ fontSize: "14px", cursor: "pointer" }}>
              Enable GTM
            </label>
          </div>

          <div style={{ marginBottom: "12px" }}>
            <label style={labelStyles}>Container ID</label>
            <input
              type="text"
              name="gtm_container_id"
              defaultValue={config.gtm_container_id || ""}
              placeholder="GTM-XXXXXXX"
              style={inputStyles}
            />
          </div>

          <p style={{ fontSize: "13px", color: "#6d7175", margin: 0 }}>
            GTM receives all events via the dataLayer. Configure event forwarding in your GTM container.
          </p>
        </div>

        {/* Server-Side Tracking */}
        <div style={sectionBoxStyles}>
          <h3 style={{ margin: "0 0 12px 0", fontSize: "16px", fontWeight: 600 }}>Server-Side Tracking</h3>

          <div style={checkboxContainerStyles}>
            <input
              type="checkbox"
              id="server_side_enabled"
              name="server_side_enabled"
              defaultChecked={config.server_side_enabled}
              style={{ width: "18px", height: "18px" }}
            />
            <label htmlFor="server_side_enabled" style={{ fontSize: "14px", cursor: "pointer" }}>
              Enable Server-Side Event Forwarding
            </label>
          </div>

          <p style={{ fontSize: "13px", color: "#6d7175", margin: "0 0 8px 0" }}>
            When enabled, purchase events will be sent server-side via webhooks for improved accuracy.
          </p>

          <div style={{ padding: "8px 12px", backgroundColor: "#eaf5fe", borderRadius: "4px", fontSize: "13px" }}>
            <strong>Note:</strong> Server-side tracking requires valid API secrets/tokens for each platform.
            Events are deduplicated automatically using event IDs.
          </div>
        </div>
      </fetcher.Form>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
