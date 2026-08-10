import { NINTH_CIRCLE_PRESET } from "./ninth-circle";
import { PLATFORM_PRESET } from "./platform";
import type { ClubPreset } from "./types";

export type { ClubPreset } from "./types";
export { PLATFORM_PRESET } from "./platform";

/**
 * Repo-side club presets, keyed by ORG SLUG.
 *
 * This deployment serves ONE club (see `ORG_SLUG` in src/lib/tenant-lock.ts),
 * and only that club has an entry here. Every other slug resolves to the blank
 * platform preset.
 *
 * A preset is a STARTING POINT, never the last word: `resolveBranding` folds
 * the org's Firestore document over it, so anything saved in Admin -> Branding
 * wins. Carrying the palette here as well is what makes a club render as
 * itself before an admin has saved anything, and again after a reseed.
 *
 * Only THIS club's preset belongs here. A preset is the one thing in this
 * codebase that can put someone else's identity on these pages, so another
 * club's file must never be added: the only guaranteed way it cannot leak is
 * for it not to be here. Copy the shape from `platform.ts`, name the file
 * after the slug, and register it below.
 */
const PRESETS: Record<string, ClubPreset> = {
  "ninth-circle": NINTH_CIRCLE_PRESET,
};

/**
 * The preset for a slug, or the blank one.
 *
 * Never throws and never guesses: an unknown slug gets `PLATFORM_PRESET`, so
 * the failure mode of a missing preset is an unbranded site rather than
 * another club's branding.
 */
export function clubPreset(slug: string | null | undefined): ClubPreset {
  if (!slug) return PLATFORM_PRESET;
  return PRESETS[slug] ?? PLATFORM_PRESET;
}

/** Slugs with a preset in the repo. Used by the seed/bootstrap scripts. */
export const PRESET_SLUGS = Object.keys(PRESETS);
