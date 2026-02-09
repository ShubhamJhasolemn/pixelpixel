import { register } from "@shopify/web-pixels-extension";

register(({ analytics, settings, init }) => {
  // Get settings from app configuration (all settings are strings)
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

  // GA4 tracking
  async function trackGA4(eventName: string, params: Record<string, unknown>) {
    if (!config.ga4.enabled || !config.ga4.measurementId) return;
    console.log("[PixelPixel] GA4 event:", eventName, params);
  }

  // Meta Pixel tracking
  async function trackMeta(eventName: string, params: Record<string, unknown>) {
    if (!config.meta.enabled || !config.meta.pixelId) return;
    try {
      const eventId = generateEventId();
      const payload = new URLSearchParams({
        id: config.meta.pixelId,
        ev: eventName,
        ed: JSON.stringify(params),
        noscript: "1",
        eid: eventId,
      });
      await fetch(`https://www.facebook.com/tr/?${payload.toString()}`, {
        method: "GET",
        mode: "no-cors",
      });
      console.log("[PixelPixel] Meta event:", eventName);
    } catch (error) {
      console.error("[PixelPixel] Meta error:", error);
    }
  }

  // TikTok Pixel tracking
  async function trackTikTok(eventName: string, params: Record<string, unknown>) {
    if (!config.tiktok.enabled || !config.tiktok.pixelId) return;
    console.log("[PixelPixel] TikTok event:", eventName, params);
  }

  // Pinterest Tag tracking
  async function trackPinterest(eventName: string, params: Record<string, unknown>) {
    if (!config.pinterest.enabled || !config.pinterest.tagId) return;
    console.log("[PixelPixel] Pinterest event:", eventName, params);
  }

  // Bing UET tracking
  async function trackBing(eventName: string, params: Record<string, unknown>) {
    if (!config.bing.enabled || !config.bing.tagId) return;
    console.log("[PixelPixel] Bing event:", eventName, params);
  }

  // Unified tracking function
  async function track(eventName: string, params: Record<string, unknown>) {
    const eventId = generateEventId();
    const enrichedParams = { ...params, event_id: eventId };
    await Promise.all([
      trackGA4(eventName, enrichedParams),
      trackMeta(eventName, enrichedParams),
      trackTikTok(eventName, enrichedParams),
      trackPinterest(eventName, enrichedParams),
      trackBing(eventName, enrichedParams),
    ]);
  }

  // Subscribe to Shopify customer events
  analytics.subscribe("page_viewed", async (event) => {
    await track("page_view", {
      page_location: event.context.document.location.href,
      page_title: event.context.document.title,
    });
  });

  analytics.subscribe("product_viewed", async (event) => {
    const product = event.data.productVariant;
    await track("view_item", {
      currency: product?.price?.currencyCode || "USD",
      value: safeParseFloat(product?.price?.amount),
      items: [{
        item_id: product?.product?.id,
        item_name: product?.product?.title,
        item_variant: product?.title,
        price: safeParseFloat(product?.price?.amount),
        quantity: 1,
      }],
    });
  });

  analytics.subscribe("collection_viewed", async (event) => {
    await track("view_item_list", {
      item_list_id: event.data.collection?.id,
      item_list_name: event.data.collection?.title,
    });
  });

  analytics.subscribe("search_submitted", async (event) => {
    await track("search", {
      search_term: event.data.searchResult?.query,
    });
  });

  analytics.subscribe("product_added_to_cart", async (event) => {
    const item = event.data.cartLine;
    await track("add_to_cart", {
      currency: item?.merchandise?.price?.currencyCode || "USD",
      value: safeParseFloat(item?.merchandise?.price?.amount) * (item?.quantity || 1),
      items: [{
        item_id: item?.merchandise?.product?.id,
        item_name: item?.merchandise?.product?.title,
        item_variant: item?.merchandise?.title,
        price: safeParseFloat(item?.merchandise?.price?.amount),
        quantity: item?.quantity || 1,
      }],
    });
  });

  analytics.subscribe("checkout_started", async (event) => {
    const checkout = event.data.checkout;
    await track("begin_checkout", {
      currency: checkout?.currencyCode || "USD",
      value: safeParseFloat(checkout?.totalPrice?.amount),
      items: checkout?.lineItems?.map((item) => ({
        item_id: item.variant?.product?.id,
        item_name: item.variant?.product?.title,
        price: safeParseFloat(item.variant?.price?.amount),
        quantity: item.quantity,
      })),
    });
  });

  analytics.subscribe("checkout_completed", async (event) => {
    const checkout = event.data.checkout;
    await track("purchase", {
      transaction_id: checkout?.order?.id,
      currency: checkout?.currencyCode || "USD",
      value: safeParseFloat(checkout?.totalPrice?.amount),
      tax: safeParseFloat(checkout?.totalTax?.amount),
      items: checkout?.lineItems?.map((item) => ({
        item_id: item.variant?.product?.id,
        item_name: item.variant?.product?.title,
        price: safeParseFloat(item.variant?.price?.amount),
        quantity: item.quantity,
      })),
    });
  });

  analytics.subscribe("payment_info_submitted", async (event) => {
    const checkout = event.data.checkout;
    await track("add_payment_info", {
      currency: checkout?.currencyCode || "USD",
      value: safeParseFloat(checkout?.totalPrice?.amount),
    });
  });

  console.log("[PixelPixel] Web Pixel initialized");
});
