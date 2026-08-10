import { describe, expect, it } from "vitest";
import { PLATFORM_PRESET, PRESET_SLUGS, clubPreset } from "@/lib/clubs";
import { defaultAssetsFor, defaultBrandingFor } from "@/lib/branding-defaults";
import { resolveBranding } from "@/lib/branding-resolve";
import { BRANDING_ASSET_KEYS } from "@/lib/types";

/**
 * This deployment serves ONE club, so the isolation property it needs is the
 * inverse of the one upstream tests: not "club A cannot see club B's branding"
 * but "this repo contains no club's branding except its own".
 *
 * That matters because the orgs share a Firestore database with the upstream
 * deployment. If a preset for another club were ever copied in here (during a
 * merge from upstream, say) this site would start rendering that club's
 * colours and history for anyone who reached its slug. These tests fail if
 * that happens.
 *
 * The upstream repo has the mirror-image version of this file, comparing two
 * real presets. Expect a conflict here when merging upstream; keep this copy.
 */

const CLUB = "ninth-circle";
/**
 * A slug with no preset. This is what EVERY other club in the shared database
 * looks like from inside this repo, and the cases below that say "unbranded"
 * mean this, not `CLUB`.
 */
const STRANGER = "some-other-club";

describe("this repo carries no other club's identity", () => {
  it("registers this club's preset and nothing else", () => {
    // One entry, and it is ours. A second name appearing here is the exact
    // failure this file exists to catch, so assert the whole list rather than
    // that it merely contains the club.
    expect(PRESET_SLUGS).toEqual([CLUB]);
  });

  it("every other slug resolves to the blank platform preset", () => {
    for (const slug of [STRANGER, "silent-souls", "", undefined]) {
      expect(clubPreset(slug)).toBe(PLATFORM_PRESET);
    }
  });

  it("this club resolves to its own preset", () => {
    expect(clubPreset(CLUB)).not.toBe(PLATFORM_PRESET);
    expect(clubPreset(CLUB).slug).toBe(CLUB);
  });

  it("the blank preset carries no club copy", () => {
    const { copy, contact } = PLATFORM_PRESET;
    expect(copy.story).toEqual([]);
    expect(copy.creed).toEqual([]);
    expect(copy.values).toEqual([]);
    expect(copy.closingHeading).toBe("");
    expect(contact.addressLines).toEqual([]);
    expect(contact.hours).toEqual([]);
  });

  it("the blank preset has no hierarchy plate and no hero clip", () => {
    // Both are repo-only art. Null keeps the stacked officer panel and the
    // poster image, rather than reaching for a file that is not ours.
    expect(PLATFORM_PRESET.plateArt).toBeNull();
    expect(PLATFORM_PRESET.heroVideo).toBeNull();
  });

  it("this club ships no art of its own yet, and none of anyone else's", () => {
    // The club's palette is its own, but until its files land in
    // `public/brand/ninth-circle/` every slot points at the neutral generated
    // set. A path naming another club is the thing being guarded against.
    const assets = defaultAssetsFor(CLUB);
    for (const key of BRANDING_ASSET_KEYS) {
      // The plate is the one slot where "nothing" is the real answer.
      if (key === "plateArt") continue;
      expect(assets[key], key).toMatch(/^\/brand\/(_platform|ninth-circle|members)\//);
    }
  });

  it("this club borrows no plate art or hero clip", () => {
    expect(clubPreset(CLUB).plateArt).toBeNull();
    expect(clubPreset(CLUB).heroVideo).toBeNull();
    // In the asset map that null is spelled "", and it must survive
    // resolution: a truthy fallback here would be another club's engraving.
    expect(defaultAssetsFor(CLUB).plateArt).toBe("");
    expect(resolveBranding(null, "portal", { slug: CLUB }).assets.plateArt).toBe("");
    expect(resolveBranding(null, "portal", { slug: STRANGER }).assets.plateArt).toBe("");
  });
});

describe("this club renders as itself before anything is saved", () => {
  it("puts its own palette on both surfaces", () => {
    const brass = clubPreset(CLUB).colors.portal.primary;
    for (const surface of ["public", "portal"] as const) {
      const r = resolveBranding(null, surface, { slug: CLUB });
      expect(r.colors.primary).toBe(brass);
    }
  });

  it("keeps the portal's structure neutral and lets the shopfront tint its own", () => {
    // The rule is portal-side. THERE the accent is spent on state, so a border
    // mixed from the club colour would put brass on every panel before a
    // component asked for it, and it holds because it is enforced at the token.
    // The public site is one long piece of art whose structure is part of the
    // picture, so the same restraint reads as unfinished rather than as
    // restraint. Asserted as two different values so collapsing them back into
    // one shared palette fails here.
    const portal = resolveBranding(null, "portal", { slug: CLUB });
    const shopfront = resolveBranding(null, "public", { slug: CLUB });
    expect(portal.colors.border).toMatch(/^rgba\(231,\s*223,\s*207/);
    expect(shopfront.colors.border).toMatch(/^rgba\(192,\s*143,\s*60/);
    expect(portal.colors.border).not.toBe(shopfront.colors.border);
  });

  it("carries no creed, mission or story it did not write", () => {
    // Blank beats invented. A placeholder sitting in a tagline slot reads as
    // finished copy nobody signed off.
    const preset = clubPreset(CLUB);
    expect(preset.identity.publicTagline).toBe("");
    expect(preset.identity.mission).toBe("");
    expect(preset.copy.story).toEqual([]);
    expect(preset.copy.creed).toEqual([]);
  });

  it("heads the chain of command with a structural word and no borrowed line", () => {
    // The heading is the shape of the page, like the pillar titles, so it is
    // never empty on screen. The blurb under it is somebody's writing, and an
    // empty one renders nothing at all, which is what an unwritten line should
    // do. A sentence appearing here that this club did not write is the leak.
    for (const surface of ["public", "portal"] as const) {
      const r = resolveBranding(null, surface, { slug: CLUB });
      expect(r.chainTitle).toBeTruthy();
      expect(r.chainBlurb).toBe("");
    }
    // An unbranded club gets the blank preset's own structural line, which
    // says only what the section is. It must not be a club's writing.
    const stranger = resolveBranding(null, "portal", { slug: STRANGER });
    expect(stranger.chainTitle).toBe(PLATFORM_PRESET.identity.chainTitle);
    expect(stranger.chainBlurb).toBe(PLATFORM_PRESET.identity.chainBlurb);
  });

  it("leaves the anthem empty so no player is mounted", () => {
    // The layouts skip <MusicPlayer> on an empty id. With one, the embed loads
    // anyway and YouTube shows "This video is unavailable".
    expect(defaultBrandingFor(CLUB, "public").anthemVideoId).toBe("");
  });
});

describe("an unbranded club still renders", () => {
  it("resolves a complete palette and asset set from nothing", () => {
    for (const surface of ["public", "portal"] as const) {
      const r = resolveBranding(null, surface, { slug: STRANGER });
      for (const [token, value] of Object.entries(r.colors)) {
        expect(value, token).toBeTruthy();
      }
      for (const key of BRANDING_ASSET_KEYS) {
        // Except the plate: an unbranded club has none, and the Brotherhood
        // page falls back to the stacked panel rather than to borrowed art.
        if (key === "plateArt") continue;
        expect(r.assets[key], key).toBeTruthy();
      }
    }
  });

  it("shows the organization's own name before the placeholder", () => {
    const r = resolveBranding(null, "public", {
      slug: STRANGER,
      name: "Ninth Circle MC",
    });
    expect(r.name).toBe("Ninth Circle MC");
    // No stored short name and none in the blank preset, so it is derived.
    expect(r.shortName).toBe("NCM");
  });

  it("a stored branding document overrides everything", () => {
    const r = resolveBranding(
      {
        colors: { ...PLATFORM_PRESET.colors.portal, primary: "#1E5FD9" },
        fonts: PLATFORM_PRESET.fonts,
        orgDisplayName: "Ninth Circle MC",
        chainTitle: "The Table",
        chainBlurb: "",
        assets: {
          clubPatch: "/api/orgs/x/branding/clubPatch?v=1",
          plateArt: "/api/orgs/x/branding/plateArt?v=1",
        },
      },
      "portal",
      { slug: CLUB },
    );
    expect(r.colors.primary).toBe("#1E5FD9");
    expect(r.name).toBe("Ninth Circle MC");
    expect(r.chainTitle).toBe("The Table");
    // An empty blurb is a choice and survives; an empty TITLE would not.
    expect(r.chainBlurb).toBe("");
    // A club with no plate of its own can still upload one and get the art.
    expect(r.assets.plateArt).toBe("/api/orgs/x/branding/plateArt?v=1");
    expect(r.assets.clubPatch).toBe("/api/orgs/x/branding/clubPatch?v=1");
    expect(r.customAssets.has("clubPatch")).toBe(true);
    // Untouched slots still come from the club's own preset.
    expect(r.assets.characterStage).toBe(clubPreset(CLUB).assets.characterStage);
  });
});
