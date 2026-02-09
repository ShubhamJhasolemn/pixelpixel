import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

// Handle order webhooks and GDPR compliance webhooks
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  console.log(`Received webhook: ${topic} for shop: ${shop}`);

  switch (topic) {
    case "ORDERS_PAID":
      await handleOrderPaid(shop, payload);
      break;

    case "ORDERS_UPDATED":
      await handleOrderUpdated(shop, payload);
      break;

    case "REFUNDS_CREATE":
      await handleRefundCreated(shop, payload);
      break;

    // GDPR Compliance Webhooks
    case "CUSTOMERS_DATA_REQUEST":
      await handleCustomerDataRequest(shop, payload);
      break;

    case "CUSTOMERS_REDACT":
      await handleCustomerRedact(shop, payload);
      break;

    case "SHOP_REDACT":
      await handleShopRedact(shop, payload);
      break;

    default:
      console.log(`Unhandled webhook topic: ${topic}`);
  }

  return new Response(null, { status: 200 });
};

// Order Handlers
async function handleOrderPaid(shop: string, payload: unknown) {
  const order = payload as {
    id: number;
    order_number: number;
    total_price: string;
    currency: string;
    customer?: { id: number; email: string };
    line_items: Array<{ product_id: number; quantity: number; price: string }>;
  };

  console.log(`Order paid: #${order.order_number} for ${shop}`);

  // TODO: Implement server-side event forwarding
  // 1. Forward to GA4 Measurement Protocol
  // 2. Forward to Meta Conversions API
  // 3. Forward to TikTok Events API
  // 4. Forward to Pinterest Conversions API
  // 5. Log event to Turso for validation

  // For now, just log the order
  console.log(`Order #${order.order_number}: ${order.total_price} ${order.currency}`);
}

async function handleOrderUpdated(shop: string, payload: unknown) {
  const order = payload as { id: number; order_number: number };
  console.log(`Order updated: #${order.order_number} for ${shop}`);

  // TODO: Handle order updates (e.g., shipping, fulfillment)
}

async function handleRefundCreated(shop: string, payload: unknown) {
  const refund = payload as {
    id: number;
    order_id: number;
    refund_line_items: Array<{ line_item_id: number; quantity: number }>;
  };

  console.log(`Refund created for order ${refund.order_id} for ${shop}`);

  // TODO: Send refund events to platforms for revenue adjustment
}

// GDPR Compliance Handlers
async function handleCustomerDataRequest(shop: string, payload: unknown) {
  const request = payload as {
    shop_id: number;
    shop_domain: string;
    orders_requested: number[];
    customer: { id: number; email: string; phone: string };
  };

  console.log(`Customer data request for shop: ${shop}`);
  console.log(`Customer email: ${request.customer.email}`);

  // TODO: Implement data export
  // 1. Query Turso for all events associated with this customer
  // 2. Package data in a format suitable for delivery
  // 3. Respond via Shopify's data request API

  // For compliance, we must respond within 30 days
  // The actual data should be sent to the customer through
  // the mechanism specified by Shopify
}

async function handleCustomerRedact(shop: string, payload: unknown) {
  const request = payload as {
    shop_id: number;
    shop_domain: string;
    customer: { id: number; email: string; phone: string };
    orders_to_redact: number[];
  };

  console.log(`Customer redact request for shop: ${shop}`);
  console.log(`Customer ID to redact: ${request.customer.id}`);

  // TODO: Implement customer data deletion
  // 1. Delete all tracked_events for this customer from Turso
  // 2. Delete any attribution data for this customer
  // 3. Log the deletion for compliance records
}

async function handleShopRedact(shop: string, payload: unknown) {
  const request = payload as {
    shop_id: number;
    shop_domain: string;
  };

  console.log(`Shop redact request for: ${shop}`);

  // TODO: Implement shop data deletion
  // This is called 48 hours after app uninstall
  // 1. Delete ALL data for this shop from Turso
  // 2. Delete all metaobjects (handled automatically by Shopify for app-owned)
  // 3. Clean up any external references
}
