"use client";

/**
 * SecurityInitializer
 *
 * Kept as a minimal, no-op client component so existing imports/layout do not
 * break. Real protections live server-side:
 *   - Row Level Security (Supabase) on every table, scoped per company/role
 *   - Server action auth + file validation (invoice-upload, extract-invoice)
 *   - Security headers in next.config.mjs (X-Frame-Options, X-Content-Type-Options, Referrer-Policy)
 *
 * DevTools / right-click / keyboard blocking has been intentionally removed.
 * It provides no real security, breaks accessibility, and annoys developers
 * and clients reviewing the app.
 */
export default function SecurityInitializer() {
  return null;
}
