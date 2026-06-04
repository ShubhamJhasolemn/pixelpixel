/**
 * Metaobjects Service
 *
 * Handles CRUD operations for app-owned metaobjects.
 * Metaobject DEFINITIONS are created via shopify.app.toml (not runtime).
 * This service only manages metaobject INSTANCES.
 */

// Type for the admin GraphQL client
type AdminGraphQL = {
  graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response>;
};

// Metaobject type constants (must match shopify.app.toml)
export const METAOBJECT_TYPES = {
  CONFIG: "$app:pixelpixel_config",
  CONSENT: "$app:pixelpixel_consent",
  CUSTOM_EVENT: "$app:pixelpixel_custom_event",
} as const;

// ═══════════════════════════════════════════════════════════════
// TYPE DEFINITIONS
// ═══════════════════════════════════════════════════════════════

export interface PixelPixelConfig {
  ga4_measurement_id?: string;
  ga4_api_secret?: string;
  ga4_enabled: boolean;
  ga4_events?: string;
  meta_pixel_id?: string;
  meta_access_token?: string;
  meta_enabled: boolean;
  meta_events?: string;
  tiktok_pixel_id?: string;
  tiktok_access_token?: string;
  tiktok_enabled: boolean;
  tiktok_events?: string;
  pinterest_tag_id?: string;
  pinterest_access_token?: string;
  pinterest_enabled: boolean;
  pinterest_events?: string;
  bing_uet_tag_id?: string;
  bing_enabled: boolean;
  bing_events?: string;
  gtm_container_id?: string;
  gtm_enabled: boolean;
  server_side_enabled: boolean;
}

export interface PixelPixelConsent {
  banner_enabled: boolean;
  banner_position: string;
  banner_style: string;
  banner_text: string;
  accept_button_text: string;
  decline_button_text: string;
  privacy_policy_url?: string;
  geo_targeting: string;
  default_consent: string;
  show_preferences?: boolean;
}

export interface PixelPixelCustomEvent {
  id?: string;
  event_name: string;
  trigger_type: "click" | "page_view" | "form_submit" | "scroll_depth";
  css_selector?: string;
  url_pattern?: string;
  scroll_percentage?: number;
  platforms: string[];
  enabled: boolean;
}

// ═══════════════════════════════════════════════════════════════
// CONFIG OPERATIONS
// ═══════════════════════════════════════════════════════════════

const DEFAULT_CONFIG: PixelPixelConfig = {
  ga4_enabled: false,
  meta_enabled: false,
  tiktok_enabled: false,
  pinterest_enabled: false,
  bing_enabled: false,
  gtm_enabled: false,
  server_side_enabled: false,
};

/**
 * Get the config metaobject, creating one if it doesn't exist
 */
