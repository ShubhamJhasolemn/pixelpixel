import type { LoaderFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

/**
 * App Proxy endpoint for Theme Extension to fetch config
 *
 * URL: /apps/pixelpixel/* (configured in shopify.app.toml)
 *
 * Theme Extension JavaScript can fetch:
 * - /apps/pixelpixel/config.json - Get consent and custom event config
 *
 * This endpoint returns ONLY public config (no API secrets)
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  // Authenticate the app proxy request
  const { admin, session } = await authenticate.public.appProxy(request);

  const url = new URL(request.url);
  const path = url.pathname.replace("/api/proxy", "");

  // CORS headers for cross-origin requests from storefront
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "public, max-age=60", // Cache for 1 minute
  };

  // Route based on path
  if (path === "/config.json" || path === "/config") {
    return getPublicConfig(admin, headers);
  }

  if (path === "/consent.json" || path === "/consent") {
    return getConsentConfig(admin, headers);
  }

  if (path === "/events.json" || path === "/events") {
    return getCustomEvents(admin, headers);
  }

  return new Response(JSON.stringify({ error: "Not found" }), {
    status: 404,
    headers,
  });
};

/**
 * Get public config (consent + custom events, NO API secrets)
 */
async function getPublicConfig(admin: any, headers: Record<string, string>) {
  try {
    // Get consent config
    const consentResponse = await admin.graphql(`#graphql
      query GetConsent {
        metaobjects(type: "$app:pixelpixel_consent", first: 1) {
          nodes {
            fields {
              key
              value
            }
          }
        }
      }
    `);
    const consentData = await consentResponse.json();
    const consentFields = consentData.data?.metaobjects?.nodes?.[0]?.fields || [];

    // Get custom events
    const eventsResponse = await admin.graphql(`#graphql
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
    const eventsData = await eventsResponse.json();
    const eventNodes = eventsData.data?.metaobjects?.nodes || [];

    // Parse consent
    const consent: Record<string, any> = {
      banner_enabled: false,
      banner_position: "bottom",
      banner_text: "We use cookies to enhance your experience.",
      accept_button_text: "Accept",
      decline_button_text: "Decline",
      geo_targeting: "global",
      default_consent: "denied",
    };

    for (const field of consentFields) {
      if (field.key === "banner_enabled") {
        consent.banner_enabled = field.value === "true";
      } else {
        consent[field.key] = field.value;
      }
    }

    // Parse custom events (only enabled ones)
    const customEvents = eventNodes
      .map((node: any) => {
        const event: Record<string, any> = { id: node.id };
        for (const field of node.fields) {
          if (field.key === "enabled") {
            event.enabled = field.value === "true";
          } else if (field.key === "platforms") {
            try {
              event.platforms = JSON.parse(field.value || "[]");
            } catch {
              event.platforms = [];
            }
          } else if (field.key === "scroll_percentage") {
            event.scroll_percentage = parseInt(field.value, 10) || null;
          } else {
            event[field.key] = field.value;
          }
        }
        return event;
      })
      .filter((event: any) => event.enabled);

    return new Response(JSON.stringify({
      consent,
      customEvents,
    }), { headers });
  } catch (error) {
    console.error("[AppProxy] Error fetching config:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch config" }), {
      status: 500,
      headers,
    });
  }
}

/**
 * Get just consent config
 */
async function getConsentConfig(admin: any, headers: Record<string, string>) {
  try {
    const response = await admin.graphql(`#graphql
      query GetConsent {
        metaobjects(type: "$app:pixelpixel_consent", first: 1) {
          nodes {
            fields {
              key
              value
            }
          }
        }
      }
    `);
    const data = await response.json();
    const fields = data.data?.metaobjects?.nodes?.[0]?.fields || [];

    const consent: Record<string, any> = {
      banner_enabled: false,
      banner_position: "bottom",
      banner_text: "We use cookies to enhance your experience.",
      accept_button_text: "Accept",
      decline_button_text: "Decline",
      geo_targeting: "global",
      default_consent: "denied",
    };

    for (const field of fields) {
      if (field.key === "banner_enabled") {
        consent.banner_enabled = field.value === "true";
      } else {
        consent[field.key] = field.value;
      }
    }

    return new Response(JSON.stringify(consent), { headers });
  } catch (error) {
    console.error("[AppProxy] Error fetching consent:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch consent" }), {
      status: 500,
      headers,
    });
  }
}

/**
 * Get just custom events
 */
async function getCustomEvents(admin: any, headers: Record<string, string>) {
  try {
    const response = await admin.graphql(`#graphql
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
    const data = await response.json();
    const nodes = data.data?.metaobjects?.nodes || [];

    const events = nodes
      .map((node: any) => {
        const event: Record<string, any> = { id: node.id };
        for (const field of node.fields) {
          if (field.key === "enabled") {
            event.enabled = field.value === "true";
          } else if (field.key === "platforms") {
            try {
              event.platforms = JSON.parse(field.value || "[]");
            } catch {
              event.platforms = [];
            }
          } else if (field.key === "scroll_percentage") {
            event.scroll_percentage = parseInt(field.value, 10) || null;
          } else {
            event[field.key] = field.value;
          }
        }
        return event;
      })
      .filter((event: any) => event.enabled);

    return new Response(JSON.stringify({ events }), { headers });
  } catch (error) {
    console.error("[AppProxy] Error fetching events:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch events" }), {
      status: 500,
      headers,
    });
  }
}
