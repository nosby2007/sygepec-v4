// What a plan may do in the Website Studio, on top of the existing plans (lib/plans.js). No
// price or product is defined here. Today every capability comes with the public page, which
// every plan includes; moving one to a higher plan later is a one-line change, and the server
// already refuses what the plan does not include (lib/website.js).
import { allows, upgradeMessage } from "@/lib/plans";

// capability: the plan feature it needs, or null while it is not offered to anyone.
export const WEBSITE_CAPABILITIES = {
  STUDIO: "PUBLIC_PAGE",
  TEMPLATES: "PUBLIC_PAGE",
  THEME: "PUBLIC_PAGE",
  SECTIONS: "PUBLIC_PAGE",
  HISTORY: "PUBLIC_PAGE",
  // Documented for later, switched off for everyone (docs/INNOVACARE-WEBSITE-STUDIO-V1.md).
  CUSTOM_DOMAIN: null,
  HIDE_BRANDING: null,
};

export function websiteCapabilities(entitlement) {
  return Object.fromEntries(Object.entries(WEBSITE_CAPABILITIES).map(([key, feature]) => [key, Boolean(feature) && allows(entitlement, feature)]));
}

// The message when a change needs a capability the plan does not have, else null. `next` and
// `live` are configs: what is already published stays allowed after a downgrade.
const PARTS = { TEMPLATES: "template", THEME: "theme", SECTIONS: "sections" };
export function capabilityProblem(capabilities, next, live) {
  if (!capabilities.STUDIO) return upgradeMessage(WEBSITE_CAPABILITIES.STUDIO);
  for (const [key, part] of Object.entries(PARTS)) {
    if (!capabilities[key] && JSON.stringify(next[part]) !== JSON.stringify(live[part])) return upgradeMessage(WEBSITE_CAPABILITIES[key]);
  }
  return null;
}
