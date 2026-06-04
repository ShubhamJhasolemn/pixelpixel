declare module "*.css";

// Shopify Polaris Web Components - extend to allow custom props
declare namespace JSX {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type AnyProps = Record<string, any>;

  interface IntrinsicElements {
    // Navigation
    "s-app-nav": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "s-link": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { href?: string; target?: string }, HTMLElement>;

    // Layout
    "s-page": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { heading?: string }, HTMLElement>;
    "s-section": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { heading?: string; slot?: string }, HTMLElement>;
    "s-stack": AnyProps;
    "s-box": AnyProps;

    // Form elements
    "s-text-field": AnyProps;
    "s-select": AnyProps;
    "s-checkbox": AnyProps;
    "s-button": AnyProps;
    "s-button-group": AnyProps;

    // Typography
    "s-heading": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "s-paragraph": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { tone?: string }, HTMLElement>;
    "s-text": AnyProps;

    // Lists
    "s-unordered-list": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;
    "s-list-item": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>;

    // Feedback
    "s-banner": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { tone?: string }, HTMLElement>;
    "s-badge": React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement> & { tone?: string }, HTMLElement>;

    // Catch-all for any other s- prefixed elements
    [elemName: `s-${string}`]: AnyProps;
  }
}
