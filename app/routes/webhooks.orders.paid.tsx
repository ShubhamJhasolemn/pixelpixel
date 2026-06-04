import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { logEvent, getOrCreateShop } from "../services/db.server";
import { getOrCreateConfig } from "../services/metaobjects.server";

/**
 * Webhook handler for orders/paid
 * This triggers server-side tracking to all enabled platforms
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload, admin } = await authenticate.webhook(request);

  console.log(`[Webhook] Received ${topic} from ${shop}`);

  if (!admin) {
    console.error("[Webhook] No admin context available");
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    // Ensure shop exists in our database
    await getOrCreateShop(shop);

    // Get platform config
    const config = await getOrCreateConfig(admin);

    // Parse order data
    const order = payload as {
      id: number;
      name: string;
      email?: string;
      phone?: string;
      total_price: string;
      currency: string;
      line_items: Array<{
        id: number;
        title: string;
        sku?: string;
        quantity: number;
        price: string;
        product_id: number;
        variant_id: number;
      }>;
      shipping_address?: {
        city?: string;
        province?: string;
        country?: string;
        zip?: string;
      };
      landing_site?: string;
      referring_site?: string;
      source_name?: string;
      created_at: string;
    };

    // Generate event ID for deduplication
    const eventId = `${shop}:${order.id}:purchase:${new Date().toISOString().slice(0, 16)}`;

    // Track platforms we send to
    const platformsSent: Record<string, number> = {};

    // Extract attribution from landing site URL
    let utmSource: string | undefined;
    let utmMedium: string | undefined;
    let utmCampaign: string | undefined;

    if (order.landing_site) {
      try {
        const url = new URL(order.landing_site, `https://${shop}`);
        utmSource = url.searchParams.get("utm_source") || undefined;
        utmMedium = url.searchParams.get("utm_medium") || undefined;
        utmCampaign = url.searchParams.get("utm_campaign") || undefined;
      } catch {
        // Invalid URL, ignore
      }
    }

    // Prepare purchase event data
    const purchaseData = {
      eventId,
      orderId: String(order.id),
      orderName: order.name,
      value: parseFloat(order.total_price),
      currency: order.currency,
      email: order.email,
      phone: order.phone,
      items: order.line_items.map(item => ({
        item_id: item.sku || String(item.product_id),
        item_name: item.title,
        quantity: item.quantity,
        price: parseFloat(item.price),
      })),
      shipping: order.shipping_address,
    };

    // Server-side tracking to enabled platforms
    if (config.server_side_enabled) {
      // GA4 Measurement Protocol
      if (config.ga4_enabled && config.ga4_measurement_id && config.ga4_api_secret) {
        try {
          const ga4Response = await sendGA4Event(config.ga4_measurement_id, config.ga4_api_secret, purchaseData);
          platformsSent.ga4 = ga4Response;
          console.log(`[Webhook] GA4 MP response: ${ga4Response}`);
        } catch (error) {
          console.error("[Webhook] GA4 MP error:", error);
          platformsSent.ga4 = 500;
        }
      }

      // Meta Conversions API
      if (config.meta_enabled && config.meta_pixel_id && config.meta_access_token) {
        try {
          const metaResponse = await sendMetaEvent(config.meta_pixel_id, config.meta_access_token, purchaseData);
          platformsSent.meta = metaResponse;
          console.log(`[Webhook] Meta CAPI response: ${metaResponse}`);
        } catch (error) {
          console.error("[Webhook] Meta CAPI error:", error);
          platformsSent.meta = 500;
        }
      }

      // TikTok Events API
      if (config.tiktok_enabled && config.tiktok_pixel_id && config.tiktok_access_token) {
        try {
          const tiktokResponse = await sendTikTokEvent(config.tiktok_pixel_id, config.tiktok_access_token, purchaseData);
          platformsSent.tiktok = tiktokResponse;
          console.log(`[Webhook] TikTok response: ${tiktokResponse}`);
        } catch (error) {
          console.error("[Webhook] TikTok error:", error);
          platformsSent.tiktok = 500;
        }
      }

      // Pinterest Conversions API
      if (config.pinterest_enabled && config.pinterest_tag_id && config.pinterest_access_token) {
        try {
          const pinterestResponse = await sendPinterestEvent(config.pinterest_tag_id, config.pinterest_access_token, purchaseData);
          platformsSent.pinterest = pinterestResponse;
          console.log(`[Webhook] Pinterest response: ${pinterestResponse}`);
        } catch (error) {
          console.error("[Webhook] Pinterest error:", error);
          platformsSent.pinterest = 500;
        }
      }
    }

    // Log event to database
    await logEvent({
      shopDomain: shop,
      eventName: "purchase",
      eventId,
      orderId: String(order.id),
      source: "server",
      firedAt: new Date(order.created_at),
      platformsSent,
      utmSource,
      utmMedium,
      utmCampaign,
      referrer: order.referring_site || undefined,
      value: parseFloat(order.total_price),
      currency: order.currency,
    });

    console.log(`[Webhook] Processed order ${order.name} - platforms: ${JSON.stringify(platformsSent)}`);

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[Webhook] Error processing orders/paid:", error);
    return new Response("Error", { status: 500 });
  }
};

// ═══════════════════════════════════════════════════════════════
// PLATFORM FORWARDERS
// ═══════════════════════════════════════════════════════════════

interface PurchaseData {
  eventId: string;
  orderId: string;
  orderName: string;
  value: number;
  currency: string;
  email?: string;
  phone?: string;
  items: Array<{
    item_id: string;
    item_name: string;
    quantity: number;
    price: number;
  }>;
  shipping?: {
    city?: string;
    province?: string;
    country?: string;
    zip?: string;
  };
}

async function hashSHA256(value: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(value.toLowerCase().trim());
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * GA4 Measurement Protocol v2
 */
