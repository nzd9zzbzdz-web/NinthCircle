import type { BrandingColors } from "@/lib/types";
import type { ClubPreset } from "./types";

/**
 * The Ninth Circle MC, San Andreas.
 *
 * Read off the club's back patch: black leather, antique brass lettering, and
 * the bone of the reaper's skull. Three notes, and the whole palette is mixed
 * from them.
 *
 * The two surfaces deliberately DIVERGE in one place: what the structure is
 * tinted with. In the portal the accent is spent on state (the active nav
 * item, hover, officer standing, counts that matter) and every border, divider
 * and panel edge takes the bone neutral, which is enforced at the token
 * because a brass `--border` would put gold on every bordered thing in the
 * club before a component asked for it. The public shopfront is under no such
 * rule: it is one long piece of art, its structure is part of the picture, and
 * a flat neutral there reads as unfinished rather than as restraint.
 */

/** Antique brass, the colour of the lettering on the rockers. */
const BRASS = "#C08F3C";
/** Aged bone, the skull and the stitching. Neutral for this club. */
const BONE = "#E7DFCF";

/** What both surfaces agree on: the grounds, the metal, and the alert. */
const SHARED = {
  // Warm void rather than a cool near-black: brass on a blue-black ground
  // reads green, and the patch's canvas is black leather, not slate. Taken
  // this dark on purpose so lit artwork has something to sit against; a
  // lighter ground flattens the whole page into one grey.
  background: "#060504",
  foreground: BONE,
  card: "#15130F",
  cardForeground: BONE,
  primary: BRASS,
  // Near-black, not white. Bone on brass fails contrast at body sizes.
  primaryForeground: "#120E06",
  // Deliberately NOT brass. An alert has to be distinguishable from a heading,
  // and a club whose accent is gold has no warning colour of its own.
  destructive: "#B03A34",
  // Focus IS a state, so the ring earns the accent.
  ring: BRASS,
  // A shade hotter than `primary`, so a hovered card blooms rather than just
  // repeating the button colour.
  glow: "#D8A34A",
  elevated: "#1C1913",
  secondaryForeground: BONE,
  mutedForeground: "#A79B85",
  accentForeground: BONE,
} as const;

/**
 * Portal: structure is neutral, so the accent means something when it appears.
 * Bone at low alpha on every edge, and the rail sits BELOW the page so it
 * reads as a wall the room is cut into rather than as a floating card.
 */
const portalColors: BrandingColors = {
  ...SHARED,
  secondary: "#1A1712",
  muted: "#1A1712",
  accent: "#241F16",
  border: "rgba(231,223,207,0.13)",
  input: "rgba(231,223,207,0.20)",
  sidebar: "#030302",
  sidebarBorder: "rgba(231,223,207,0.14)",
};

/**
 * Public shopfront: the club colour is allowed into the structure. Dividers,
 * panel edges and the tinted greys all carry brass, which is what stops the
 * page reading as black boxes on a black ground. The portal's restraint would
 * be wrong here, and the two are separate values precisely so one can change
 * without dragging the other with it.
 */
const publicColors: BrandingColors = {
  ...SHARED,
  secondary: "#2A1F10",
  muted: "#2A1F10",
  accent: "#3E2E16",
  border: "rgba(192,143,60,0.22)",
  input: "rgba(192,143,60,0.28)",
  sidebar: "#030302",
  sidebarBorder: "rgba(192,143,60,0.22)",
};

/**
 * Placeholder artwork until the club's own files land in
 * `public/brand/ninth-circle/`. These are the brand-neutral generated set, so
 * the club looks unfinished rather than borrowing anyone's marks. An upload in
 * Admin -> Branding overrides each slot independently.
 */
const A = (name: string) => `/brand/_platform/${name}.webp`;

export const NINTH_CIRCLE_PRESET: ClubPreset = {
  slug: "ninth-circle",

  identity: {
    displayName: "The Ninth Circle MC",
    publicName: "The Ninth Circle",
    legalName: "The Ninth Circle MC",
    shortName: "TNC",
    location: "San Andreas",
    addressLine: "",
    portalTagline: "San Andreas",
    // Left blank deliberately. The creed, the mission and the story are the
    // club's own words, and a placeholder in a tagline slot reads as finished
    // copy nobody wrote. Admin -> Branding fills these.
    publicTagline: "",
    mission: "",
    // The heading is the shape of the page, so it ships; the line under it is
    // the club's own writing and stays empty, which renders nothing at all.
    chainTitle: "Brotherhood",
    chainBlurb: "",
    // Empty until the club picks one: the layouts skip <MusicPlayer> on an
    // empty id, but mounting it with a bad one parks "This video is
    // unavailable" on the page.
    anthemVideoId: "",
  },

  colors: { portal: portalColors, public: publicColors },

  fonts: {
    display: "var(--font-blackletter)",
    body: "var(--font-inter)",
    mono: "var(--font-jetbrains)",
  },

  assets: {
    rosterBackdrop: A("backdrop-portrait"),
    portalRosterBackdrop: A("backdrop-portrait"),
    characterStage: A("stage-landscape"),
    clubPatch: A("patch"),
    logo: A("wordmark"),
    heroImage: A("hero"),
    watermark: A("watermark"),
    // Brand-neutral by design: it depicts a person and carries no club marks.
    defaultAvatar: "/brand/members/silhouette.webp",
    emblemOne: A("emblem"),
    emblemTwo: A("emblem"),
    emblemThree: A("emblem"),
    emblemFour: A("emblem"),
  },

  // No plate art, so <ChainOfCommand> renders the stacked panel: it needs no
  // art and lays out for any headcount. The coordinate table in that component
  // describes a plate TEMPLATE, so a borrowed plate would put this club's
  // officers under someone else's engraving.
  plateArt: null,

  heroVideo: null,

  copy: {
    story: [],
    storyTitles: [],
    creed: [],
    values: [],
    pillars: [
      { title: "About Us", body: "Tell visitors who {club} is.", href: "about", cta: "Read More" },
      { title: "Brotherhood", body: "Introduce the people who ride under the colors.", href: "brotherhood", cta: "Meet the Club" },
      { title: "Our Code", body: "Set out what the club stands for.", href: "about", cta: "Read More" },
      { title: "Join the Club", body: "Tell prospects how to start.", href: "join", cta: "Apply Now" },
    ],
    closingHeading: "",
    closingBody: "",
  },

  contact: {
    venue: "",
    addressLines: [],
    hours: [],
  },
};
