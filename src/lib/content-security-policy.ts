export function createContentSecurityPolicy(
  nonce: string,
  supabaseUrl?: string,
  isDevelopment = false,
) {
  const supabaseOrigin = supabaseUrl ? new URL(supabaseUrl).origin : null;
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    "https://js.stripe.com",
    "https://*.stripe.com",
    "https://*.stripe.network",
    ...(isDevelopment ? ["'unsafe-eval'"] : []),
  ];
  const connectSources = [
    "'self'",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    "https://api.stripe.com",
    "https://*.stripe.com",
    "https://*.stripe.network",
  ];
  const imageSources = [
    "'self'",
    "data:",
    "blob:",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    "https://*.stripe.com",
    "https://*.stripe.network",
  ];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    `style-src 'self' 'nonce-${nonce}' https://*.stripe.com`,
    "style-src-attr 'unsafe-inline'",
    `img-src ${imageSources.join(" ")}`,
    "font-src 'self' data: https://*.stripe.com",
    `connect-src ${connectSources.join(" ")}`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://*.stripe.com https://*.stripe.network",
    "form-action 'self' https://rc-epay.esewa.com.np",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(isDevelopment ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
