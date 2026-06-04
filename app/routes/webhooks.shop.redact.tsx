import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { deleteShopData } from "../services/db.server";

/**
 * GDPR: shop/redact webhook
 * Called 48 hours after app uninstall to delete all shop data
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { topic, shop, payload } = await authenticate.webhook(request);

  console.log(`[GDPR] Received ${topic} from ${shop}`);

  const data = payload as {
    shop_id: number;
    shop_domain: string;
  };

  try {
    // Delete ALL data for this shop
    await deleteShopData(data.shop_domain);

    console.log(`[GDPR] Deleted all data for shop ${data.shop_domain}`);

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("[GDPR] Error deleting shop data:", error);
    return new Response("Error", { status: 500 });
  }
};
