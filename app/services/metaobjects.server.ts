// Type for the admin GraphQL client
type AdminGraphQL = {
  graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response>;
};

// Metaobject Definition Types
export const METAOBJECT_DEFINITIONS = {
  CONFIG: "$app:pixelpixel_config",
  CONSENT: "$app:pixelpixel_consent",
  CUSTOM_EVENT: "$app:pixelpixel_custom_event",
} as const;

// Config Metaobject Fields
export interface PixelPixelConfig {
  ga4_measurement_id?: string;
  ga4_api_secret?: string;
  meta_pixel_id?: string;
  meta_access_token?: string;
  tiktok_pixel_id?: string;
  tiktok_access_token?: string;
  pinterest_tag_id?: string;
  pinterest_access_token?: string;
  bing_uet_tag_id?: string;
  gtm_container_id?: string;
  ga4_enabled: boolean;
  meta_enabled: boolean;
  tiktok_enabled: boolean;
  pinterest_enabled: boolean;
  bing_enabled: boolean;
  gtm_enabled: boolean;
  server_side_enabled: boolean;
}

// Consent Metaobject Fields
export interface PixelPixelConsent {
  banner_enabled: boolean;
  banner_position: "bottom" | "top" | "bottom-left" | "bottom-right";
  banner_style: "bar" | "modal" | "popup";
  banner_text: string;
  accept_button_text: string;
  decline_button_text: string;
  preferences_button_text: string;
  privacy_policy_url?: string;
  geo_targeting: "global" | "eu_only" | "california" | "eu_california";
  default_consent: "granted" | "denied";
  show_preferences: boolean;
}

// Custom Event Metaobject Fields
export interface PixelPixelCustomEvent {
  event_name: string;
  trigger_type: "click" | "page_view" | "form_submit" | "scroll_depth";
  css_selector?: string;
  url_pattern?: string;
  scroll_percentage?: number;
  platforms: string[]; // ["ga4", "meta", "tiktok"]
  event_params?: Record<string, string>;
  enabled: boolean;
}

