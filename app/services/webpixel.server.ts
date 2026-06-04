// Web Pixel registration and settings sync service

type AdminGraphQL = {
  graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response>;
};

// GraphQL query to check if web pixel exists
const GET_WEB_PIXEL = `#graphql
  query GetWebPixel {
    webPixel {
      id
      settings
    }
  }
`;

// GraphQL mutation to create web pixel
const CREATE_WEB_PIXEL = `#graphql
  mutation WebPixelCreate($webPixel: WebPixelInput!) {
    webPixelCreate(webPixel: $webPixel) {
      webPixel {
        id
        settings
      }
      userErrors {
        field
        message
      }
    }
  }
`;

// GraphQL mutation to update web pixel settings
const UPDATE_WEB_PIXEL = `#graphql
  mutation WebPixelUpdate($id: ID!, $webPixel: WebPixelInput!) {
    webPixelUpdate(id: $id, webPixel: $webPixel) {
      webPixel {
        id
        settings
      }
      userErrors {
        field
        message
      }
    }
  }
`;

// Settings interface matching the web pixel extension
interface WebPixelSettings {
  ga4_enabled: string;
  ga4_measurement_id: string;
  meta_enabled: string;
  meta_pixel_id: string;
  tiktok_enabled: string;
  tiktok_pixel_id: string;
  pinterest_enabled: string;
  pinterest_tag_id: string;
  bing_enabled: string;
  bing_uet_tag_id: string;
}

/**
 * Get the current web pixel for this app
 */
export async function getWebPixel(admin: AdminGraphQL): Promise<{ id: string; settings: string } | null> {
  try {
    const response = await admin.graphql(GET_WEB_PIXEL);
    const data = await response.json();
    return data.data?.webPixel || null;
  } catch (error) {
    console.error("[WebPixel] Error getting web pixel:", error);
    return null;
  }
}

/**
 * Create or update the web pixel with the given settings
 */
export async function syncWebPixelSettings(
  admin: AdminGraphQL,
  settings: WebPixelSettings
): Promise<{ success: boolean; errors: string[] }> {
  try {
    // Check if web pixel already exists
    const existingPixel = await getWebPixel(admin);

    const settingsJson = JSON.stringify(settings);

    if (existingPixel) {
      // Update existing pixel
      const response = await admin.graphql(UPDATE_WEB_PIXEL, {
        variables: {
          id: existingPixel.id,
          webPixel: {
            settings: settingsJson,
          },
        },
      });

      const data = await response.json();
      const errors = data.data?.webPixelUpdate?.userErrors || [];

      if (errors.length > 0) {
        console.error("[WebPixel] Update errors:", errors);
        return {
          success: false,
          errors: errors.map((e: { message: string }) => e.message),
        };
      }

      console.log("[WebPixel] Settings updated successfully");
      return { success: true, errors: [] };
    } else {
      // Create new pixel
      const response = await admin.graphql(CREATE_WEB_PIXEL, {
        variables: {
          webPixel: {
            settings: settingsJson,
          },
        },
      });

      const data = await response.json();
      const errors = data.data?.webPixelCreate?.userErrors || [];

      if (errors.length > 0) {
        console.error("[WebPixel] Create errors:", errors);
        return {
          success: false,
          errors: errors.map((e: { message: string }) => e.message),
        };
      }

      console.log("[WebPixel] Created successfully");
      return { success: true, errors: [] };
    }
  } catch (error) {
    console.error("[WebPixel] Error syncing settings:", error);
    return {
      success: false,
      errors: [error instanceof Error ? error.message : "Unknown error"],
    };
  }
}

/**
 * Build web pixel settings from app config
 */
export function buildWebPixelSettings(config: {
  ga4_enabled?: boolean;
  ga4_measurement_id?: string;
  meta_enabled?: boolean;
  meta_pixel_id?: string;
  tiktok_enabled?: boolean;
  tiktok_pixel_id?: string;
  pinterest_enabled?: boolean;
  pinterest_tag_id?: string;
  bing_enabled?: boolean;
  bing_uet_tag_id?: string;
}): WebPixelSettings {
  return {
    ga4_enabled: String(config.ga4_enabled || false),
    ga4_measurement_id: config.ga4_measurement_id || "",
    meta_enabled: String(config.meta_enabled || false),
    meta_pixel_id: config.meta_pixel_id || "",
    tiktok_enabled: String(config.tiktok_enabled || false),
    tiktok_pixel_id: config.tiktok_pixel_id || "",
    pinterest_enabled: String(config.pinterest_enabled || false),
    pinterest_tag_id: config.pinterest_tag_id || "",
    bing_enabled: String(config.bing_enabled || false),
    bing_uet_tag_id: config.bing_uet_tag_id || "",
  };
}
