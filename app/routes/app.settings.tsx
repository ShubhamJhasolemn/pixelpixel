import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConsent, updateConsent, type PixelPixelConsent } from "../services/metaobjects.server";
import { useState, useEffect } from "react";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const consent = await getOrCreateConsent(admin);
  return { consent, shopDomain: session.shop };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const errors: string[] = [];

  // Validate required fields
  const acceptText = formData.get("accept_button_text") as string;
  const declineText = formData.get("decline_button_text") as string;

  if (!acceptText?.trim()) {
    errors.push("Accept button text is required");
  }
  if (!declineText?.trim()) {
    errors.push("Decline button text is required");
  }

  if (errors.length > 0) {
    return { success: false, errors };
  }

  const updates: Partial<PixelPixelConsent> = {
    banner_enabled: formData.get("banner_enabled") === "on",
    banner_position: (formData.get("banner_position") as PixelPixelConsent["banner_position"]) || "bottom",
    banner_style: (formData.get("banner_style") as PixelPixelConsent["banner_style"]) || "bar",
    accept_button_text: acceptText,
    decline_button_text: declineText,
    privacy_policy_url: (formData.get("privacy_policy_url") as string) || undefined,
    geo_targeting: (formData.get("geo_targeting") as PixelPixelConsent["geo_targeting"]) || "global",
    default_consent: (formData.get("default_consent") as PixelPixelConsent["default_consent"]) || "denied",
    show_preferences: formData.get("show_preferences") === "on",
  };

  const result = await updateConsent(admin, updates);

  return {
    success: result.success,
    errors: result.errors,
    message: result.success ? "Settings saved successfully!" : undefined,
  };
};

// Inline styles for form elements
const selectStyles: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: "14px",
  border: "1px solid #c4cdd5",
  borderRadius: "4px",
  backgroundColor: "#fff",
};

const labelStyles: React.CSSProperties = {
  display: "block",
  marginBottom: "4px",
  fontSize: "14px",
  fontWeight: 500,
};

export default function Settings() {
  const { consent, shopDomain } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const isSubmitting = fetcher.state === "submitting";

  // Local state for form values
  const [bannerPosition, setBannerPosition] = useState(consent.banner_position);
  const [bannerStyle, setBannerStyle] = useState(consent.banner_style);
  const [geoTargeting, setGeoTargeting] = useState(consent.geo_targeting);
  const [defaultConsent, setDefaultConsent] = useState(consent.default_consent);

  // Reset local state when consent changes
  useEffect(() => {
    setBannerPosition(consent.banner_position);
    setBannerStyle(consent.banner_style);
    setGeoTargeting(consent.geo_targeting);
    setDefaultConsent(consent.default_consent);
  }, [consent]);

  return (
    <s-page heading="Settings">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={() => {
          const form = document.getElementById("settings-form") as HTMLFormElement;
          form?.requestSubmit();
        }}
        {...(isSubmitting ? { loading: true } : {})}
      >
        Save Changes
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

      {fetcher.data?.success === true && (
        <s-banner tone="success">
          {fetcher.data.message}
        </s-banner>
      )}

      <fetcher.Form method="post" id="settings-form">
        {/* Consent Banner Settings */}
        <s-section heading="Consent Banner">
          <s-stack direction="block" gap="base">
            <s-checkbox
              name="banner_enabled"
              defaultChecked={consent.banner_enabled}
              label="Enable Consent Banner"
            />

            <div>
              <label style={labelStyles}>Banner Position</label>
              <select
                name="banner_position"
                value={bannerPosition}
                onChange={(e) => setBannerPosition(e.target.value as PixelPixelConsent["banner_position"])}
                style={selectStyles}
              >
                <option value="bottom">Bottom</option>
                <option value="top">Top</option>
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </div>

            <div>
              <label style={labelStyles}>Banner Style</label>
              <select
                name="banner_style"
                value={bannerStyle}
                onChange={(e) => setBannerStyle(e.target.value as PixelPixelConsent["banner_style"])}
                style={selectStyles}
              >
                <option value="bar">Bar</option>
                <option value="modal">Modal</option>
                <option value="popup">Popup</option>
              </select>
            </div>

            <s-text-field
              label="Accept Button Text"
              name="accept_button_text"
              value={consent.accept_button_text}
              required
            />

            <s-text-field
              label="Decline Button Text"
              name="decline_button_text"
              value={consent.decline_button_text}
              required
            />

            <s-text-field
              label="Privacy Policy URL"
              name="privacy_policy_url"
              value={consent.privacy_policy_url || ""}
              placeholder="https://yourstore.com/privacy-policy"
            />
          </s-stack>
        </s-section>

        {/* Geo Targeting */}
        <s-section heading="Geo Targeting">
          <s-stack direction="block" gap="base">
            <div>
              <label style={labelStyles}>Show Banner To</label>
              <select
                name="geo_targeting"
                value={geoTargeting}
                onChange={(e) => setGeoTargeting(e.target.value as PixelPixelConsent["geo_targeting"])}
                style={selectStyles}
              >
                <option value="global">All Visitors (Global)</option>
                <option value="eu_only">EU Visitors Only (GDPR)</option>
                <option value="california">California Visitors Only (CCPA)</option>
                <option value="eu_california">EU + California</option>
              </select>
            </div>

            <div>
              <label style={labelStyles}>Default Consent State</label>
              <select
                name="default_consent"
                value={defaultConsent}
                onChange={(e) => setDefaultConsent(e.target.value as PixelPixelConsent["default_consent"])}
                style={selectStyles}
              >
                <option value="denied">Denied (Opt-In Required)</option>
                <option value="granted">Granted (Opt-Out Model)</option>
              </select>
            </div>

            <s-checkbox
              name="show_preferences"
              defaultChecked={consent.show_preferences}
              label="Show Preferences Button (allows granular consent)"
            />
          </s-stack>
        </s-section>

        {/* Data Management */}
        <s-section heading="Data Management">
          <s-stack direction="block" gap="base">
            <s-paragraph>
              PixelPixel stores minimal data required for tracking validation.
              All data is stored in accordance with GDPR and CCPA requirements.
            </s-paragraph>

            <s-button variant="secondary" disabled>
              Export Data (Coming Soon)
            </s-button>

            <s-button variant="secondary" disabled>
              Delete All Data (Coming Soon)
            </s-button>
          </s-stack>
        </s-section>
      </fetcher.Form>

      <s-section slot="aside" heading="Shop Details">
        <s-paragraph>
          Connected Store: {shopDomain}
        </s-paragraph>
      </s-section>

      <s-section slot="aside" heading="Need Help?">
        <s-paragraph>
          Check our documentation for setup guides and troubleshooting.
        </s-paragraph>
        <s-link href="https://docs.pixelpixel.app" target="_blank">
          View Documentation
        </s-link>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
