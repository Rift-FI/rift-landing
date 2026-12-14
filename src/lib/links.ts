/**
 * Every outbound link the landing page uses, in one place.
 * DOCS_URL is a placeholder until the docs are hosted: change it here only.
 */
export const APP_URL = "https://wallet.riftfi.com";
export const DOCS_URL = "/docs";
export const CONTACT_EMAIL = "amschel@riftfi.com";
export const CONTACT_HREF = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Rift Wallets")}`;
/** Yield (LP pool): invite-only, its own site. */
export const YIELD_URL = "https://lp.riftfi.com";

/**
 * Backend base for the Partner dashboard API (device-link + earnings).
 * Override with VITE_PARTNER_API at build time; defaults to the production
 * API host. Partner endpoints live under `${PARTNER_API}/v1/partners/...`.
 */
export const PARTNER_API = (
  import.meta.env.VITE_PARTNER_API || "https://api.riftfi.com"
).replace(/\/$/, "");

/** The Android app on Google Play. */
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=xyz.riftfi.wallet";

/**
 * Partner logos for the strip under the hero. Empty on purpose: add only
 * partners who have agreed to be named. The strip hides itself when empty.
 * Example: { name: "Circle", src: "/partners/circle.png", width: 96 }
 */
export const PARTNERS: { name: string; src: string; width: number }[] = [];
