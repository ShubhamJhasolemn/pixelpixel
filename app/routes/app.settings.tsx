import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { getOrCreateConsent } from "../services/metaobjects.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const consent = await getOrCreateConsent(admin);
  return { consent, shopDomain: session.shop };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  // Consent update will be fully implemented in a later phase
  return {
    success: true,
    message: "Settings saved (full consent configuration coming in Phase 1)",
  };
};

export default function Settings() {
  const { consent, shopDomain } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const isSubmitting = fetcher.state === "submitting";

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

      {fetcher.data?.success && (
        <s-banner tone="success">
          {fetcher.data.message}
        </s-banner>
      )}

      <fetcher.Form method="post" id="settings-form">
        {/* Consent Banner Settings */}
        <s-section heading="Consent Banner">
          <s-stack direction="block" gap="base">
            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="banner_enabled"
                defaultChecked={consent.banner_enabled}
              />
              Enable Consent Banner
            </label>

            <s-select
              label="Banner Position"
              name="banner_position"
              value={consent.banner_position}
            >
              <option value="bottom">Bottom</option>
              <option value="top">Top</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="bottom-right">Bottom Right</option>
            </s-select>

            <s-select
              label="Banner Style"
              name="banner_style"
              value={consent.banner_style}
            >
              <option value="bar">Bar</option>
              <option value="modal">Modal</option>
              <option value="popup">Popup</option>
            </s-select>

            <s-text-field
              label="Accept Button Text"
              name="accept_button_text"
              defaultValue={consent.accept_button_text}
            />

            <s-text-field
              label="Decline Button Text"
              name="decline_button_text"
              defaultValue={consent.decline_button_text}
            />

            <s-text-field
              label="Privacy Policy URL"
              name="privacy_policy_url"
              defaultValue={consent.privacy_policy_url || ""}
              placeholder="https://yourstore.com/privacy-policy"
            />
          </s-stack>
        </s-section>

        {/* Geo Targeting */}
        <s-section heading="Geo Targeting">
          <s-stack direction="block" gap="base">
            <s-select
              label="Show Banner To"
              name="geo_targeting"
              value={consent.geo_targeting}
            >
              <option value="global">All Visitors (Global)</option>
              <option value="eu_only">EU Visitors Only (GDPR)</option>
              <option value="california">California Visitors Only (CCPA)</option>
              <option value="eu_california">EU + California</option>
            </s-select>

            <s-select
              label="Default Consent State"
              name="default_consent"
              value={consent.default_consent}
            >
              <option value="denied">Denied (Opt-In Required)</option>
              <option value="granted">Granted (Opt-Out Model)</option>
            </s-select>

            <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <input
                type="checkbox"
                name="show_preferences"
                defaultChecked={consent.show_preferences}
              />
              Show Preferences Button (allows granular consent)
            </label>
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
