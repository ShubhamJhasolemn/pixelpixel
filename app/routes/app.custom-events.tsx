import type { LoaderFunctionArgs, ActionFunctionArgs, HeadersFunction } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import {
  getCustomEvents,
  createCustomEvent,
  updateCustomEvent,
  deleteCustomEvent,
  type PixelPixelCustomEvent,
} from "../services/metaobjects.server";
import { PLATFORM_OPTIONS } from "../constants";
import { useState, useEffect } from "react";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const customEvents = await getCustomEvents(admin);
  return { customEvents };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const intent = formData.get("intent") as string;

  if (intent === "create") {
    const eventName = formData.get("event_name") as string;
    const triggerType = formData.get("trigger_type") as PixelPixelCustomEvent["trigger_type"];
    const cssSelector = formData.get("css_selector") as string;
    const urlPattern = formData.get("url_pattern") as string;
    const scrollPercentage = formData.get("scroll_percentage") as string;
    const platforms = formData.getAll("platforms") as string[];
    const enabled = formData.get("enabled") === "on";

    const errors: string[] = [];
    if (!eventName?.trim()) {
      errors.push("Event name is required");
    }
    if (platforms.length === 0) {
      errors.push("Select at least one platform");
    }
    if (triggerType === "click" && !cssSelector?.trim()) {
      errors.push("CSS selector is required for click events");
    }
    if (triggerType === "page_view" && !urlPattern?.trim()) {
      errors.push("URL pattern is required for page view events");
    }
    if (triggerType === "form_submit" && !cssSelector?.trim()) {
      errors.push("CSS selector is required for form submit events");
    }
    if (triggerType === "scroll_depth") {
      if (!scrollPercentage) {
        errors.push("Scroll percentage is required for scroll depth events");
      } else {
        const pct = parseInt(scrollPercentage, 10);
        if (isNaN(pct) || pct < 1 || pct > 100) {
          errors.push("Scroll percentage must be between 1 and 100");
        }
      }
    }

    if (errors.length > 0) {
      return { success: false, errors, intent: "create" };
    }

    const result = await createCustomEvent(admin, {
      event_name: eventName,
      trigger_type: triggerType,
      css_selector: cssSelector || undefined,
      url_pattern: urlPattern || undefined,
      scroll_percentage: scrollPercentage ? parseInt(scrollPercentage, 10) : undefined,
      platforms,
      enabled,
    });

    return { success: result.success, errors: result.errors, intent: "create" };
  }

  if (intent === "delete") {
    const eventId = formData.get("event_id") as string;
    const result = await deleteCustomEvent(admin, eventId);
    return { success: result.success, errors: result.errors, intent: "delete" };
  }

  if (intent === "toggle") {
    const eventId = formData.get("event_id") as string;
    const enabled = formData.get("enabled") === "true";
    const result = await updateCustomEvent(admin, eventId, { enabled });
    return { success: result.success, errors: result.errors, intent: "toggle" };
  }

  return { success: false, errors: ["Unknown action"], intent };
};

// Styles
const inputStyles: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: "14px",
  border: "1px solid #c4cdd5",
  borderRadius: "4px",
  marginTop: "4px",
};

const selectStyles: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  fontSize: "14px",
  border: "1px solid #c4cdd5",
  borderRadius: "4px",
  backgroundColor: "#fff",
};

const labelStyles: React.CSSProperties = {
  display: "block",
  fontSize: "14px",
  fontWeight: 500,
  marginBottom: "4px",
};

const checkboxContainerStyles: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  marginBottom: "8px",
};

const sectionBoxStyles: React.CSSProperties = {
  padding: "16px",
  border: "1px solid #e1e3e5",
  borderRadius: "8px",
  marginBottom: "16px",
  backgroundColor: "#fafbfb",
};

const eventCardStyles: React.CSSProperties = {
  padding: "16px",
  border: "1px solid #e1e3e5",
  borderRadius: "8px",
  marginBottom: "12px",
  backgroundColor: "#fff",
};

