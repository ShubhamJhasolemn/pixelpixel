import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { markShopUninstalled } from "../services/db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, session, topic } = await authenticate.webhook(request);

  console.log(`[Webhook] Received ${topic} from ${shop}`);

  // Webhook requests can trigger multiple times and after an app has already been uninstalled.
  // If this webhook already ran, the session may have been deleted previously.
  if (session) {
    await db.session.deleteMany({ where: { shop } });
  }

  // Mark shop as uninstalled in our database
  // Don't delete data yet - GDPR shop/redact webhook will handle that 48 hours later
  try {
    await markShopUninstalled(shop);
    console.log(`[Webhook] Marked ${shop} as uninstalled`);
  } catch (error) {
    // Shop might not exist in our DB if they never completed setup
    console.log(`[Webhook] Could not mark shop as uninstalled (may not exist): ${error}`);
  }

  return new Response("OK", { status: 200 });
};
