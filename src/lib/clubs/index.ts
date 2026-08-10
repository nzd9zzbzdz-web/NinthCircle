import { PLATFORM_PRESET } from "./platform";
import type { ClubPreset } from "./types";

export type { ClubPreset } from "./types";
export { PLATFORM_PRESET } from "./platform";

/**
 * Repo-side club presets, keyed by ORG SLUG.
 *
 * This deployment serves ONE club (see `ORG_SLUG` in src/lib/tenant-lock.ts),
 * and that club is branded entirely from Admin -> Branding, so the registry is
 * empty and every slug resolves to the blank platform preset.
 *
 * Add an entry here only for what Admin cannot reach: the About page story and
 * creed, the home page pillar copy, the Contact page details, the hierarchy
 * plate art, and the hero clip. Copy the shape from `platform.ts`, name the
 * file after the slug, and register it below.
 *
 * Deliberately empty rather than carrying another club's preset: a preset is
 * the one thing in this codebase that can put someone else's identity on this
 * club's pages, and the only guaranteed way it cannot is for it not to be here.
 */
const PRESETS: Record<string, ClubPreset> = {};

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
