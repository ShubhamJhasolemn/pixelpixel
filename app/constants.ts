// Shared constants that can be used on both client and server

// Available tracking events
export const TRACKING_EVENTS = [
  { value: "page_view", label: "Page View" },
  { value: "view_item", label: "View Product" },
  { value: "view_item_list", label: "View Category/Collection" },
  { value: "add_to_cart", label: "Add to Cart" },
  { value: "remove_from_cart", label: "Remove from Cart" },
  { value: "begin_checkout", label: "Begin Checkout" },
  { value: "add_payment_info", label: "Add Payment Info" },
  { value: "purchase", label: "Purchase" },
  { value: "search", label: "Search" },
] as const;

export type TrackingEventType = typeof TRACKING_EVENTS[number]["value"];

// Default events for new platforms
export const DEFAULT_EVENTS = ["page_view", "view_item", "add_to_cart", "begin_checkout", "purchase"];

// Platform options for custom events
export const PLATFORM_OPTIONS = [
  { value: "ga4", label: "Google Analytics 4" },
  { value: "meta", label: "Meta (Facebook)" },
  { value: "tiktok", label: "TikTok" },
  { value: "pinterest", label: "Pinterest" },
  { value: "bing", label: "Bing" },
] as const;