// GraphQL Mutations for creating metaobject definitions
const CREATE_CONFIG_DEFINITION = `#graphql
  mutation CreateConfigDefinition {
    metaobjectDefinitionCreate(definition: {
      type: "$app:pixelpixel_config"
      name: "PixelPixel Config"
      description: "Platform credentials and tracking configuration"
      access: {
        admin: MERCHANT_READ_WRITE
        storefront: NONE
      }
      capabilities: {
        publishable: { enabled: false }
      }
      fieldDefinitions: [
        { key: "ga4_measurement_id", name: "GA4 Measurement ID", type: "single_line_text_field" }
        { key: "ga4_api_secret", name: "GA4 API Secret", type: "single_line_text_field" }
        { key: "meta_pixel_id", name: "Meta Pixel ID", type: "single_line_text_field" }
        { key: "meta_access_token", name: "Meta Access Token", type: "single_line_text_field" }
        { key: "tiktok_pixel_id", name: "TikTok Pixel ID", type: "single_line_text_field" }
        { key: "tiktok_access_token", name: "TikTok Access Token", type: "single_line_text_field" }
        { key: "pinterest_tag_id", name: "Pinterest Tag ID", type: "single_line_text_field" }
        { key: "pinterest_access_token", name: "Pinterest Access Token", type: "single_line_text_field" }
        { key: "bing_uet_tag_id", name: "Bing UET Tag ID", type: "single_line_text_field" }
        { key: "gtm_container_id", name: "GTM Container ID", type: "single_line_text_field" }
        { key: "ga4_enabled", name: "GA4 Enabled", type: "boolean" }
        { key: "meta_enabled", name: "Meta Enabled", type: "boolean" }
        { key: "tiktok_enabled", name: "TikTok Enabled", type: "boolean" }
        { key: "pinterest_enabled", name: "Pinterest Enabled", type: "boolean" }
        { key: "bing_enabled", name: "Bing Enabled", type: "boolean" }
        { key: "gtm_enabled", name: "GTM Enabled", type: "boolean" }
        { key: "server_side_enabled", name: "Server-Side Enabled", type: "boolean" }
      ]
    }) {
      metaobjectDefinition {
        id
        type
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const CREATE_CONSENT_DEFINITION = `#graphql
  mutation CreateConsentDefinition {
    metaobjectDefinitionCreate(definition: {
      type: "$app:pixelpixel_consent"
      name: "PixelPixel Consent"
      description: "Consent banner configuration"
      access: {
        admin: MERCHANT_READ_WRITE
        storefront: PUBLIC_READ
      }
      capabilities: {
        publishable: { enabled: true }
      }
      fieldDefinitions: [
        { key: "banner_enabled", name: "Banner Enabled", type: "boolean" }
        { key: "banner_position", name: "Banner Position", type: "single_line_text_field" }
        { key: "banner_style", name: "Banner Style", type: "single_line_text_field" }
        { key: "banner_text", name: "Banner Text", type: "multi_line_text_field" }
        { key: "accept_button_text", name: "Accept Button Text", type: "single_line_text_field" }
        { key: "decline_button_text", name: "Decline Button Text", type: "single_line_text_field" }
        { key: "preferences_button_text", name: "Preferences Button Text", type: "single_line_text_field" }
        { key: "privacy_policy_url", name: "Privacy Policy URL", type: "url" }
        { key: "geo_targeting", name: "Geo Targeting", type: "single_line_text_field" }
        { key: "default_consent", name: "Default Consent", type: "single_line_text_field" }
        { key: "show_preferences", name: "Show Preferences", type: "boolean" }
      ]
    }) {
      metaobjectDefinition {
        id
        type
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const CREATE_CUSTOM_EVENT_DEFINITION = `#graphql
  mutation CreateCustomEventDefinition {
    metaobjectDefinitionCreate(definition: {
      type: "$app:pixelpixel_custom_event"
      name: "PixelPixel Custom Event"
      description: "Custom event definitions for tracking"
      access: {
        admin: MERCHANT_READ_WRITE
        storefront: PUBLIC_READ
      }
      capabilities: {
        publishable: { enabled: true }
      }
      fieldDefinitions: [
        { key: "event_name", name: "Event Name", type: "single_line_text_field", validations: [{ name: "min", value: "1" }] }
        { key: "trigger_type", name: "Trigger Type", type: "single_line_text_field" }
        { key: "css_selector", name: "CSS Selector", type: "single_line_text_field" }
        { key: "url_pattern", name: "URL Pattern", type: "single_line_text_field" }
        { key: "scroll_percentage", name: "Scroll Percentage", type: "number_integer" }
        { key: "platforms", name: "Platforms", type: "json" }
        { key: "event_params", name: "Event Parameters", type: "json" }
        { key: "enabled", name: "Enabled", type: "boolean" }
      ]
    }) {
      metaobjectDefinition {
        id
        type
      }
      userErrors {
        field
        message
      }
    }
  }
`;

// Create all metaobject definitions on app install
export async function createMetaobjectDefinitions(admin: AdminGraphQL) {
  const results = {
    config: null as { id: string; type: string } | null,
    consent: null as { id: string; type: string } | null,
    customEvent: null as { id: string; type: string } | null,
    errors: [] as string[],
  };

  // Create config definition
  try {
    const configResponse = await admin.graphql(CREATE_CONFIG_DEFINITION);
    const configData = await configResponse.json();
    if (configData.data?.metaobjectDefinitionCreate?.userErrors?.length > 0) {
      const errors = configData.data.metaobjectDefinitionCreate.userErrors;
      // Ignore "already exists" errors
      const realErrors = errors.filter((e: { message: string }) => !e.message.includes("already exists"));
      if (realErrors.length > 0) {
        results.errors.push(...realErrors.map((e: { message: string }) => `Config: ${e.message}`));
      }
    } else if (configData.data?.metaobjectDefinitionCreate?.metaobjectDefinition) {
      results.config = configData.data.metaobjectDefinitionCreate.metaobjectDefinition;
    }
  } catch (error) {
    results.errors.push(`Config: ${error instanceof Error ? error.message : "Unknown error"}`);
  }

  // Create consent definition
  try {
    const consentResponse = await admin.graphql(CREATE_CONSENT_DEFINITION);
    const consentData = await consentResponse.json();
    if (consentData.data?.metaobjectDefinitionCreate?.userErrors?.length > 0) {
      const errors = consentData.data.metaobjectDefinitionCreate.userErrors;
      const realErrors = errors.filter((e: { message: string }) => !e.message.includes("already exists"));
      if (realErrors.length > 0) {
        results.errors.push(...realErrors.map((e: { message: string }) => `Consent: ${e.message}`));
      }
    } else if (consentData.data?.metaobjectDefinitionCreate?.metaobjectDefinition) {
      results.consent = consentData.data.metaobjectDefinitionCreate.metaobjectDefinition;
    }
  } catch (error) {
    results.errors.push(`Consent: ${error instanceof Error ? error.message : "Unknown error"}`);
  }

  // Create custom event definition
  try {
    const eventResponse = await admin.graphql(CREATE_CUSTOM_EVENT_DEFINITION);
    const eventData = await eventResponse.json();
    if (eventData.data?.metaobjectDefinitionCreate?.userErrors?.length > 0) {
      const errors = eventData.data.metaobjectDefinitionCreate.userErrors;
      const realErrors = errors.filter((e: { message: string }) => !e.message.includes("already exists"));
      if (realErrors.length > 0) {
        results.errors.push(...realErrors.map((e: { message: string }) => `CustomEvent: ${e.message}`));
      }
    } else if (eventData.data?.metaobjectDefinitionCreate?.metaobjectDefinition) {
      results.customEvent = eventData.data.metaobjectDefinitionCreate.metaobjectDefinition;
    }
  } catch (error) {
    results.errors.push(`CustomEvent: ${error instanceof Error ? error.message : "Unknown error"}`);
  }

  return results;
}

// Get or create config metaobject for a shop
export async function getOrCreateConfig(admin: AdminGraphQL): Promise<PixelPixelConfig> {
  const defaultConfig: PixelPixelConfig = {
    ga4_enabled: false,
    meta_enabled: false,
    tiktok_enabled: false,
    pinterest_enabled: false,
    bing_enabled: false,
    gtm_enabled: false,
    server_side_enabled: false,
  };

  // Query existing config
  const queryResponse = await admin.graphql(`#graphql
    query GetConfig {
      metaobjects(type: "$app:pixelpixel_config", first: 1) {
        nodes {
          id
          fields {
            key
            value
          }
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  const existingConfig = queryData.data?.metaobjects?.nodes?.[0];

  if (existingConfig) {
    return parseConfigFields(existingConfig.fields);
  }

  // Create new config
  const createResponse = await admin.graphql(`#graphql
    mutation CreateConfig($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
        metaobject {
          id
          fields {
            key
            value
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: {
      metaobject: {
        type: METAOBJECT_DEFINITIONS.CONFIG,
        fields: [
          { key: "ga4_enabled", value: "false" },
          { key: "meta_enabled", value: "false" },
          { key: "tiktok_enabled", value: "false" },
          { key: "pinterest_enabled", value: "false" },
          { key: "bing_enabled", value: "false" },
          { key: "gtm_enabled", value: "false" },
          { key: "server_side_enabled", value: "false" },
        ],
      },
    },
  });

  const createData = await createResponse.json();
  if (createData.data?.metaobjectCreate?.metaobject) {
    return parseConfigFields(createData.data.metaobjectCreate.metaobject.fields);
  }

  return defaultConfig;
}

// Update config metaobject
export async function updateConfig(
  admin: AdminGraphQL,
  config: Partial<PixelPixelConfig>
): Promise<{ success: boolean; errors: string[] }> {
  // First get the existing config ID
  const queryResponse = await admin.graphql(`#graphql
    query GetConfigId {
      metaobjects(type: "$app:pixelpixel_config", first: 1) {
        nodes {
          id
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  const configId = queryData.data?.metaobjects?.nodes?.[0]?.id;

  if (!configId) {
    return { success: false, errors: ["Config not found. Please reinstall the app."] };
  }

  const fields = Object.entries(config)
    .filter(([_, value]) => value !== undefined)
    .map(([key, value]) => ({
      key,
      value: typeof value === "boolean" ? String(value) : value,
    }));

  const updateResponse = await admin.graphql(`#graphql
    mutation UpdateConfig($id: ID!, $metaobject: MetaobjectUpdateInput!) {
      metaobjectUpdate(id: $id, metaobject: $metaobject) {
        metaobject {
          id
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: {
      id: configId,
      metaobject: { fields },
    },
  });

  const updateData = await updateResponse.json();
  const errors = updateData.data?.metaobjectUpdate?.userErrors || [];

  return {
    success: errors.length === 0,
    errors: errors.map((e: { message: string }) => e.message),
  };
}

// Get or create consent settings
export async function getOrCreateConsent(admin: AdminGraphQL): Promise<PixelPixelConsent> {
  const defaultConsent: PixelPixelConsent = {
    banner_enabled: false,
    banner_position: "bottom",
    banner_style: "bar",
    banner_text: "We use cookies to enhance your experience. By continuing to visit this site you agree to our use of cookies.",
    accept_button_text: "Accept",
    decline_button_text: "Decline",
    preferences_button_text: "Preferences",
    geo_targeting: "global",
    default_consent: "denied",
    show_preferences: true,
  };

  const queryResponse = await admin.graphql(`#graphql
    query GetConsent {
      metaobjects(type: "$app:pixelpixel_consent", first: 1) {
        nodes {
          id
          fields {
            key
            value
          }
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  const existingConsent = queryData.data?.metaobjects?.nodes?.[0];

  if (existingConsent) {
    return parseConsentFields(existingConsent.fields);
  }

  // Create new consent config
  const createResponse = await admin.graphql(`#graphql
    mutation CreateConsent($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
        metaobject {
          id
          fields {
            key
            value
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: {
      metaobject: {
        type: METAOBJECT_DEFINITIONS.CONSENT,
        fields: [
          { key: "banner_enabled", value: "false" },
          { key: "banner_position", value: defaultConsent.banner_position },
          { key: "banner_style", value: defaultConsent.banner_style },
          { key: "banner_text", value: defaultConsent.banner_text },
          { key: "accept_button_text", value: defaultConsent.accept_button_text },
          { key: "decline_button_text", value: defaultConsent.decline_button_text },
          { key: "preferences_button_text", value: defaultConsent.preferences_button_text },
          { key: "geo_targeting", value: defaultConsent.geo_targeting },
          { key: "default_consent", value: defaultConsent.default_consent },
          { key: "show_preferences", value: "true" },
        ],
      },
    },
  });

  const createData = await createResponse.json();
  if (createData.data?.metaobjectCreate?.metaobject) {
    return parseConsentFields(createData.data.metaobjectCreate.metaobject.fields);
  }

  return defaultConsent;
}

// Get custom events for a shop
export async function getCustomEvents(admin: AdminGraphQL): Promise<PixelPixelCustomEvent[]> {
  const queryResponse = await admin.graphql(`#graphql
    query GetCustomEvents {
      metaobjects(type: "$app:pixelpixel_custom_event", first: 100) {
        nodes {
          id
          fields {
            key
            value
          }
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  const events = queryData.data?.metaobjects?.nodes || [];

  return events.map((event: { fields: Array<{ key: string; value: string }> }) =>
    parseCustomEventFields(event.fields)
  );
}

// Helper functions to parse metaobject fields
function parseConfigFields(fields: Array<{ key: string; value: string }>): PixelPixelConfig {
  const config: PixelPixelConfig = {
    ga4_enabled: false,
    meta_enabled: false,
    tiktok_enabled: false,
    pinterest_enabled: false,
    bing_enabled: false,
    gtm_enabled: false,
    server_side_enabled: false,
  };
  for (const field of fields) {
    if (field.key.endsWith("_enabled")) {
      (config as unknown as Record<string, unknown>)[field.key] = field.value === "true";
    } else {
      (config as unknown as Record<string, unknown>)[field.key] = field.value;
    }
  }
  return config;
}

function parseConsentFields(fields: Array<{ key: string; value: string }>): PixelPixelConsent {
  const consent: PixelPixelConsent = {
    banner_enabled: false,
    banner_position: "bottom",
    banner_style: "bar",
    banner_text: "We use cookies to enhance your experience.",
    accept_button_text: "Accept",
    decline_button_text: "Decline",
    preferences_button_text: "Preferences",
    geo_targeting: "global",
    default_consent: "denied",
    show_preferences: true,
  };
  for (const field of fields) {
    if (field.key === "banner_enabled" || field.key === "show_preferences") {
      (consent as unknown as Record<string, unknown>)[field.key] = field.value === "true";
    } else {
      (consent as unknown as Record<string, unknown>)[field.key] = field.value;
    }
  }
  return consent;
}

function parseCustomEventFields(fields: Array<{ key: string; value: string }>): PixelPixelCustomEvent {
  const event: PixelPixelCustomEvent = {
    event_name: "",
    trigger_type: "click",
    platforms: [],
    enabled: false,
  };
  for (const field of fields) {
    if (field.key === "enabled") {
      event.enabled = field.value === "true";
    } else if (field.key === "platforms") {
      try {
        event.platforms = JSON.parse(field.value);
      } catch {
        event.platforms = [];
      }
    } else if (field.key === "event_params") {
      try {
        event.event_params = JSON.parse(field.value);
      } catch {
        event.event_params = {};
      }
    } else if (field.key === "scroll_percentage") {
      event.scroll_percentage = parseInt(field.value, 10) || undefined;
    } else {
      (event as unknown as Record<string, unknown>)[field.key] = field.value;
    }
  }
  return event;
}
