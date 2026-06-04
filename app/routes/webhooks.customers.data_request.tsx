import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";

/**
 * GDPR: customers/data_request webhook
 * Called when a customer requests their data
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  console.log(`[GDPR] Received ${topic} from ${shop}`);

  const data = payload as {
    shop_id: number;
    shop_domain: string;
    customer: {
      id: number;
      email: string;
      phone?: string;
    };
    orders_requested: number[];
  };

  // Log the request (in production, you'd email the merchant or queue a job)
  console.log(`[GDPR] Data request for customer ${data.customer.id} (${data.customer.email})`);
  console.log(`[GDPR] Orders requested: ${data.orders_requested.join(", ")}`);

  // For PixelPixel, we store:
  // - tracked_events with hashed customer_id
  // - No PII is stored directly (emails are hashed before storage)

  // Acknowledge the request
  return new Response("OK", { status: 200 });
};
