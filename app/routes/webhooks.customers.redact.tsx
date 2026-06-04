import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { deleteCustomerData } from "../services/db.server";

/**
 * GDPR: customers/redact webhook
 * Called when a customer's data must be deleted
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
    orders_to_redact: number[];
  };

  try {
    // Hash the customer ID the same way we store it
    const hashedCustomerId = await hashCustomerId(String(data.customer.id));

    // Delete all events for this customer
    await deleteCustomerData(shop, hashedCustomerId);

    console.log(`[GDPR] Deleted data for customer ${data.customer.id} from ${shop}`);

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[GDPR] Error deleting customer data:", error);
    return new Response("Error", { status: 500 });
  }
};

async function hashCustomerId(customerId: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(customerId);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
}