export default function CustomEvents() {
  const { customEvents } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const isSubmitting = fetcher.state === "submitting";

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [triggerType, setTriggerType] = useState<string>("click");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["ga4"]);

  const handlePlatformChange = (platform: string, checked: boolean) => {
    if (checked) {
      setSelectedPlatforms([...selectedPlatforms, platform]);
    } else {
      setSelectedPlatforms(selectedPlatforms.filter(p => p !== platform));
    }
  };

  // Reset form after successful creation
  useEffect(() => {
    if (fetcher.data?.success && fetcher.data?.intent === "create") {
      setTriggerType("click");
      setSelectedPlatforms(["ga4"]);
      setShowCreateForm(false);
    }
  }, [fetcher.data]);

  return (
    <s-page heading="Custom Events">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={() => setShowCreateForm(!showCreateForm)}
      >
        {showCreateForm ? "Cancel" : "Create Event"}
      </s-button>

      {fetcher.data?.success === false && fetcher.data?.errors?.length > 0 && (
        <s-banner tone="critical">
          <s-unordered-list>
            {fetcher.data.errors.map((error: string, i: number) => (
              <s-list-item key={i}>{error}</s-list-item>
            ))}
          </s-unordered-list>
        </s-banner>
      )}

      {fetcher.data?.success === true && (
        <s-banner tone="success">
          {fetcher.data.intent === "create" && "Custom event created successfully!"}
          {fetcher.data.intent === "delete" && "Custom event deleted!"}
          {fetcher.data.intent === "toggle" && "Event updated!"}
        </s-banner>
      )}

      {showCreateForm && (
        <div style={sectionBoxStyles}>
          <h3 style={{ margin: "0 0 16px 0", fontSize: "16px", fontWeight: 600 }}>Create Custom Event</h3>
          <fetcher.Form method="post">
            <input type="hidden" name="intent" value="create" />

            <div style={{ marginBottom: "16px" }}>
              <label style={labelStyles}>Event Name *</label>
              <input
                type="text"
                name="event_name"
                placeholder="e.g., newsletter_signup, video_play"
                required
                style={inputStyles}
              />
            </div>

            <div style={{ marginBottom: "16px" }}>
              <label style={labelStyles}>Trigger Type</label>
              <select
                name="trigger_type"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value)}
                style={selectStyles}
              >
                <option value="click">Click</option>
                <option value="page_view">Page View</option>
                <option value="form_submit">Form Submit</option>
                <option value="scroll_depth">Scroll Depth</option>
              </select>
            </div>

            {(triggerType === "click" || triggerType === "form_submit") && (
              <div style={{ marginBottom: "16px" }}>
                <label style={labelStyles}>CSS Selector *</label>
                <input
                  type="text"
                  name="css_selector"
                  placeholder={triggerType === "click"
                    ? "e.g., .newsletter-button, #signup-form button"
                    : "e.g., #contact-form, .signup-form"}
                  required
                  style={inputStyles}
                />
                <p style={{ fontSize: "12px", color: "#6d7175", marginTop: "4px" }}>
                  The CSS selector to match the element
                </p>
              </div>
            )}

            {triggerType === "page_view" && (
              <div style={{ marginBottom: "16px" }}>
                <label style={labelStyles}>URL Pattern *</label>
                <input
                  type="text"
                  name="url_pattern"
                  placeholder="e.g., /thank-you, /checkout/*, /products/*"
                  required
                  style={inputStyles}
                />
                <p style={{ fontSize: "12px", color: "#6d7175", marginTop: "4px" }}>
                  Use * as wildcard. Event fires when URL matches this pattern.
                </p>
              </div>
            )}

            {triggerType === "scroll_depth" && (
              <div style={{ marginBottom: "16px" }}>
                <label style={labelStyles}>Scroll Percentage (1-100) *</label>
                <input
                  type="number"
                  name="scroll_percentage"
                  min="1"
                  max="100"
                  placeholder="e.g., 50, 75, 100"
                  required
                  style={inputStyles}
                />
                <p style={{ fontSize: "12px", color: "#6d7175", marginTop: "4px" }}>
                  Event fires when user scrolls to this percentage of the page
                </p>
              </div>
            )}

            <div style={{ marginBottom: "16px", padding: "12px", backgroundColor: "#f6f6f7", borderRadius: "4px" }}>
              <div style={{ fontWeight: 600, marginBottom: "8px" }}>Send to Platforms *</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "8px" }}>
                {PLATFORM_OPTIONS.map((platform) => (
                  <div key={platform.value} style={checkboxContainerStyles}>
                    <input
                      type="checkbox"
                      id={`platform_${platform.value}`}
                      name="platforms"
                      value={platform.value}
                      checked={selectedPlatforms.includes(platform.value)}
                      onChange={(e) => handlePlatformChange(platform.value, e.target.checked)}
                      style={{ width: "16px", height: "16px" }}
                    />
                    <label htmlFor={`platform_${platform.value}`} style={{ fontSize: "14px", cursor: "pointer" }}>
                      {platform.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: "16px" }}>
              <div style={checkboxContainerStyles}>
                <input
                  type="checkbox"
                  id="enabled"
                  name="enabled"
                  defaultChecked
                  style={{ width: "16px", height: "16px" }}
                />
                <label htmlFor="enabled" style={{ fontSize: "14px", cursor: "pointer" }}>
                  Enable this event immediately
                </label>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#000",
                  color: "#fff",
                  border: "none",
                  borderRadius: "4px",
                  fontSize: "14px",
                  fontWeight: 500,
                  cursor: isSubmitting ? "wait" : "pointer",
                  opacity: isSubmitting ? 0.7 : 1,
                }}
              >
                {isSubmitting ? "Creating..." : "Create Event"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#f0f0f0",
                  color: "#333",
                  border: "none",
                  borderRadius: "4px",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </fetcher.Form>
        </div>
      )}

      <s-section heading="Your Custom Events">
        {customEvents.length === 0 ? (
          <div style={{ ...sectionBoxStyles, textAlign: "center" }}>
            <p style={{ marginBottom: "16px", color: "#6d7175" }}>
              No custom events yet. Create your first custom event to track specific user interactions.
            </p>
            {!showCreateForm && (
              <button
                onClick={() => setShowCreateForm(true)}
                style={{
                  padding: "10px 20px",
                  backgroundColor: "#000",
                  color: "#fff",
                  border: "none",
                  borderRadius: "4px",
                  fontSize: "14px",
                  cursor: "pointer",
                }}
              >
                Create Your First Event
              </button>
            )}
          </div>
        ) : (
          <div>
            {customEvents.map((event) => (
              <div key={event.id} style={eventCardStyles}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
                  <div>
                    <h4 style={{ margin: "0 0 4px 0", fontSize: "16px", fontWeight: 600 }}>{event.event_name}</h4>
                    <span style={{
                      display: "inline-block",
                      padding: "2px 8px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      fontWeight: 500,
                      backgroundColor: event.enabled ? "#d4edda" : "#f0f0f0",
                      color: event.enabled ? "#155724" : "#6d7175",
                    }}>
                      {event.enabled ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <fetcher.Form method="post" style={{ display: "inline" }}>
                      <input type="hidden" name="intent" value="toggle" />
                      <input type="hidden" name="event_id" value={event.id} />
                      <input type="hidden" name="enabled" value={event.enabled ? "false" : "true"} />
                      <button
                        type="submit"
                        style={{
                          padding: "6px 12px",
                          backgroundColor: "#f0f0f0",
                          color: "#333",
                          border: "none",
                          borderRadius: "4px",
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        {event.enabled ? "Disable" : "Enable"}
                      </button>
                    </fetcher.Form>
                    <fetcher.Form method="post" style={{ display: "inline" }}>
                      <input type="hidden" name="intent" value="delete" />
                      <input type="hidden" name="event_id" value={event.id} />
                      <button
                        type="submit"
                        style={{
                          padding: "6px 12px",
                          backgroundColor: "#fff",
                          color: "#d32f2f",
                          border: "1px solid #d32f2f",
                          borderRadius: "4px",
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        Delete
                      </button>
                    </fetcher.Form>
                  </div>
                </div>
                <p style={{ margin: "0 0 4px 0", fontSize: "13px", color: "#6d7175" }}>
                  <strong>Trigger:</strong> {event.trigger_type.replace("_", " ")}
                  {event.css_selector && <> | <strong>Selector:</strong> {event.css_selector}</>}
                  {event.url_pattern && <> | <strong>URL:</strong> {event.url_pattern}</>}
                  {event.scroll_percentage && <> | <strong>Scroll:</strong> {event.scroll_percentage}%</>}
                </p>
                <p style={{ margin: 0, fontSize: "13px", color: "#6d7175" }}>
                  <strong>Platforms:</strong> {event.platforms.length > 0 ? event.platforms.join(", ").toUpperCase() : "None"}
                </p>
              </div>
            ))}
          </div>
        )}
      </s-section>

      <s-section slot="aside" heading="About Custom Events">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Custom events let you track specific user interactions beyond standard e-commerce events.
          </s-paragraph>

          <s-heading>Trigger Types:</s-heading>
          <s-unordered-list>
            <s-list-item>
              <strong>Click:</strong> Fires when user clicks an element
            </s-list-item>
            <s-list-item>
              <strong>Page View:</strong> Fires on specific URLs
            </s-list-item>
            <s-list-item>
              <strong>Form Submit:</strong> Fires on form submission
            </s-list-item>
            <s-list-item>
              <strong>Scroll Depth:</strong> Fires at scroll percentage
            </s-list-item>
          </s-unordered-list>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