export async function getOrCreateConfig(admin: AdminGraphQL): Promise<PixelPixelConfig> {
  // Try to get existing config
  const queryResponse = await admin.graphql(`#graphql
    query GetConfig {
      metaobjects(type: "${METAOBJECT_TYPES.CONFIG}", first: 1) {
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
  const existing = queryData.data?.metaobjects?.nodes?.[0];

  if (existing) {
    return parseConfigFields(existing.fields);
  }

  // Create new config with defaults
  console.log("[Metaobjects] Creating new config instance...");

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
        type: METAOBJECT_TYPES.CONFIG,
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

  if (createData.data?.metaobjectCreate?.userErrors?.length > 0) {
    console.error("[Metaobjects] Error creating config:", createData.data.metaobjectCreate.userErrors);
    return DEFAULT_CONFIG;
  }

  if (createData.data?.metaobjectCreate?.metaobject) {
    return parseConfigFields(createData.data.metaobjectCreate.metaobject.fields);
  }

  return DEFAULT_CONFIG;
}

/**
 * Update config metaobject
 */
export async function updateConfig(
  admin: AdminGraphQL,
  config: Partial<PixelPixelConfig>
): Promise<{ success: boolean; errors: string[] }> {
  // Get existing config ID
  const queryResponse = await admin.graphql(`#graphql
    query GetConfigId {
      metaobjects(type: "${METAOBJECT_TYPES.CONFIG}", first: 1) {
        nodes {
          id
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  let configId = queryData.data?.metaobjects?.nodes?.[0]?.id;

  // If no config exists, create one first
  if (!configId) {
    console.log("[Metaobjects] Config not found, creating...");
    await getOrCreateConfig(admin);

    // Re-fetch ID
    const retryResponse = await admin.graphql(`#graphql
      query GetConfigId {
        metaobjects(type: "${METAOBJECT_TYPES.CONFIG}", first: 1) {
          nodes {
            id
          }
        }
      }
    `);
    const retryData = await retryResponse.json();
    configId = retryData.data?.metaobjects?.nodes?.[0]?.id;

    if (!configId) {
      return { success: false, errors: ["Failed to create config. Please try again."] };
    }
  }

  // Build fields array
  const fields = Object.entries(config)
    .filter(([_, value]) => value !== undefined)
    .map(([key, value]) => ({
      key,
      value: typeof value === "boolean" ? String(value) : String(value ?? ""),
    }));

  // Update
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

  if (errors.length > 0) {
    console.error("[Metaobjects] Update errors:", errors);
  }

  return {
    success: errors.length === 0,
    errors: errors.map((e: { message: string }) => e.message),
  };
}

// ═══════════════════════════════════════════════════════════════
// CONSENT OPERATIONS
// ═══════════════════════════════════════════════════════════════

const DEFAULT_CONSENT: PixelPixelConsent = {
  banner_enabled: false,
  banner_position: "bottom",
  banner_style: "bar",
  banner_text: "We use cookies to enhance your experience. By continuing to visit this site you agree to our use of cookies.",
  accept_button_text: "Accept",
  decline_button_text: "Decline",
  geo_targeting: "global",
  default_consent: "denied",
};

export async function getOrCreateConsent(admin: AdminGraphQL): Promise<PixelPixelConsent> {
  const queryResponse = await admin.graphql(`#graphql
    query GetConsent {
      metaobjects(type: "${METAOBJECT_TYPES.CONSENT}", first: 1) {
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
  const existing = queryData.data?.metaobjects?.nodes?.[0];

  if (existing) {
    return parseConsentFields(existing.fields);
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
        type: METAOBJECT_TYPES.CONSENT,
        fields: [
          { key: "banner_enabled", value: "false" },
          { key: "banner_position", value: DEFAULT_CONSENT.banner_position },
          { key: "banner_style", value: DEFAULT_CONSENT.banner_style },
          { key: "banner_text", value: DEFAULT_CONSENT.banner_text },
          { key: "accept_button_text", value: DEFAULT_CONSENT.accept_button_text },
          { key: "decline_button_text", value: DEFAULT_CONSENT.decline_button_text },
          { key: "geo_targeting", value: DEFAULT_CONSENT.geo_targeting },
          { key: "default_consent", value: DEFAULT_CONSENT.default_consent },
        ],
      },
    },
  });

  const createData = await createResponse.json();

  if (createData.data?.metaobjectCreate?.metaobject) {
    return parseConsentFields(createData.data.metaobjectCreate.metaobject.fields);
  }

  return DEFAULT_CONSENT;
}

export async function updateConsent(
  admin: AdminGraphQL,
  consent: Partial<PixelPixelConsent>
): Promise<{ success: boolean; errors: string[] }> {
  const queryResponse = await admin.graphql(`#graphql
    query GetConsentId {
      metaobjects(type: "${METAOBJECT_TYPES.CONSENT}", first: 1) {
        nodes {
          id
        }
      }
    }
  `);

  const queryData = await queryResponse.json();
  let consentId = queryData.data?.metaobjects?.nodes?.[0]?.id;

  if (!consentId) {
    await getOrCreateConsent(admin);
    const retryResponse = await admin.graphql(`#graphql
      query GetConsentId {
        metaobjects(type: "${METAOBJECT_TYPES.CONSENT}", first: 1) {
          nodes {
            id
          }
        }
      }
    `);
    const retryData = await retryResponse.json();
    consentId = retryData.data?.metaobjects?.nodes?.[0]?.id;

    if (!consentId) {
      return { success: false, errors: ["Failed to create consent config."] };
    }
  }

  const fields = Object.entries(consent)
    .filter(([_, value]) => value !== undefined)
    .map(([key, value]) => ({
      key,
      value: typeof value === "boolean" ? String(value) : String(value ?? ""),
    }));

  const updateResponse = await admin.graphql(`#graphql
    mutation UpdateConsent($id: ID!, $metaobject: MetaobjectUpdateInput!) {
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
      id: consentId,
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

// ═══════════════════════════════════════════════════════════════
// CUSTOM EVENTS OPERATIONS
// ═══════════════════════════════════════════════════════════════

export async function getCustomEvents(admin: AdminGraphQL): Promise<PixelPixelCustomEvent[]> {
  const queryResponse = await admin.graphql(`#graphql
    query GetCustomEvents {
      metaobjects(type: "${METAOBJECT_TYPES.CUSTOM_EVENT}", first: 100) {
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

  return events.map((event: { id: string; fields: Array<{ key: string; value: string }> }) => ({
    id: event.id,
    ...parseCustomEventFields(event.fields),
  }));
}

export async function createCustomEvent(
  admin: AdminGraphQL,
  event: Omit<PixelPixelCustomEvent, "id">
): Promise<{ success: boolean; errors: string[]; id?: string }> {
  const createResponse = await admin.graphql(`#graphql
    mutation CreateCustomEvent($metaobject: MetaobjectCreateInput!) {
      metaobjectCreate(metaobject: $metaobject) {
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
      metaobject: {
        type: METAOBJECT_TYPES.CUSTOM_EVENT,
        fields: [
          { key: "event_name", value: event.event_name },
          { key: "trigger_type", value: event.trigger_type },
          { key: "css_selector", value: event.css_selector || "" },
          { key: "url_pattern", value: event.url_pattern || "" },
          { key: "scroll_percentage", value: event.scroll_percentage?.toString() || "" },
          { key: "platforms", value: JSON.stringify(event.platforms) },
          { key: "enabled", value: String(event.enabled) },
        ],
      },
    },
  });

  const createData = await createResponse.json();
  const errors = createData.data?.metaobjectCreate?.userErrors || [];

  return {
    success: errors.length === 0,
    errors: errors.map((e: { message: string }) => e.message),
    id: createData.data?.metaobjectCreate?.metaobject?.id,
  };
}

export async function updateCustomEvent(
  admin: AdminGraphQL,
  id: string,
  event: Partial<PixelPixelCustomEvent>
): Promise<{ success: boolean; errors: string[] }> {
  const fields: Array<{ key: string; value: string }> = [];

  if (event.event_name !== undefined) fields.push({ key: "event_name", value: event.event_name });
  if (event.trigger_type !== undefined) fields.push({ key: "trigger_type", value: event.trigger_type });
  if (event.css_selector !== undefined) fields.push({ key: "css_selector", value: event.css_selector });
  if (event.url_pattern !== undefined) fields.push({ key: "url_pattern", value: event.url_pattern });
  if (event.scroll_percentage !== undefined) fields.push({ key: "scroll_percentage", value: event.scroll_percentage.toString() });
  if (event.platforms !== undefined) fields.push({ key: "platforms", value: JSON.stringify(event.platforms) });
  if (event.enabled !== undefined) fields.push({ key: "enabled", value: String(event.enabled) });

  const updateResponse = await admin.graphql(`#graphql
    mutation UpdateCustomEvent($id: ID!, $metaobject: MetaobjectUpdateInput!) {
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
      id,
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

export async function deleteCustomEvent(
  admin: AdminGraphQL,
  id: string
): Promise<{ success: boolean; errors: string[] }> {
  const deleteResponse = await admin.graphql(`#graphql
    mutation DeleteCustomEvent($id: ID!) {
      metaobjectDelete(id: $id) {
        deletedId
        userErrors {
          field
          message
        }
      }
    }
  `, {
    variables: { id },
  });

  const deleteData = await deleteResponse.json();
  const errors = deleteData.data?.metaobjectDelete?.userErrors || [];

  return {
    success: errors.length === 0,
    errors: errors.map((e: { message: string }) => e.message),
  };
}

// ═══════════════════════════════════════════════════════════════
// FIELD PARSERS
// ═══════════════════════════════════════════════════════════════

function parseConfigFields(fields: Array<{ key: string; value: string }>): PixelPixelConfig {
  const config: Record<string, unknown> = { ...DEFAULT_CONFIG };

  for (const field of fields) {
    if (field.key.endsWith("_enabled")) {
      config[field.key] = field.value === "true";
    } else {
      config[field.key] = field.value || undefined;
    }
  }

  return config as unknown as PixelPixelConfig;
}

function parseConsentFields(fields: Array<{ key: string; value: string }>): PixelPixelConsent {
  const consent: Record<string, unknown> = { ...DEFAULT_CONSENT };
  const defaultValues: Record<string, unknown> = { ...DEFAULT_CONSENT };

  for (const field of fields) {
    if (field.key === "banner_enabled" || field.key === "show_preferences") {
      consent[field.key] = field.value === "true";
    } else {
      consent[field.key] = field.value || defaultValues[field.key];
    }
  }

  return consent as unknown as PixelPixelConsent;
}

function parseCustomEventFields(fields: Array<{ key: string; value: string }>): Omit<PixelPixelCustomEvent, "id"> {
  const event: Omit<PixelPixelCustomEvent, "id"> = {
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
        event.platforms = JSON.parse(field.value || "[]");
      } catch {
        event.platforms = [];
      }
    } else if (field.key === "scroll_percentage") {
      const parsed = parseInt(field.value, 10);
      event.scroll_percentage = isNaN(parsed) ? undefined : parsed;
    } else if (field.key === "trigger_type") {
      event.trigger_type = field.value as PixelPixelCustomEvent["trigger_type"];
    } else {
      (event as Record<string, unknown>)[field.key] = field.value || undefined;
    }
  }

  return event;
}
