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
 * deployment. If a preset for another club were ever copied in here — during a
 * merge from upstream, say — this site would start rendering that club's
 * colours and history for anyone who reached its slug. These tests fail if
 * that happens.
 *
 * The upstream repo has the mirror-image version of this file, comparing two
 * real presets. Expect a conflict here when merging upstream; keep this copy.
 */

const CLUB = "ninth-circle";

describe("this repo carries no other club's identity", () => {
  it("registers no presets at all", () => {
    // Empty is the intended state: the club is branded from Admin. If a preset
    // is added for THIS club, update the guard below rather than deleting it.
    expect(PRESET_SLUGS).toEqual([]);
  });

  it("every slug resolves to the blank platform preset", () => {
    for (const slug of [CLUB, "silent-souls", "anything-else", "", undefined]) {
      expect(clubPreset(slug)).toBe(PLATFORM_PRESET);
    }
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

  it("every shipped asset comes from the platform set", () => {
    const assets = defaultAssetsFor(CLUB);
    for (const key of BRANDING_ASSET_KEYS) {
      expect(assets[key], key).toMatch(/^\/brand\/(_platform|members)\//);
    }
  });
});

describe("an unbranded club still renders", () => {
  it("resolves a complete palette and asset set from nothing", () => {
    for (const surface of ["public", "portal"] as const) {
      const r = resolveBranding(null, surface, { slug: CLUB });
      for (const [token, value] of Object.entries(r.colors)) {
        expect(value, token).toBeTruthy();
      }
      for (const key of BRANDING_ASSET_KEYS) {
        expect(r.assets[key], key).toBeTruthy();
      }
    }
  });

  it("shows the organization's own name before the placeholder", () => {
    const r = resolveBranding(null, "public", {
      slug: CLUB,
      name: "Ninth Circle MC",
    });
    expect(r.name).toBe("Ninth Circle MC");
    // No stored short name and none in the blank preset, so it is derived.
    expect(r.shortName).toBe("NCM");
  });

  it("leaves the anthem empty so no player is mounted", () => {
    // The layouts skip <MusicPlayer> on an empty id. With one, the embed loads
    // anyway and YouTube shows "This video is unavailable".
    expect(defaultBrandingFor(CLUB, "public").anthemVideoId).toBe("");
  });

  it("a stored branding document overrides everything", () => {
    const r = resolveBranding(
      {
        colors: { ...PLATFORM_PRESET.colors.portal, primary: "#1E5FD9" },
        fonts: PLATFORM_PRESET.fonts,
        orgDisplayName: "Ninth Circle MC",
        assets: { clubPatch: "/api/orgs/x/branding/clubPatch?v=1" },
      },
      "portal",
      { slug: CLUB },
    );
    expect(r.colors.primary).toBe("#1E5FD9");
    expect(r.name).toBe("Ninth Circle MC");
    expect(r.assets.clubPatch).toBe("/api/orgs/x/branding/clubPatch?v=1");
    expect(r.customAssets.has("clubPatch")).toBe(true);
    // Untouched slots still come from the platform set.
    expect(r.assets.characterStage).toBe(PLATFORM_PRESET.assets.characterStage);
  });
});
