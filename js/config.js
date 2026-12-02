// Where the app is published (GitHub Pages, see tools/deploy.mjs).
export const SITE_URL = 'https://vincemtl.github.io/expense-checker/';

// The on/off switch read by every copy of the app (tools/status.mjs changes it). The web app reads its own copy;
// the single desktop file (opened from disk) reads the published one.
export const STATUS_URL =
  globalThis.location && /^https?:$/.test(globalThis.location.protocol) ? new URL('status.json', globalThis.location.href).href : `${SITE_URL}status.json`;

// ---- Membership (license.js). Off until launch: with MEMBERSHIP_REQUIRED false the app works as before, and the
// Membership section of Settings only lets a key be added.
export const MEMBERSHIP_REQUIRED = false;
// Public key that checks the membership keys (`npm run license -- init` writes it here).
export const LICENSE_PUBLIC_JWK = {"kty":"EC","crv":"P-256","x":"-EqtVT8QvmpBX3xk9D7VSgNEJHtFvdkKXL66FFfxVvQ","y":"hhdCnNiRZT2hdv2sT1kSlh6RXMji6AfeWqJf-UPuaJs"};
// The Expense Checker server (server/worker.js) that issues and renews keys, e.g. 'https://expense-checker-api.<you>.workers.dev'.
export const LICENSE_API = '';
// The Stripe Payment Link of the yearly membership (with the "Employee number" field).
export const PAYMENT_LINK = '';