async function sendGA4Event(measurementId: string, apiSecret: string, data: PurchaseData): Promise<number> {
  const clientId = `server.${Date.now()}`;

  const payload = {
    client_id: clientId,
    events: [{
      name: "purchase",
      params: {
        transaction_id: data.orderId,
        value: data.value,
        currency: data.currency,
        items: data.items.map(item => ({
          item_id: item.item_id,
          item_name: item.item_name,
          quantity: item.quantity,
          price: item.price,
        })),
      },
    }],
  };

  const response = await fetch(
    `https://www.google-analytics.com/mp/collect?measurement_id=${measurementId}&api_secret=${apiSecret}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }
  );

  return response.status;
}

/**
 * Meta Conversions API
 */
async function sendMetaEvent(pixelId: string, accessToken: string, data: PurchaseData): Promise<number> {
  const eventData: Record<string, unknown> = {
    event_name: "Purchase",
    event_time: Math.floor(Date.now() / 1000),
    event_id: data.eventId,
    event_source_url: undefined,
    action_source: "system_generated",
    custom_data: {
      value: data.value,
      currency: data.currency,
      order_id: data.orderId,
      content_type: "product",
      contents: data.items.map(item => ({
        id: item.item_id,
        quantity: item.quantity,
        item_price: item.price,
      })),
    },
    user_data: {},
  };

  // Add hashed user data
  const userData: Record<string, string> = {};
  if (data.email) {
    userData.em = await hashSHA256(data.email);
  }
  if (data.phone) {
    userData.ph = await hashSHA256(data.phone.replace(/\D/g, ""));
  }
  if (data.shipping?.city) {
    userData.ct = await hashSHA256(data.shipping.city);
  }
  if (data.shipping?.province) {
    userData.st = await hashSHA256(data.shipping.province);
  }
  if (data.shipping?.zip) {
    userData.zp = await hashSHA256(data.shipping.zip);
  }
  if (data.shipping?.country) {
    userData.country = await hashSHA256(data.shipping.country);
  }

  eventData.user_data = userData;

  const response = await fetch(
    `https://graph.facebook.com/v18.0/${pixelId}/events?access_token=${accessToken}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [eventData] }),
    }
  );

  return response.status;
}

/**
 * TikTok Events API
 */
async function sendTikTokEvent(pixelId: string, accessToken: string, data: PurchaseData): Promise<number> {
  const eventData = {
    pixel_code: pixelId,
    event: "CompletePayment",
    event_id: data.eventId,
    timestamp: new Date().toISOString(),
    context: {
      user: {
        email: data.email ? await hashSHA256(data.email) : undefined,
        phone_number: data.phone ? await hashSHA256(data.phone.replace(/\D/g, "")) : undefined,
      },
    },
    properties: {
      value: data.value,
      currency: data.currency,
      order_id: data.orderId,
      contents: data.items.map(item => ({
        content_id: item.item_id,
        content_name: item.item_name,
        quantity: item.quantity,
        price: item.price,
      })),
    },
  };

  const response = await fetch("https://business-api.tiktok.com/open_api/v1.3/pixel/track/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Access-Token": accessToken,
    },
    body: JSON.stringify(eventData),
  });

  return response.status;
}

/**
 * Pinterest Conversions API
 */
async function sendPinterestEvent(tagId: string, accessToken: string, data: PurchaseData): Promise<number> {
  const eventData = {
    event_name: "checkout",
    action_source: "app_ios", // or server for server events
    event_time: Math.floor(Date.now() / 1000),
    event_id: data.eventId,
    user_data: {
      em: data.email ? [await hashSHA256(data.email)] : undefined,
      ph: data.phone ? [await hashSHA256(data.phone.replace(/\D/g, ""))] : undefined,
    },
    custom_data: {
      value: String(data.value),
      currency: data.currency,
      order_id: data.orderId,
      content_ids: data.items.map(item => item.item_id),
      num_items: data.items.reduce((sum, item) => sum + item.quantity, 0),
    },
  };

  const response = await fetch(`https://api.pinterest.com/v5/ad_accounts/${tagId}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ data: [eventData] }),
  });

  return response.status;
}
