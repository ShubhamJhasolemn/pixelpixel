import { register } from "@shopify/web-pixels-extension";

// Type definitions for tracking params
interface TrackItem {
  item_id?: string | null;
  item_name?: string | null;
  item_variant?: string | null;
  item_brand?: string | null;
  price?: number;
  quantity?: number;
}

interface TrackParams {
  value?: number;
  currency?: string;
  transaction_id?: string | null;
  search_term?: string | null;
  payment_type?: string | null;
  items?: TrackItem[];
  [key: string]: unknown;
}

register(({ analytics, settings }) => {
  // Get settings from app configuration (all settings are strings in web pixels)
  const config = {
    ga4: {
      enabled: settings.ga4_enabled === "true",
      measurementId: settings.ga4_measurement_id as string | undefined,
    },
    meta: {
      enabled: settings.meta_enabled === "true",
      pixelId: settings.meta_pixel_id as string | undefined,
    },
    tiktok: {
      enabled: settings.tiktok_enabled === "true",
      pixelId: settings.tiktok_pixel_id as string | undefined,
    },
    pinterest: {
      enabled: settings.pinterest_enabled === "true",
      tagId: settings.pinterest_tag_id as string | undefined,
    },
    bing: {
      enabled: settings.bing_enabled === "true",
      tagId: settings.bing_uet_tag_id as string | undefined,
    },
  };

  // Helper to generate unique event ID for deduplication
  function generateEventId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  // Helper to safely parse price
  function safeParseFloat(value: string | number | undefined | null): number {
    if (value === undefined || value === null) return 0;
    if (typeof value === "number") return value;
    const parsed = parseFloat(value);
    return isNaN(parsed) ? 0 : parsed;
  }

  // Helper to hash email for privacy-safe matching (SHA-256)
  async function hashEmail(email: string | undefined): Promise<string | undefined> {
    if (!email) return undefined;
    try {
      const normalized = email.toLowerCase().trim();
      const encoder = new TextEncoder();
      const data = encoder.encode(normalized);
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch {
      return undefined;
    }
  }

  // ============================================
  // GA4 Tracking (using Measurement Protocol)
  // ============================================
  async function trackGA4(eventName: string, params: TrackParams, clientId: string) {
    if (!config.ga4.enabled || !config.ga4.measurementId) return;

    try {
      // GA4 Measurement Protocol endpoint (client-side, limited)
      // Note: Full MP requires api_secret which should be server-side only
      const payload = {
        client_id: clientId,
        events: [
          {
            name: eventName,
            params: {
              ...params,
              engagement_time_msec: 100,
            },
          },
        ],
      };

      // Use the collect endpoint for client-side tracking
      const url = `https://www.google-analytics.com/g/collect?v=2&tid=${config.ga4.measurementId}&cid=${clientId}`;

      // Build query params for the collect endpoint
      const eventParams = new URLSearchParams();
      eventParams.append("v", "2");
      eventParams.append("tid", config.ga4.measurementId);
      eventParams.append("cid", clientId);
      eventParams.append("en", eventName);

      // Add event parameters
      if (params.value) eventParams.append("ep.value", String(params.value));
      if (params.currency) eventParams.append("ep.currency", String(params.currency));
      if (params.transaction_id) eventParams.append("ep.transaction_id", String(params.transaction_id));
      if (params.items && Array.isArray(params.items) && params.items.length > 0) {
        eventParams.append("ep.item_id", String(params.items[0]?.item_id || ""));
        eventParams.append("ep.item_name", String(params.items[0]?.item_name || ""));
      }

      await fetch(`https://www.google-analytics.com/g/collect?${eventParams.toString()}`, {
        method: "POST",
        mode: "no-cors",
        keepalive: true,
      });

      console.log("[PixelPixel] GA4 event sent:", eventName);
    } catch (error) {
      console.error("[PixelPixel] GA4 error:", error);
    }
  }

  // ============================================
  // Meta Pixel Tracking
  // ============================================
  async function trackMeta(
    eventName: string,
    params: TrackParams,
    eventId: string,
    userEmail?: string
  ) {
    if (!config.meta.enabled || !config.meta.pixelId) return;

    try {
      // Map GA4-style event names to Meta event names
      const metaEventMap: Record<string, string> = {
        page_view: "PageView",
        view_item: "ViewContent",
        view_item_list: "ViewCategory",
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        add_payment_info: "AddPaymentInfo",
        purchase: "Purchase",
        search: "Search",
      };

      const metaEventName = metaEventMap[eventName] || eventName;

      // Build Meta pixel data
      const customData: Record<string, unknown> = {};
      if (params.value) customData.value = params.value;
      if (params.currency) customData.currency = params.currency;
      if (params.transaction_id) customData.order_id = params.transaction_id;
      if (params.search_term) customData.search_string = params.search_term;
      if (params.items && Array.isArray(params.items)) {
        customData.content_ids = params.items.map((i) => i.item_id);
        customData.content_type = "product";
        customData.num_items = params.items.length;
        customData.contents = params.items.map((i) => ({
          id: i.item_id,
          quantity: i.quantity || 1,
          item_price: i.price,
        }));
      }

      // Build the tracking URL
      const pixelUrl = new URL("https://www.facebook.com/tr/");
      pixelUrl.searchParams.set("id", config.meta.pixelId);
      pixelUrl.searchParams.set("ev", metaEventName);
      pixelUrl.searchParams.set("eid", eventId);
      pixelUrl.searchParams.set("cd", JSON.stringify(customData));
      pixelUrl.searchParams.set("noscript", "1");

      // Add user data if available
      if (userEmail) {
        const hashedEmail = await hashEmail(userEmail);
        if (hashedEmail) {
          pixelUrl.searchParams.set("ud[em]", hashedEmail);
        }
      }

      await fetch(pixelUrl.toString(), {
        method: "GET",
        mode: "no-cors",
        keepalive: true,
      });

      console.log("[PixelPixel] Meta event sent:", metaEventName);
    } catch (error) {
      console.error("[PixelPixel] Meta error:", error);
    }
  }

  // ============================================
  // TikTok Pixel Tracking
  // ============================================
  async function trackTikTok(
    eventName: string,
    params: TrackParams,
    eventId: string
  ) {
    if (!config.tiktok.enabled || !config.tiktok.pixelId) return;

    try {
      // Map to TikTok event names
      const tiktokEventMap: Record<string, string> = {
        page_view: "Pageview",
        view_item: "ViewContent",
        view_item_list: "ViewContent",
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        add_payment_info: "AddPaymentInfo",
        purchase: "CompletePayment",
        search: "Search",
      };

      const tiktokEventName = tiktokEventMap[eventName] || eventName;

      // Build TikTok pixel URL
      const pixelUrl = new URL("https://analytics.tiktok.com/api/v2/pixel");

      const payload = {
        pixel_code: config.tiktok.pixelId,
        event: tiktokEventName,
        event_id: eventId,
        timestamp: new Date().toISOString(),
        properties: {
          value: params.value,
          currency: params.currency,
          content_id: params.items?.[0]?.item_id,
          content_name: params.items?.[0]?.item_name,
          query: params.search_term,
        },
      };

      // TikTok pixel uses image tracking
      const imgUrl = new URL("https://analytics.tiktok.com/i18n/pixel/static/main.MTdjNTJiMTQ.js");

      // Fallback: Use the noscript image pixel
      const trackUrl = `https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${config.tiktok.pixelId}&event=${tiktokEventName}&event_id=${eventId}`;

      await fetch(trackUrl, {
        method: "GET",
        mode: "no-cors",
        keepalive: true,
      });

      console.log("[PixelPixel] TikTok event sent:", tiktokEventName);
    } catch (error) {
      console.error("[PixelPixel] TikTok error:", error);
    }
  }

  // ============================================
  // Pinterest Tag Tracking
  // ============================================
  async function trackPinterest(
    eventName: string,
    params: TrackParams,
    eventId: string
  ) {
    if (!config.pinterest.enabled || !config.pinterest.tagId) return;

    try {
      // Map to Pinterest event names
      const pinterestEventMap: Record<string, string> = {
        page_view: "pagevisit",
        view_item: "viewcategory",
        view_item_list: "viewcategory",
        add_to_cart: "addtocart",
        begin_checkout: "checkout",
        purchase: "checkout",
        search: "search",
      };

      const pinterestEventName = pinterestEventMap[eventName] || eventName;

      // Build Pinterest tracking URL
      const pixelUrl = new URL("https://ct.pinterest.com/v3/");
      pixelUrl.searchParams.set("tid", config.pinterest.tagId);
      pixelUrl.searchParams.set("event", pinterestEventName);
      pixelUrl.searchParams.set("ed", JSON.stringify({
        value: params.value,
        currency: params.currency,
        order_id: params.transaction_id,
        product_id: params.items?.[0]?.item_id,
        product_name: params.items?.[0]?.item_name,
        search_query: params.search_term,
      }));
      pixelUrl.searchParams.set("cb", eventId);

      await fetch(pixelUrl.toString(), {
        method: "GET",
        mode: "no-cors",
        keepalive: true,
      });

      console.log("[PixelPixel] Pinterest event sent:", pinterestEventName);
    } catch (error) {
      console.error("[PixelPixel] Pinterest error:", error);
    }
  }

  // ============================================
  // Bing UET Tracking
  // ============================================
  async function trackBing(
    eventName: string,
    params: TrackParams,
    eventId: string
  ) {
    if (!config.bing.enabled || !config.bing.tagId) return;

    try {
      // Map to Bing event actions
      const bingEventMap: Record<string, string> = {
        page_view: "page_load",
        view_item: "view_item",
        add_to_cart: "add_to_cart",
        begin_checkout: "begin_checkout",
        purchase: "purchase",
        search: "search",
      };

      const bingEventAction = bingEventMap[eventName] || eventName;

      // Build Bing UET tracking URL
      const pixelUrl = new URL("https://bat.bing.com/action/0");
      pixelUrl.searchParams.set("ti", config.bing.tagId);
      pixelUrl.searchParams.set("evt", "custom");
      pixelUrl.searchParams.set("ea", bingEventAction);
      pixelUrl.searchParams.set("ec", "ecommerce");

      if (params.value) pixelUrl.searchParams.set("gv", String(params.value));
      if (params.currency) pixelUrl.searchParams.set("gc", String(params.currency));
      if (params.transaction_id) pixelUrl.searchParams.set("el", String(params.transaction_id));

      await fetch(pixelUrl.toString(), {
        method: "GET",
        mode: "no-cors",
        keepalive: true,
      });

      console.log("[PixelPixel] Bing event sent:", bingEventAction);
    } catch (error) {
      console.error("[PixelPixel] Bing error:", error);
    }
  }

  // ============================================
  // Unified Tracking Function
  // ============================================
  async function track(
    eventName: string,
    params: TrackParams,
    context?: { email?: string | null }
  ) {
    const eventId = generateEventId();

    // Generate a client ID for GA4 (persistent across sessions ideally)
    const clientId = `${Date.now()}.${Math.floor(Math.random() * 1000000000)}`;

    // Track to all enabled platforms in parallel
    await Promise.all([
      trackGA4(eventName, params, clientId),
      trackMeta(eventName, params, eventId, context?.email ?? undefined),
      trackTikTok(eventName, params, eventId),
      trackPinterest(eventName, params, eventId),
      trackBing(eventName, params, eventId),
    ]);

    // Log for debugging
    console.log(`[PixelPixel] Event tracked: ${eventName}`, { eventId, params });
  }

  // ============================================
  // Subscribe to Shopify Customer Events
  // ============================================

  // Page View
  analytics.subscribe("page_viewed", async (event) => {
    await track("page_view", {
      page_location: event.context.document.location.href,
      page_title: event.context.document.title,
      page_referrer: event.context.document.referrer,
    });
  });

  // Product Viewed
  analytics.subscribe("product_viewed", async (event) => {
    const product = event.data.productVariant;
    await track("view_item", {
      currency: product?.price?.currencyCode || "USD",
      value: safeParseFloat(product?.price?.amount),
      items: [
        {
          item_id: product?.sku || product?.product?.id,
          item_name: product?.product?.title,
          item_variant: product?.title,
          item_brand: product?.product?.vendor,
          price: safeParseFloat(product?.price?.amount),
          quantity: 1,
        },
      ],
    });
  });

  // Collection Viewed
  analytics.subscribe("collection_viewed", async (event) => {
    await track("view_item_list", {
      item_list_id: event.data.collection?.id,
      item_list_name: event.data.collection?.title,
    });
  });

  // Search Submitted
  analytics.subscribe("search_submitted", async (event) => {
    await track("search", {
      search_term: event.data.searchResult?.query,
    });
  });

  // Product Added to Cart
  analytics.subscribe("product_added_to_cart", async (event) => {
    const item = event.data.cartLine;
    await track("add_to_cart", {
      currency: item?.merchandise?.price?.currencyCode || "USD",
      value: safeParseFloat(item?.merchandise?.price?.amount) * (item?.quantity || 1),
      items: [
        {
          item_id: item?.merchandise?.sku || item?.merchandise?.product?.id,
          item_name: item?.merchandise?.product?.title,
          item_variant: item?.merchandise?.title,
          item_brand: item?.merchandise?.product?.vendor,
          price: safeParseFloat(item?.merchandise?.price?.amount),
          quantity: item?.quantity || 1,
        },
      ],
    });
  });

  // Cart Viewed (optional event)
  analytics.subscribe("cart_viewed", async (event) => {
    const cart = event.data.cart;
    await track("view_cart", {
      currency: cart?.cost?.totalAmount?.currencyCode || "USD",
      value: safeParseFloat(cart?.cost?.totalAmount?.amount),
      items: cart?.lines?.map((line) => ({
        item_id: line.merchandise?.sku || line.merchandise?.product?.id,
        item_name: line.merchandise?.product?.title,
        item_variant: line.merchandise?.title,
        price: safeParseFloat(line.merchandise?.price?.amount),
        quantity: line.quantity,
      })),
    });
  });

  // Checkout Started
  analytics.subscribe("checkout_started", async (event) => {
    const checkout = event.data.checkout;
    await track(
      "begin_checkout",
      {
        currency: checkout?.currencyCode || "USD",
        value: safeParseFloat(checkout?.totalPrice?.amount),
        items: checkout?.lineItems?.map((item) => ({
          item_id: item.variant?.sku || item.variant?.product?.id,
          item_name: item.variant?.product?.title,
          item_variant: item.variant?.title,
          price: safeParseFloat(item.variant?.price?.amount),
          quantity: item.quantity,
        })),
      },
      { email: checkout?.email }
    );
  });

  // Payment Info Submitted
  analytics.subscribe("payment_info_submitted", async (event) => {
    const checkout = event.data.checkout;
    await track(
      "add_payment_info",
      {
        currency: checkout?.currencyCode || "USD",
        value: safeParseFloat(checkout?.totalPrice?.amount),
        payment_type: checkout?.transactions?.[0]?.gateway,
      },
      { email: checkout?.email }
    );
  });

  // Checkout Completed (Purchase)
  analytics.subscribe("checkout_completed", async (event) => {
    const checkout = event.data.checkout;
    await track(
      "purchase",
      {
        transaction_id: checkout?.order?.id || checkout?.token,
        currency: checkout?.currencyCode || "USD",
        value: safeParseFloat(checkout?.totalPrice?.amount),
        tax: safeParseFloat(checkout?.totalTax?.amount),
        shipping: safeParseFloat(checkout?.shippingLine?.price?.amount),
        items: checkout?.lineItems?.map((item) => ({
          item_id: item.variant?.sku || item.variant?.product?.id,
          item_name: item.variant?.product?.title,
          item_variant: item.variant?.title,
          price: safeParseFloat(item.variant?.price?.amount),
          quantity: item.quantity,
        })),
      },
      { email: checkout?.email }
    );
  });

  // Log initialization
  const enabledPlatforms = [
    config.ga4.enabled && "GA4",
    config.meta.enabled && "Meta",
    config.tiktok.enabled && "TikTok",
    config.pinterest.enabled && "Pinterest",
    config.bing.enabled && "Bing",
  ].filter(Boolean);

  console.log("[PixelPixel] Web Pixel initialized with platforms:", enabledPlatforms.join(", ") || "None");

  if (enabledPlatforms.length === 0) {
    console.warn("[PixelPixel] No platforms enabled. Configure your platforms in the PixelPixel app.");
  }
});
